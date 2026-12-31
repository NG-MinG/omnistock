import { useQuery } from '@tanstack/react-query'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  putWebShop,
  putWebShopCode,
  type StoreView,
  type WebShopRequest,
  type WebShopView,
  type Zone,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ActiveField } from '@/components/active-field'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { QrCode } from '@/features/selling/qr-code'
import { readConfig } from '@/lib/config'
import { useSaving } from '@/lib/use-saving'
import { sayFor, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { DistanceFees } from './distance-fees'
import { FURTHEST_KM, feesOf, newTier, tierForms, wrongTiers } from './tiers'

type Props = { store: StoreView; shop: WebShopView; onClose: () => void }
type FeeBy = WebShopRequest['feeBy']
type ZoneForm = { id: string; name: string; fee: number | null }

const MOST_ZONES = 20
const DAY = 24 * 60
const clock = (minute: number) =>
  `${String(Math.floor((minute % DAY) / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
const minuteOf = (text: string) => {
  const [h, m] = text.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}
const newZone = (): ZoneForm => ({ id: crypto.randomUUID(), name: '', fee: null })

/** Cài trang đặt hàng của một cửa hàng: nhận đơn lúc nào, giao tới đâu, phí bao nhiêu. */
export function ShopSheet({ store, shop, onClose }: Props) {
  const { settings: s } = shop
  const { trade } = useTenant()
  const [before] = useState(() => ({
    accepting: shop.code ? s.accepting : true,
    opens: clock(s.opensAt),
    closes: clock(s.closesAt),
    pickup: s.pickup,
    delivery: s.delivery,
    lead: String(s.leadMinutes),
    minTotal: s.minTotal || null,
    freeShipFrom: s.freeShipFrom ?? null,
    checkStock: s.checkStock,
    booking: s.booking,
    zones: s.zones as ZoneForm[],
    feeBy: s.feeBy as FeeBy,
    place: s.place ?? null,
    tiers: tierForms(s.distanceFees),
    within: s.freeShipWithinKm ? String(s.freeShipWithinKm) : '',
  }))
  const [form, setForm] = useState(before)
  const [tried, setTried] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const set = (part: Partial<typeof form>) => setForm((now) => ({ ...now, ...part }))
  const setZone = (id: string, part: Partial<Zone> | { fee: number | null }) =>
    set({ zones: form.zones.map((z) => (z.id === id ? { ...z, ...part } : z)) })

  // Đóng cửa lúc 00:00 nghĩa là hết ngày hôm đó.
  const closesAt = minuteOf(form.closes) || DAY
  const lead = Number(form.lead)
  const byDistance = form.feeBy === 'DISTANCE'
  const measuring = form.delivery && byDistance
  const within = Number(form.within)
  const wrong = {
    hours:
      form.opens && form.closes && closesAt > minuteOf(form.opens)
        ? undefined
        : 'Giờ đóng phải sau giờ mở',
    way:
      form.pickup || form.delivery || !form.accepting
        ? undefined
        : 'Chọn ít nhất một cách nhận hàng',
    lead:
      form.lead !== '' && Number.isInteger(lead) && lead >= 0 && lead <= DAY
        ? undefined
        : 'Nhập số phút',
    zones:
      !form.delivery || byDistance || form.zones.length > 0
        ? undefined
        : 'Thêm ít nhất một khu vực để giao',
    zone: form.zones.some((z) => !z.name.trim() || z.fee === null)
      ? 'Nhập đủ tên và phí của từng khu vực'
      : undefined,
    place: byDistance && !form.place ? 'Chọn vị trí cửa hàng từ gợi ý' : undefined,
    tiers: byDistance ? wrongTiers(form.tiers) : undefined,
    within:
      measuring && form.within && (within < 1 || within > FURTHEST_KM)
        ? `Số km từ 1 tới ${FURTHEST_KM}`
        : undefined,
  }
  const shown = tried ? wrong : ({} as Partial<typeof wrong>)

  const { saving, problem, submit } = useSaving(async () => {
    setTried(true)
    const first = Object.values(wrong).find(Boolean)
    if (first) return first
    await putWebShop(store.id, {
      accepting: form.accepting,
      opensAt: minuteOf(form.opens),
      closesAt,
      pickup: form.pickup,
      delivery: form.delivery,
      leadMinutes: lead,
      minTotal: form.minTotal ?? 0,
      freeShipFrom: form.freeShipFrom || null,
      checkStock: form.checkStock,
      booking: form.booking,
      zones: form.zones.map((z) => ({ id: z.id, name: z.name.trim(), fee: z.fee ?? 0 })),
      feeBy: form.feeBy,
      ...(form.place && { place: form.place }),
      // Đang theo khu vực thì bậc nhập dở không cản việc lưu; giữ bậc đã lưu lần trước.
      distanceFees: wrongTiers(form.tiers) ? s.distanceFees : feesOf(form.tiers),
      freeShipWithinKm: within >= 1 && within <= FURTHEST_KM ? within : null,
      version: shop.version ?? null,
    })
    toast.add({
      type: 'success',
      title: shop.code ? 'Đã lưu trang đặt hàng' : 'Đã mở trang đặt hàng',
    })
    onClose()
    return undefined
  })

  const zoneList = (
    <>
      <ul className="grid gap-3">
        {form.zones.map((z, i) => (
          <li
            key={z.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_auto]"
          >
            <Input
              aria-label={`Tên khu vực ${i + 1}`}
              placeholder="Dưới 3 km"
              maxLength={60}
              value={z.name}
              aria-invalid={tried && !z.name.trim()}
              onChange={(e) => setZone(z.id, { name: e.target.value })}
            />
            <span className="max-sm:order-1">
              <MoneyInput
                aria-label={`Phí giao khu vực ${i + 1}`}
                placeholder="15.000"
                value={z.fee}
                aria-invalid={tried && z.fee === null}
                onChange={(fee) => setZone(z.id, { fee })}
              />
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Bỏ khu vực ${z.name || i + 1}`}
              onClick={() => set({ zones: form.zones.filter((other) => other.id !== z.id) })}
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      {(shown.zones ?? shown.zone) && (
        <p className="text-destructive text-sm">{shown.zones ?? shown.zone}</p>
      )}
      {form.zones.length < MOST_ZONES && (
        <Button
          type="button"
          variant="secondary"
          className="justify-self-start"
          onClick={() => set({ zones: [...form.zones, newZone()] })}
        >
          <Plus aria-hidden />
          Thêm khu vực
        </Button>
      )}
    </>
  )

  return (
    <>
      <EditorSheet
        title="Trang đặt hàng"
        submitLabel={shop.code ? 'Lưu' : 'Mở trang'}
        dirty={JSON.stringify(form) !== JSON.stringify(before)}
        saving={saving}
        onSubmit={submit}
        onClose={onClose}
        notice={problem && <Problem>{problem}</Problem>}
        aside={
          <>
            {shop.code && <ShareSection code={shop.code} onReplace={() => setReplacing(true)} />}
            <FormSection title="Trạng thái">
              <ActiveField
                label="Đang nhận đơn"
                hint="Tắt khi quá đông. Khách vẫn xem được trang."
                checked={form.accepting}
                onChange={(accepting) => set({ accepting })}
              />
              <ActiveField
                label="Chặn đặt quá tồn"
                hint={sayFor(
                  'Chỉ với hàng không qua bếp, có theo dõi tồn. Khách đặt là giữ hàng.',
                  'Chỉ với hàng có theo dõi tồn. Khách đặt là giữ hàng.',
                )}
                checked={form.checkStock}
                onChange={(checkStock) => set({ checkStock })}
              />
              {servesFood(trade) && (
                <ActiveField
                  label="Nhận đặt bàn"
                  hint="Khách gửi yêu cầu, bạn trả lời ở mục Đặt bàn."
                  checked={form.booking}
                  onChange={(booking) => set({ booking })}
                />
              )}
            </FormSection>
          </>
        }
      >
        <FormSection title="Nhận đơn">
          <div className="grid grid-cols-2 gap-3">
            <LabeledField label="Từ" required error={shown.hours}>
              {(c) => (
                <Input
                  {...c}
                  type="time"
                  value={form.opens}
                  onChange={(e) => set({ opens: e.target.value })}
                />
              )}
            </LabeledField>
            <LabeledField label="Tới" required>
              {(c) => (
                <Input
                  {...c}
                  type="time"
                  value={form.closes}
                  onChange={(e) => set({ closes: e.target.value })}
                />
              )}
            </LabeledField>
          </div>
          <LabeledField label="Chuẩn bị trong" required error={shown.lead}>
            {(c) => (
              <UnitInput
                {...c}
                unit="phút"
                max={DAY}
                step={5}
                value={form.lead}
                onChange={(e) => set({ lead: e.target.value.replace(/\D/g, '') })}
              />
            )}
          </LabeledField>
          <LabeledField label={sayFor('Tiền món tối thiểu', 'Tiền hàng tối thiểu')}>
            {(c) => (
              <MoneyInput
                {...c}
                step={10_000}
                placeholder="Không cần"
                value={form.minTotal}
                onChange={(minTotal) => set({ minTotal })}
              />
            )}
          </LabeledField>
        </FormSection>
        <FormSection title="Cách nhận hàng">
          <ActiveField
            label="Khách đến lấy"
            hint="Trả tiền tại quầy."
            checked={form.pickup}
            onChange={(pickup) => set({ pickup })}
          />
          <ActiveField
            label="Giao tận nơi"
            hint="Trả tiền mặt cho người giao."
            checked={form.delivery}
            onChange={(delivery) =>
              set({
                delivery,
                ...(delivery && !byDistance && form.zones.length === 0 && { zones: [newZone()] }),
              })
            }
          />
          {shown.way && <p className="text-destructive text-sm">{shown.way}</p>}
        </FormSection>
        {form.delivery && (
          <FormSection title="Phí giao">
            {(shop.mapProvider || byDistance) && (
              <ChoiceGrid
                legend="Cách tính"
                options={[
                  { value: 'ZONE', label: 'Theo khu vực' },
                  { value: 'DISTANCE', label: 'Theo km' },
                ]}
                value={form.feeBy}
                onChange={(feeBy) =>
                  set({
                    feeBy,
                    ...(feeBy === 'DISTANCE' && form.tiers.length === 0 && { tiers: [newTier()] }),
                  })
                }
              />
            )}
            {byDistance ? (
              <DistanceFees
                storeId={store.id}
                provider={shop.mapProvider}
                place={form.place}
                tiers={form.tiers}
                onPlace={(place) => set({ place })}
                onTiers={(tiers) => set({ tiers })}
                wrong={{ place: shown.place, tiers: shown.tiers }}
              />
            ) : (
              zoneList
            )}
            <LabeledField label="Miễn phí giao từ">
              {(c) => (
                <MoneyInput
                  {...c}
                  step={10_000}
                  placeholder="Không miễn phí"
                  value={form.freeShipFrom}
                  onChange={(freeShipFrom) => set({ freeShipFrom })}
                />
              )}
            </LabeledField>
            {byDistance && form.freeShipFrom !== null && (
              <LabeledField label="Chỉ miễn phí trong" error={shown.within}>
                {(c) => (
                  <UnitInput
                    {...c}
                    unit="km"
                    min={1}
                    max={FURTHEST_KM}
                    placeholder="Mọi nơi"
                    value={form.within}
                    onChange={(e) => set({ within: e.target.value.replace(/\D/g, '') })}
                  />
                )}
              </LabeledField>
            )}
          </FormSection>
        )}
        {form.delivery && byDistance && (
          <FormSection title="Khu vực dự phòng">
            <p className="text-muted-foreground text-sm">
              Khách chọn khi bản đồ không trả lời. Để trống thì lúc đó chỉ nhận đơn đến lấy.
            </p>
            {zoneList}
          </FormSection>
        )}
      </EditorSheet>
      {replacing && shop.code && (
        <ActionDialog
          title="Đổi đường dẫn"
          description="Dùng khi có người đặt phá. Đường dẫn và mã QR cũ hỏng ngay; phải gửi lại cho khách và in lại mã."
          submitLabel="Đổi đường dẫn"
          onClose={() => setReplacing(false)}
          onSubmit={async () => {
            await putWebShopCode(store.id, { replaces: shop.code ?? '' })
            return undefined
          }}
        />
      )}
    </>
  )
}

function ShareSection({ code, onReplace }: { code: string; onReplace: () => void }) {
  const config = useQuery({ queryKey: ['config'], queryFn: readConfig, staleTime: Infinity })
  const link = config.data && `${config.data.orderingUrl}/#shop=${code}`
  return (
    <FormSection title="Đường dẫn">
      {link && (
        <>
          <span className="block w-40 justify-self-center">
            <QrCode text={link} label="Mã QR trang đặt hàng" />
          </span>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link)
                  toast.add({ type: 'success', title: 'Đã chép đường dẫn' })
                } catch {
                  toast.add({ type: 'error', title: 'Chưa chép được', description: link })
                }
              }}
            >
              <Copy aria-hidden />
              Chép
            </Button>
            <Button type="button" variant="ghost" onClick={onReplace}>
              Đổi đường dẫn
            </Button>
          </div>
        </>
      )}
    </FormSection>
  )
}

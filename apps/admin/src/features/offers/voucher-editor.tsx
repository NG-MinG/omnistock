import { useState } from 'react'
import { type Menu, putVoucher, type StoreView, type VoucherSpec } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { CheckGrid } from '@/components/check-grid'
import { ChoiceGrid } from '@/components/choice-grid'
import { DayField } from '@/components/day-field'
import { DayPicker } from '@/components/day-picker'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Problem } from '@/components/problem'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { channelsFor, isMarketplace } from '@/lib/channels'
import { businessDay, formatVnd, shiftDay } from '@/lib/format'
import { DAYS } from '@/lib/hours'
import { cleanCode } from '@/lib/points'
import { useSaving } from '@/lib/use-saving'
import { say } from '@/lib/wording'
import { menuNames } from './labels'
import { type Covered, MOST_ITEMS, VoucherItems } from './voucher-items'
import { VoucherTicket } from './voucher-ticket'

const WAYS = [
  { value: 'percent', label: 'Giảm %' },
  { value: 'amount', label: 'Giảm tiền' },
] as const

/** Đơn của sàn không nhận voucher; đơn khách quét QR là đơn tại quán. */
const CHANNELS = channelsFor(false).filter((c) => !isMarketplace(c.value))

type Props = { stores: StoreView[]; menu: Menu; onClose: () => void }

export function VoucherEditor({ stores, menu, onClose }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [today] = useState(() => businessDay())
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [way, setWay] = useState<'percent' | 'amount'>('percent')
  const [percent, setPercent] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [minSubtotal, setMinSubtotal] = useState<number | null>(null)
  const [startsOn, setStartsOn] = useState(today)
  const [endsOn, setEndsOn] = useState(() => shiftDay(today, 30))
  const [uses, setUses] = useState('')
  const [once, setOnce] = useState(true)
  /** Trống là cả ngày. */
  const [clock, setClock] = useState<{ from: string; to: string } | null>(null)
  const [days, setDays] = useState(DAYS)
  /** Trống là mọi cửa hàng. */
  const [places, setPlaces] = useState<string[] | null>(null)
  /** Trống là mọi món. */
  const [covered, setCovered] = useState<Covered | null>(null)
  /** Trống là mọi kênh nhận voucher. */
  const [channels, setChannels] = useState<VoucherSpec['channels'] | null>(null)
  const spec = {
    code,
    percent: way === 'percent' ? Number(percent) || 0 : null,
    amount: amount ?? 0,
    minSubtotal: minSubtotal ?? 0,
    startsOn,
    endsOn,
    storeIds: places ?? [],
    from: clock?.from ?? null,
    to: clock?.to ?? null,
    days,
    itemIds: covered?.itemIds ?? [],
    categoryIds: covered?.categoryIds ?? [],
    channels: channels ?? [],
  }
  const most = (amount ?? 0) * Number(uses)
  const { saving, problem, submit } = useSaving(async () => {
    if (code.length < 3) return 'Mã có từ 3 tới 20 chữ hoặc số'
    if (!name.trim()) return 'Nhập tên chương trình'
    if (way === 'percent' && !(spec.percent && spec.percent <= 100)) {
      return 'Phần trăm từ 1 tới 100'
    }
    if (!amount) return way === 'percent' ? 'Nhập số tiền giảm tối đa' : 'Nhập số tiền giảm'
    if (covered && spec.itemIds.length + spec.categoryIds.length === 0) {
      return say('Chọn ít nhất một món được giảm')
    }
    if (spec.itemIds.length > MOST_ITEMS) return say(`Nhiều nhất ${MOST_ITEMS} món`)
    if (!Number(uses)) return 'Nhập số lượt dùng'
    if (Number(uses) > 100_000) return 'Nhiều nhất 100.000 lượt'
    if (clock && !(clock.from && clock.to)) return 'Nhập đủ giờ bắt đầu và giờ kết thúc'
    if (clock && clock.from === clock.to) return 'Giờ kết thúc phải khác giờ bắt đầu'
    if (days.length === 0) return 'Chọn ít nhất một ngày trong tuần'
    if (places?.length === 0) return say('Chọn ít nhất một cửa hàng')
    if (channels?.length === 0) return 'Chọn ít nhất một kênh'
    await putVoucher(id, {
      ...spec,
      name: name.trim(),
      maxUses: Number(uses),
      oncePerCustomer: once,
    })
    toast.add({ type: 'success', title: `Đã tạo voucher ${code}` })
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title="Tạo voucher"
      description="Tạo xong thì không sửa được, chỉ dừng hẳn."
      submitLabel="Tạo voucher"
      dirty={
        !!(
          code ||
          name ||
          percent ||
          amount ||
          minSubtotal ||
          uses ||
          clock ||
          places ||
          covered ||
          channels
        ) || days.length < 7
      }
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      aside={
        <FormSection title="Khách thấy">
          <VoucherTicket
            {...spec}
            stores={new Map(stores.map((s) => [s.id, s.name]))}
            menu={menuNames(menu)}
          />
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-muted-foreground">{say('Quán giảm nhiều nhất')}</span>
            <span className="display text-lg tabular-nums">{formatVnd(most)}</span>
          </p>
        </FormSection>
      }
    >
      <FormSection title="Mức giảm">
        <ChoiceGrid legend="Cách giảm" options={[...WAYS]} value={way} onChange={setWay} />
        <div className="grid grid-cols-2 items-start gap-3">
          {way === 'percent' && (
            <LabeledField label="Phần trăm giảm" required>
              {(c) => (
                <UnitInput
                  placeholder="10"
                  {...c}
                  unit="%"
                  width="w-full!"
                  maxLength={3}
                  value={percent}
                  onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))}
                />
              )}
            </LabeledField>
          )}
          <LabeledField label={way === 'percent' ? 'Giảm tối đa' : 'Số tiền giảm'} required>
            {(c) => (
              <MoneyInput
                placeholder="20.000"
                step={5000}
                {...c}
                value={amount}
                onChange={setAmount}
              />
            )}
          </LabeledField>
          <LabeledField label="Đơn từ" hint="Trống là mọi đơn">
            {(c) => (
              <MoneyInput
                placeholder="100.000"
                step={10000}
                {...c}
                value={minSubtotal}
                onChange={setMinSubtotal}
              />
            )}
          </LabeledField>
        </div>
        <ActiveField
          label={say('Chỉ giảm một số món')}
          hint={say('Tắt là giảm trên cả bill.')}
          checked={!!covered}
          onChange={(on) => setCovered(on ? { itemIds: [], categoryIds: [] } : null)}
        />
        {covered && <VoucherItems menu={menu} value={covered} onChange={setCovered} />}
      </FormSection>
      <FormSection title="Mã và lượt dùng">
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-3">
          <LabeledField label="Mã voucher" required>
            {(c) => (
              <Input
                placeholder="TET10"
                {...c}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                className="font-medium uppercase tracking-wider"
                value={code}
                onChange={(e) => setCode(cleanCode(e.target.value))}
              />
            )}
          </LabeledField>
          <LabeledField label="Tên chương trình" required>
            {(c) => (
              <Input
                placeholder="Giảm giá dịp Tết"
                {...c}
                autoComplete="off"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </LabeledField>
        </div>
        <div className="grid grid-cols-2 items-start gap-3">
          <LabeledField label="Dùng từ ngày">
            {(c) => (
              <DayField
                id={c.id}
                label="Dùng từ ngày"
                value={startsOn}
                first={today}
                onChange={(day) => {
                  setStartsOn(day)
                  if (day > endsOn) setEndsOn(day)
                }}
              />
            )}
          </LabeledField>
          <LabeledField label="Tới hết ngày">
            {(c) => (
              <DayField
                id={c.id}
                label="Tới hết ngày"
                value={endsOn}
                first={startsOn}
                onChange={setEndsOn}
              />
            )}
          </LabeledField>
        </div>
        <LabeledField label="Tổng số lượt" required>
          {(c) => (
            <UnitInput
              placeholder="100"
              {...c}
              unit="lượt"
              maxLength={6}
              value={uses}
              onChange={(e) => setUses(e.target.value.replace(/\D/g, ''))}
            />
          )}
        </LabeledField>
        <ActiveField
          label="Mỗi khách một lần"
          hint="Bill phải gắn khách có số điện thoại."
          checked={once}
          onChange={setOnce}
        />
      </FormSection>
      <FormSection title="Khi nào, ở đâu">
        <ActiveField
          label="Theo khung giờ"
          hint="Tắt là cả ngày."
          checked={!!clock}
          onChange={(on) => setClock(on ? { from: '11:00', to: '14:00' } : null)}
        />
        {clock && (
          <div className="grid grid-cols-2 items-start gap-3">
            <LabeledField label="Từ">
              {(c) => (
                <Input
                  {...c}
                  type="time"
                  value={clock.from}
                  onChange={(e) => setClock({ ...clock, from: e.target.value })}
                />
              )}
            </LabeledField>
            <LabeledField
              label="Đến"
              hint={clock.to && clock.to < clock.from ? 'Sáng hôm sau' : undefined}
            >
              {(c) => (
                <Input
                  {...c}
                  type="time"
                  value={clock.to}
                  onChange={(e) => setClock({ ...clock, to: e.target.value })}
                />
              )}
            </LabeledField>
          </div>
        )}
        <DayPicker days={days} onChange={setDays} />
        {stores.length > 1 && (
          <ActiveField
            label={say('Chỉ ở một số cửa hàng')}
            hint={say('Tắt là mọi cửa hàng.')}
            checked={!!places}
            onChange={(on) => setPlaces(on ? [] : null)}
          />
        )}
        {places && (
          <CheckGrid
            legend={say('Cửa hàng')}
            legendHidden
            options={stores.map((s) => ({ value: s.id, label: s.name }))}
            values={places}
            onChange={setPlaces}
          />
        )}
        <ActiveField
          label="Chỉ ở một số kênh"
          hint="Tắt là mọi kênh, trừ sàn."
          checked={!!channels}
          onChange={(on) => setChannels(on ? [] : null)}
        />
        {channels && (
          <CheckGrid
            legend="Kênh"
            legendHidden
            options={CHANNELS.map((c) => ({ value: c.value, label: c.label }))}
            values={channels}
            onChange={(values) =>
              setChannels(CHANNELS.map((c) => c.value).filter((c) => values.includes(c)))
            }
          />
        )}
      </FormSection>
    </EditorSheet>
  )
}

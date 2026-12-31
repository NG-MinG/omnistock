import { lineAmount, toRound } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { useQueryClient } from '@tanstack/react-query'
import { Bike, Store } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  type DeliveryQuote,
  type GuestWebOrder,
  putMyWebOrder,
  type ShopFront,
} from '@/api/generated/api'
import { Button } from '@/components/button'
import { Chips, Choices, isPhone, Pick, showFirst, TextField } from '@/components/fields'
import { Sheet } from '@/components/sheet'
import type { Basket } from '@/features/ordering/use-basket'
import type { ShopLink } from '@/visit'
import { AddressPicker } from './address-picker'
import { openDays } from './times'

type Props = {
  shop: ShopFront
  basket: Basket
  channel: ShopLink['channel']
  onClose: () => void
  onPlaced: (order: GuestWebOrder) => void
}

type Field = 'zone' | 'address' | 'name' | 'phone' | 'time'

/** Lỗi do trang đang hiện số cũ: tải lại rồi để khách xem lại tổng trước khi gửi. */
const STALE = [
  'TOTAL_CHANGED',
  'ZONE_GONE',
  'WAY_NOT_OFFERED',
  'SHOP_PAUSED',
  'BELOW_MINIMUM',
  'QUOTE_GONE',
  'QUOTE_NEEDED',
  'TOO_FAR',
]

/** Phí giao đã báo không còn đúng: bắt chọn lại địa chỉ để máy chủ tính lại. */
const REQUOTE = ['QUOTE_GONE', 'QUOTE_NEEDED', 'TOO_FAR', 'TOTAL_CHANGED']

/** Hỏi đúng những gì cần để giao đơn này, rồi cho thấy tổng phải trả. */
export function Checkout({ shop, basket, channel, onClose, onPlaced }: Props) {
  const queries = useQueryClient()
  const [wantsDelivery, setDelivery] = useState(shop.delivery)
  const delivery = shop.delivery && (wantsDelivery || !shop.pickup)
  const [zoneId, setZone] = useState(shop.zones.length === 1 ? shop.zones[0]?.id : undefined)
  const [quote, setQuote] = useState<DeliveryQuote>()
  const [text, setText] = useState({ address: '', detail: '', name: '', phone: '', note: '' })
  const [later, setLater] = useState(false)
  const [date, setDate] = useState<string>()
  const [dueAt, setDueAt] = useState<string>()
  const [wrong, setWrong] = useState<Partial<Record<Field, string>>>({})
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLDivElement>(null)

  const scheduled = later || !shop.openNow
  const days = openDays(shop)
  const day = days.find((d) => d.date === date) ?? days[0]
  const goods = basket.cart.reduce((sum, l) => sum + lineAmount(l), 0)
  const zone = shop.zones.find((z) => z.id === zoneId)
  const byDistance = shop.feeBy === 'DISTANCE'
  // Bản đồ hỏng thì máy chủ gửi phiếu không có quãng đường: khách chọn khu vực như thường.
  const measured = byDistance && quote?.metres != null
  const byZone = !byDistance || (quote !== undefined && !measured)
  const freeFrom = byDistance ? quote?.freeShipFrom : shop.freeShipFrom
  const free = freeFrom != null && goods >= freeFrom
  const standard = measured ? quote?.fee : byZone ? zone?.fee : undefined
  const fee = delivery && standard != null && !free ? standard : 0
  const total = goods + fee

  function change(key: keyof typeof text, value: string) {
    setText((now) => ({ ...now, [key]: value }))
    settled(key as Field)
  }
  function settled(field: Field) {
    setProblem(undefined)
    setWrong(({ [field]: _, ...rest }) => rest)
  }

  async function send() {
    const found: typeof wrong = {
      ...(delivery && byZone && !zone && { zone: 'Chọn khu vực giao' }),
      ...(delivery && byZone && !text.address.trim() && { address: 'Nhập địa chỉ giao' }),
      ...(delivery && byDistance && !quote && { address: 'Tìm rồi chọn một địa chỉ gợi ý' }),
      ...(scheduled && !dueAt && { time: 'Chọn giờ nhận' }),
      ...(!text.name.trim() && { name: 'Nhập tên của bạn' }),
      ...(!isPhone(text.phone) && {
        phone: 'Nhập số điện thoại để cửa hàng gọi khi cần',
      }),
    }
    setWrong(found)
    if (showFirst(form.current, ['zone', 'address', 'time', 'name', 'phone'], found)) return
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      onPlaced(
        await putMyWebOrder(basket.id.current, {
          name: text.name.trim(),
          phone: text.phone,
          address: delivery && byZone ? text.address.trim() : null,
          zoneId: delivery && byZone && zone ? zone.id : null,
          quote: (delivery && byDistance && quote?.quote) || null,
          addressDetail: (delivery && measured && text.detail.trim()) || null,
          note: text.note.trim() || null,
          dueAt: (scheduled && dueAt) || null,
          total,
          ...(channel && { channel }),
          lines: toRound(basket.cart),
        }),
      )
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      if (code === 'ORDER_REUSED') {
        basket.renew()
        setProblem('Lần gửi trước đã tới cửa hàng. Xem ở mục "Đơn của tôi" trước khi gửi lại.')
      } else {
        setProblem(error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.')
      }
      if (code === 'TIME_NOT_AVAILABLE') setDueAt(undefined)
      if (byDistance && REQUOTE.includes(code)) setQuote(undefined)
      if (STALE.includes(code) || code === 'ORDER_REUSED' || code === 'OUT_OF_STOCK')
        void queries.invalidateQueries()
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return (
    <Sheet
      title="Đặt hàng"
      onClose={onClose}
      footer={
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-muted-foreground tabular-nums [&>dd]:text-right">
            {delivery && (
              <>
                <dt>Tiền hàng</dt>
                <dd>{formatVnd(goods)}</dd>
                <dt>Phí giao</dt>
                <dd>
                  {standard == null
                    ? byZone
                      ? 'Chọn khu vực'
                      : 'Chọn địa chỉ'
                    : fee === 0
                      ? 'Miễn phí'
                      : formatVnd(fee)}
                </dd>
              </>
            )}
            <dt className="font-medium text-foreground">Trả khi nhận hàng</dt>
            <dd className="display text-foreground text-lg">{formatVnd(total)}</dd>
          </dl>
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          <Button className="w-full" disabled={busy} onClick={() => void send()}>
            {busy ? 'Đang gửi…' : `Gửi đơn ${formatVnd(total)}`}
          </Button>
        </>
      }
    >
      <div ref={form} className="grid gap-5 pt-4">
        {shop.pickup && shop.delivery && (
          <Choices label="Cách nhận">
            <div className="grid grid-cols-2 gap-2">
              <Pick name="way" checked={delivery} onPick={() => setDelivery(true)}>
                <Bike aria-hidden className="size-5 text-primary" />
                Giao tận nơi
              </Pick>
              <Pick name="way" checked={!delivery} onPick={() => setDelivery(false)}>
                <Store aria-hidden className="size-5 text-primary" />
                Đến lấy
              </Pick>
            </div>
          </Choices>
        )}
        {delivery && byDistance && (measured || !quote) && (
          <AddressPicker
            provider={shop.mapProvider}
            phone={shop.phone}
            quote={quote}
            free={free}
            problem={wrong.address}
            onQuote={(next, typed) => {
              setQuote(next)
              if (next && next.metres == null) change('address', typed)
              settled('address')
            }}
          />
        )}
        {delivery && measured && (
          <TextField
            label="Số nhà, hẻm, tầng"
            placeholder="Hẻm 5, tầng 2"
            autoComplete="off"
            maxLength={100}
            value={text.detail}
            onText={(v) => change('detail', v)}
          />
        )}
        {delivery && byDistance && byZone && (
          <p role="status" className="text-muted-foreground">
            Chưa đo được quãng đường. Bạn chọn khu vực giúp nhé.
          </p>
        )}
        {delivery && byZone && (
          <>
            <Choices label="Khu vực giao" field="zone" problem={wrong.zone}>
              <div className="grid gap-2">
                {shop.zones.map((z) => (
                  <Pick
                    key={z.id}
                    name="zone"
                    checked={z.id === zoneId}
                    onPick={() => {
                      setZone(z.id)
                      settled('zone')
                    }}
                  >
                    <span className="min-w-0 flex-1">{z.name}</span>
                    <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
                      {free || z.fee === 0 ? 'Miễn phí' : formatVnd(z.fee)}
                    </span>
                  </Pick>
                ))}
              </div>
            </Choices>
            <TextField
              field="address"
              label="Địa chỉ"
              placeholder="Số nhà, tên đường, tòa nhà"
              autoComplete="street-address"
              maxLength={200}
              value={text.address}
              problem={wrong.address}
              onText={(v) => change('address', v)}
            />
          </>
        )}
        <Choices label="Giờ nhận" field="time" problem={wrong.time}>
          {shop.openNow && (
            <div className="grid grid-cols-2 gap-2">
              <Pick name="when" checked={!later} onPick={() => setLater(false)}>
                Sớm nhất
              </Pick>
              <Pick name="when" checked={later} onPick={() => setLater(true)}>
                Hẹn giờ
              </Pick>
            </div>
          )}
          {scheduled && (
            <div className="grid gap-2 pt-2">
              <Chips
                label="Ngày"
                options={days.map((d) => ({ value: d.date, label: d.label }))}
                value={day?.date}
                onPick={(d) => {
                  setDate(d)
                  setDueAt(undefined)
                }}
              />
              <Chips
                key={day?.date}
                label="Giờ"
                options={(day?.times ?? []).map((t) => ({ value: t.at, label: t.label }))}
                value={dueAt}
                onPick={(at) => {
                  setDueAt(at)
                  settled('time')
                }}
              />
            </div>
          )}
        </Choices>
        <TextField
          field="name"
          label="Tên của bạn"
          placeholder="Lan"
          autoComplete="name"
          maxLength={60}
          value={text.name}
          problem={wrong.name}
          onText={(v) => change('name', v)}
        />
        <TextField
          field="phone"
          label="Số điện thoại"
          placeholder="0912 345 678"
          type="tel"
          autoComplete="tel"
          maxLength={20}
          value={text.phone}
          problem={wrong.phone}
          onText={(v) => change('phone', v)}
        />
        <TextField
          label="Ghi chú cho cửa hàng"
          placeholder="Gọi trước khi tới"
          autoComplete="off"
          maxLength={200}
          value={text.note}
          onText={(v) => change('note', v)}
        />
        <p className="text-muted-foreground text-sm">
          Thông tin này chỉ dùng cho đơn này và bị xóa {shop.guestDetailsKeptDays} ngày sau khi đơn
          xong.
        </p>
      </div>
    </Sheet>
  )
}

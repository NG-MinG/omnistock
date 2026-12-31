import { ApiError } from '@omnistock/shared/request'
import { useQueryClient } from '@tanstack/react-query'
import { Clock, Users } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  type GuestBooking,
  type GuestBookingState,
  getListMyBookingsQueryKey,
  putMyBooking,
  putMyBookingCancelled,
  type ShopFront,
  useListMyBookings,
} from '@/api/generated/api'
import { Button } from '@/components/button'
import { Chips, Choices, isPhone, showFirst, TextField } from '@/components/fields'
import { Stepper } from '@/components/stepper'
import { bookingDays, whenOf } from './times'

const MOST_GUESTS = 30
const STATES: Record<GuestBookingState, string> = {
  WAITING: 'Chờ cửa hàng xác nhận',
  CONFIRMED: 'Đã giữ bàn',
  ARRIVED: 'Đã tới',
  REJECTED: 'Cửa hàng không nhận được',
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Đã qua giờ hẹn',
  EXPIRED: 'Cửa hàng chưa kịp trả lời',
}
export const isComing = (b: GuestBooking) =>
  (b.state === 'WAITING' || b.state === 'CONFIRMED') && Date.parse(b.startsAt) > Date.now()

/** Khách gửi yêu cầu giữ bàn, và xem cửa hàng trả lời thế nào. */
export function BookTable({ shop }: { shop: ShopFront }) {
  const bookings = useListMyBookings({
    query: { refetchInterval: (q) => (q.state.data?.some(isComing) ? 15_000 : false) },
  })
  const mine = bookings.data ?? []
  return (
    <div className="grid grid-cols-1 gap-3">
      {mine.length > 0 && (
        <ul aria-label="Bàn đã đặt" className="grid grid-cols-1 gap-3">
          {mine.filter(isComing).map((b) => (
            <Booked key={b.id} booking={b} />
          ))}
        </ul>
      )}
      {mine.filter(isComing).length < 2 && <Request shop={shop} />}
      {mine.some((b) => !isComing(b)) && (
        <section aria-labelledby="past">
          <h2 id="past" className="px-1 pt-3 pb-1 font-medium">
            Lần trước
          </h2>
          <ul className="divide-y">
            {mine
              .filter((b) => !isComing(b))
              .map((b) => (
                <li key={b.id} className="flex justify-between gap-3 px-1 py-2.5">
                  <span>{STATES[b.state]}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {whenOf(b.startsAt)}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  )
}

type Field = 'time' | 'name' | 'phone'

function Request({ shop }: { shop: ShopFront }) {
  const queries = useQueryClient()
  const id = useRef(crypto.randomUUID())
  const form = useRef<HTMLDivElement>(null)
  const running = useRef(false)
  const [guests, setGuests] = useState(2)
  const [text, setText] = useState({ name: '', phone: '', note: '' })
  const [date, setDate] = useState<string>()
  const [startsAt, setStartsAt] = useState<string>()
  const [wrong, setWrong] = useState<Partial<Record<Field, string>>>({})
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const days = bookingDays(shop)
  const day = days.find((d) => d.date === date) ?? days[0]

  function settled(field: string) {
    setProblem(undefined)
    setWrong((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== field)))
  }
  function change(key: keyof typeof text, value: string) {
    setText((now) => ({ ...now, [key]: value }))
    settled(key)
  }

  async function send() {
    const found: typeof wrong = {
      ...(!startsAt && { time: 'Chọn giờ tới' }),
      ...(!text.name.trim() && { name: 'Nhập tên của bạn' }),
      ...(!isPhone(text.phone) && { phone: 'Nhập số điện thoại để cửa hàng gọi lại' }),
    }
    setWrong(found)
    if (showFirst(form.current, ['time', 'name', 'phone'], found)) return
    if (!startsAt || running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await putMyBooking(id.current, {
        name: text.name.trim(),
        phone: text.phone,
        guests,
        startsAt,
        note: text.note.trim() || null,
      })
      id.current = crypto.randomUUID()
      setStartsAt(undefined)
      setText((now) => ({ ...now, note: '' }))
      scrollTo({ top: 0, behavior: 'instant' })
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.')
      if (error instanceof ApiError && error.code === 'BOOKING_REUSED') {
        id.current = crypto.randomUUID()
      }
      if (error instanceof ApiError && error.code === 'TIME_NOT_AVAILABLE') setStartsAt(undefined)
    } finally {
      running.current = false
      setBusy(false)
      void queries.invalidateQueries()
    }
  }

  return (
    <section aria-labelledby="book" className="sheet p-4">
      <h2 id="book" className="display text-lg">
        Đặt bàn
      </h2>
      <div ref={form} className="grid grid-cols-1 gap-5 pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">Số khách</span>
          <Stepper name="khách" quantity={guests} min={1} max={MOST_GUESTS} onChange={setGuests} />
        </div>
        <Choices label="Giờ tới" field="time" problem={wrong.time}>
          <div className="grid grid-cols-1 gap-2">
            <Chips
              label="Ngày"
              options={days.map((d) => ({ value: d.date, label: d.label }))}
              value={day?.date}
              onPick={(d) => {
                setDate(d)
                setStartsAt(undefined)
              }}
            />
            <Chips
              key={day?.date}
              label="Giờ"
              options={(day?.times ?? []).map((t) => ({ value: t.at, label: t.label }))}
              value={startsAt}
              onPick={(at) => {
                setStartsAt(at)
                settled('time')
              }}
            />
          </div>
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
          placeholder="2 ghế trẻ em"
          autoComplete="off"
          maxLength={200}
          value={text.note}
          onText={(v) => change('note', v)}
        />
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        <Button className="w-full" disabled={busy} onClick={() => void send()}>
          {busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
        </Button>
        <p className="text-muted-foreground text-sm">
          Bàn được giữ khi cửa hàng xác nhận. Thông tin này chỉ dùng cho lần đặt bàn và bị xóa sau{' '}
          {shop.guestDetailsKeptDays} ngày.
        </p>
      </div>
    </section>
  )
}

function Booked({ booking: b }: { booking: GuestBooking }) {
  const queries = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function cancel() {
    setBusy(true)
    try {
      await putMyBookingCancelled(b.id)
      setAsking(false)
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.')
    } finally {
      setBusy(false)
      void queries.invalidateQueries({ queryKey: getListMyBookingsQueryKey() })
    }
  }

  return (
    <li className="sheet p-4">
      <h2 className="display text-lg">{STATES[b.state]}</h2>
      <p className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
        <span className="flex items-center gap-1.5 font-medium tabular-nums">
          <Clock aria-hidden className="size-4 text-primary" />
          {whenOf(b.startsAt)}
        </span>
        <span className="flex items-center gap-1.5">
          <Users aria-hidden className="size-4 text-primary" />
          {b.guests} khách
        </span>
      </p>
      {b.note && <p className="pt-1 text-muted-foreground">{b.note}</p>}
      {problem && (
        <p role="alert" className="pt-2 text-destructive">
          {problem}
        </p>
      )}
      {asking ? (
        <div className="grid grid-cols-2 gap-2 pt-3">
          <Button look="soft" className="px-2" onClick={() => setAsking(false)}>
            Giữ lại
          </Button>
          <Button className="px-2" disabled={busy} onClick={() => void cancel()}>
            Hủy lần đặt này
          </Button>
        </div>
      ) : (
        <Button look="soft" className="mt-3" onClick={() => setAsking(true)}>
          Hủy đặt bàn
        </Button>
      )}
    </li>
  )
}

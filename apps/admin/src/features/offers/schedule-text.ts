import {
  CalendarClock,
  CircleSlash,
  Clock,
  Equal,
  type LucideIcon,
  Play,
  PowerOff,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import type { ListedScheduleState, PriceScheduleView } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'
import { formatDay, formatVnd } from '@/lib/format'
import { daysLabel } from '@/lib/hours'
import { say } from '@/lib/wording'

export const SCHEDULE_STATES: Record<
  ListedScheduleState,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  RUNNING: { label: 'Đang áp', tone: 'busy', icon: Play },
  WAITING: { label: 'Chờ tới giờ', tone: 'plain', icon: Clock },
  UPCOMING: { label: 'Sắp chạy', tone: 'plain', icon: CalendarClock },
  ENDED: { label: 'Hết hạn', tone: 'plain', icon: CircleSlash },
  OFF: { label: 'Đã tắt', tone: 'plain', icon: PowerOff },
}

type Change = Pick<PriceScheduleView, 'percent' | 'amount' | 'fixedPrice' | 'tableTime'>

export function changeText({ percent, amount, fixedPrice, tableTime }: Change): string {
  if (fixedPrice) return `${tableTime ? 'Giá' : 'Đồng giá'} ${formatVnd(fixedPrice)}`
  const by = percent ?? amount ?? 0
  const size = percent ? `${Math.abs(by)}%` : formatVnd(Math.abs(by))
  return `${by < 0 ? 'Giảm' : 'Tăng'} ${size}`
}

export function changeIcon({ percent, amount, fixedPrice }: Change): LucideIcon {
  if (fixedPrice) return Equal
  return (percent ?? amount ?? 0) < 0 ? TrendingDown : TrendingUp
}

type When = Pick<PriceScheduleView, 'from' | 'to' | 'days'>
export function whenText({ from, to, days }: When): string {
  return `${from && to ? `${from}–${to}` : 'Cả ngày'} ${daysLabel(days)}`.trim()
}

type Dates = Pick<PriceScheduleView, 'startsOn' | 'endsOn'>
export function datesText({ startsOn, endsOn }: Dates): string {
  if (startsOn && startsOn === endsOn) return `Ngày ${formatDay(startsOn)}`
  if (startsOn && endsOn) return `${formatDay(startsOn)} – ${formatDay(endsOn)}`
  if (startsOn) return `Từ ${formatDay(startsOn)}`
  return endsOn ? `Tới hết ${formatDay(endsOn)}` : 'Không giới hạn ngày'
}

type Names = ReadonlyMap<string, string>
export function scopeText(s: PriceScheduleView, categories: Names, stores: Names): string {
  const what = s.tableTime
    ? 'Tiền giờ của bàn'
    : s.categoryIds.length > 0
      ? s.categoryIds.map((id) => categories.get(id) ?? '…').join(', ')
      : say('Mọi món')
  const where = s.storeId && stores.get(s.storeId)
  return where ? `${what}, ${where}` : what
}

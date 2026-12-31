import {
  Ban,
  CalendarClock,
  CircleCheck,
  CircleSlash,
  Clock,
  type LucideIcon,
  Play,
} from 'lucide-react'
import type { Menu, VoucherSpec, VoucherViewState } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'
import { channelOf } from '@/lib/channels'
import { formatDigits, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'
import { whenText } from './schedule-text'

export const STATES: Record<VoucherViewState, { label: string; tone: Tone; icon: LucideIcon }> = {
  UPCOMING: { label: 'Sắp chạy', tone: 'plain', icon: CalendarClock },
  WAITING: { label: 'Chờ tới giờ', tone: 'plain', icon: Clock },
  RUNNING: { label: 'Đang chạy', tone: 'busy', icon: Play },
  USED_UP: { label: 'Hết lượt', tone: 'plain', icon: CircleCheck },
  ENDED: { label: 'Hết hạn', tone: 'plain', icon: CircleSlash },
  STOPPED: { label: 'Đã dừng', tone: 'gone', icon: Ban },
}

type Worth = Pick<VoucherSpec, 'percent' | 'amount'>

export const offText = (v: Worth) =>
  v.percent ? `Giảm ${v.percent}%` : `Giảm ${formatVnd(v.amount)}`
type Limits = Pick<VoucherSpec, 'storeIds' | 'from' | 'to' | 'days'>
type Names = ReadonlyMap<string, string>

/** Trống khi dùng được cả ngày, cả tuần. */
export const hoursText = (v: Limits) => (v.from || v.days.length < 7 ? whenText(v) : undefined)
/** Trống khi dùng ở mọi cửa hàng. Quản lý một chi nhánh không thấy tên chi nhánh khác. */
export function placesText({ storeIds }: Limits, stores: Names): string | undefined {
  if (storeIds.length === 0) return undefined
  const names = storeIds.map((id) => stores.get(id))
  return names.length <= 2 && names.every(Boolean)
    ? names.join(', ')
    : `${storeIds.length} ${say('cửa hàng')}`
}

/** Trống khi giảm trên cả bill. `names` thiếu món nào thì chỉ nói số món. */
export function itemsText(
  { itemIds, categoryIds }: Pick<VoucherSpec, 'itemIds' | 'categoryIds'>,
  menu?: Names,
) {
  const ids = [...categoryIds, ...itemIds]
  if (ids.length === 0) return undefined
  const names = ids.map((id) => menu?.get(id))
  if (names.length <= 2 && names.every(Boolean)) return names.join(', ')
  const count = (some: string[], what: string) =>
    some.length > 0 && `${formatDigits(some.length)} ${what}`
  return [count(categoryIds, 'nhóm'), count(itemIds, say('món'))].filter(Boolean).join(', ')
}

/** Tên món và tên nhóm theo mã, cho {@link itemsText}. */
export const menuNames = ({ items, categories }: Menu): Names =>
  new Map([...items, ...categories].map((x) => [x.id, x.name]))

/** Trống khi dùng được ở mọi kênh nhận voucher. */
export const channelsText = ({ channels }: Pick<VoucherSpec, 'channels'>) =>
  channels.map((c) => channelOf(c).label).join(', ') || undefined

/** Giảm theo phần trăm luôn có trần. */
export const capText = (v: Worth) => (v.percent ? `Tối đa ${formatVnd(v.amount)}` : undefined)
export const minimumText = (minSubtotal: number) =>
  minSubtotal > 0 ? `Đơn từ ${formatVnd(minSubtotal)}` : 'Mọi đơn'

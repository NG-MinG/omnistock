import {
  Ban,
  Banknote,
  Bike,
  ChefHat,
  CircleCheck,
  Clock,
  Inbox,
  type LucideIcon,
  PackageCheck,
} from 'lucide-react'
import type { WebOrderView } from '@/api/generated/api'
import { sayFor } from '@/lib/wording'

export type Stage = 'NEW' | 'BOOKED' | 'MAKING' | 'READY' | 'OUT' | 'OWED' | 'ENDED'

/** Mỗi đơn nằm ở đúng một chặng, theo việc cửa hàng phải làm tiếp. */
export function stageOf(o: WebOrderView): Stage {
  switch (o.state) {
    case 'WAITING':
      return 'NEW'
    case 'ACCEPTED':
      return 'BOOKED'
    case 'PREPARING':
      return (o.cooking ?? 0) > 0 ? 'MAKING' : 'READY'
    case 'RETURNED':
      return 'READY'
    case 'DELIVERING':
      return 'OUT'
    case 'DELIVERED':
      return 'OWED'
    default:
      return 'ENDED'
  }
}

export const STAGES: { key: Stage; label: string; icon: LucideIcon }[] = [
  { key: 'NEW', label: 'Chờ nhận', icon: Inbox },
  { key: 'BOOKED', label: 'Hẹn giờ', icon: Clock },
  {
    key: 'MAKING',
    get label() {
      return sayFor('Đang nấu', 'Đang soạn')
    },
    icon: ChefHat,
  },
  { key: 'READY', label: 'Chờ giao', icon: PackageCheck },
  { key: 'OUT', label: 'Đang giao', icon: Bike },
  { key: 'OWED', label: 'Chờ nộp tiền', icon: Banknote },
]

export const ENDED: Partial<Record<WebOrderView['state'], { label: string; icon: LucideIcon }>> = {
  DONE: { label: 'Đã xong', icon: CircleCheck },
  REJECTED: { label: 'Đã từ chối', icon: Ban },
  CANCELLED: { label: 'Đã hủy', icon: Ban },
  EXPIRED: { label: 'Hết hạn', icon: Clock },
}

export type Carried = { driverId: string; name: string; orders: WebOrderView[]; amount: number }

/** Mỗi tài xế đang giữ bao nhiêu tiền của quán, người giữ nhiều đứng trước. */
export function carriedBy(orders: WebOrderView[]): Carried[] {
  const found = new Map<string, Carried>()
  for (const o of orders) {
    if (o.state !== 'DELIVERED' || !o.driverId) continue
    const one = found.get(o.driverId) ?? {
      driverId: o.driverId,
      name: o.driverName ?? 'Người giao',
      orders: [],
      amount: 0,
    }
    one.orders.push(o)
    one.amount += o.due ?? 0
    found.set(o.driverId, one)
  }
  return [...found.values()].sort((a, b) => b.amount - a.amount)
}

/** Người của cửa hàng, hoặc đơn vị giao hàng. */
export const carrierOf = (o: WebOrderView) => o.driverName ?? o.courier

/** Đơn có thể đã xóa tên sau 30 ngày. */
export const guestOf = (o: WebOrderView) => o.guestName ?? 'Khách web'

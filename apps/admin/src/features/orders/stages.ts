import {
  Banknote,
  CircleCheck,
  CircleX,
  HandPlatter,
  Hourglass,
  type LucideIcon,
  ReceiptText,
} from 'lucide-react'
import type { OrderListEntry, OrderListEntryStatus } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'

export type Stage = 'READY' | 'UNPAID' | 'WAITING'

/** Mỗi đơn đang bán nằm ở đúng một nhóm: việc gấp nhất của nó. */
export function stageOf(o: OrderListEntry): Stage {
  if (o.due > 0) return 'UNPAID'
  return o.pendingCancels > 0 || o.awaitingReturn ? 'WAITING' : 'READY'
}

/** Đúng thứ tự cần làm. */
export const STAGES: { key: Stage; label: string; icon: LucideIcon }[] = [
  { key: 'READY', label: 'Cần giao', icon: HandPlatter },
  { key: 'UNPAID', label: 'Chờ thu', icon: Banknote },
  { key: 'WAITING', label: 'Chờ duyệt', icon: Hourglass },
]

export const STATUS: Record<OrderListEntryStatus, { label: string; tone: Tone; icon: LucideIcon }> =
  {
    OPEN: { label: 'Đang bán', tone: 'busy', icon: ReceiptText },
    COMPLETED: { label: 'Đã xong', tone: 'plain', icon: CircleCheck },
    CANCELLED: { label: 'Đã hủy', tone: 'gone', icon: CircleX },
  }

import {
  Banknote,
  ChefHat,
  CircleCheck,
  CircleX,
  Combine,
  HandPlatter,
  Hourglass,
  type LucideIcon,
  ReceiptText,
} from 'lucide-react'
import type { OrderListEntry, OrderListEntryStatus } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'
import { sayFor } from '@/lib/wording'

export type Stage = 'READY' | 'UNPAID' | 'COOKING' | 'DONE'

/** Mỗi đơn đang bán nằm ở đúng một nhóm: việc gấp nhất của nó. */
export function stageOf(o: OrderListEntry): Stage {
  if (o.ready > 0) return 'READY'
  if (o.waiting > 0) return 'COOKING'
  return o.due > 0 ? 'UNPAID' : 'DONE'
}

/** Đúng thứ tự cần làm. */
export const STAGES: { key: Stage; label: string; icon: LucideIcon }[] = [
  { key: 'READY', label: 'Cần giao', icon: HandPlatter },
  { key: 'UNPAID', label: 'Chờ thu', icon: Banknote },
  {
    key: 'COOKING',
    get label() {
      return sayFor('Đang nấu', 'Đang soạn')
    },
    icon: ChefHat,
  },
  { key: 'DONE', label: 'Chờ đóng', icon: Hourglass },
]

export const STATUS: Record<OrderListEntryStatus, { label: string; tone: Tone; icon: LucideIcon }> =
  {
    OPEN: { label: 'Đang bán', tone: 'busy', icon: ReceiptText },
    COMPLETED: { label: 'Đã xong', tone: 'plain', icon: CircleCheck },
    CANCELLED: { label: 'Đã hủy', tone: 'gone', icon: CircleX },
    MERGED: { label: 'Đã dồn', tone: 'plain', icon: Combine },
  }

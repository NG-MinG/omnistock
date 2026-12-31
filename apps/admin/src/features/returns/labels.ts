import {
  Ban,
  CircleCheck,
  CircleX,
  Hourglass,
  type LucideIcon,
  PackageCheck,
  PackageX,
} from 'lucide-react'
import type {
  ReturnLineCondition,
  ReturnRequestReason,
  ReturnViewStatus,
} from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'

export const RETURN_REASONS: Record<ReturnRequestReason, string> = {
  DEFECTIVE: 'Hàng lỗi',
  WRONG_ITEM: 'Giao nhầm hàng',
  NOT_SUITABLE: 'Không vừa, không hợp',
  CHANGED_MIND: 'Khách đổi ý',
  OTHER: 'Lý do khác',
}

export const CONDITIONS: { value: ReturnLineCondition; label: string; icon: LucideIcon }[] = [
  { value: 'RESELLABLE', label: 'Bán lại được', icon: PackageCheck },
  { value: 'DAMAGED', label: 'Hỏng', icon: PackageX },
  { value: 'NOT_RETURNED', label: 'Không nhận lại', icon: Ban },
]

export const RETURN_STATUS: Record<
  ReturnViewStatus,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  PENDING: { label: 'Chờ duyệt', tone: 'attention', icon: Hourglass },
  APPROVED: { label: 'Đã duyệt', tone: 'busy', icon: CircleCheck },
  REJECTED: { label: 'Không duyệt', tone: 'gone', icon: CircleX },
}

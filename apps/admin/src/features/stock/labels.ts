import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CalendarX,
  ClipboardList,
  Droplets,
  Ellipsis,
  type LucideIcon,
  PackageOpen,
  ReceiptText,
  Scale,
  SearchX,
  Trash2,
  Truck,
  Undo2,
  Users,
} from 'lucide-react'
import type {
  StockCardEntryKind,
  StockDocumentRequestReason,
  StockDocumentViewKind,
} from '@/api/generated/api'
import { say } from '@/lib/wording'

export const DOCUMENT_KIND: Record<StockDocumentViewKind, string> = {
  ISSUE: 'Xuất kho',
  RECEIPT: 'Nhập kho',
  COUNT: 'Kiểm kê',
}
export const DOCUMENT_ICON: Record<StockDocumentViewKind, LucideIcon> = {
  ISSUE: ArrowUpFromLine,
  RECEIPT: ArrowDownToLine,
  COUNT: ClipboardList,
}
export const ISSUE_REASONS: Record<NonNullable<StockDocumentRequestReason>, string> = {
  SPOILED: 'Hỏng',
  EXPIRED: 'Hết hạn',
  BROKEN: 'Đổ vỡ',
  LOST: 'Mất',
  INTERNAL_USE: 'Dùng nội bộ',
  RETURNED: 'Trả nhà cung cấp',
  OTHER: 'Khác',
}
/** Hàng còn đó để chụp. Mất hay dùng nội bộ thì không có gì mà chụp. */
export const HAS_EVIDENCE: ReadonlySet<StockDocumentRequestReason> = new Set([
  'SPOILED',
  'EXPIRED',
  'BROKEN',
  'OTHER',
])
export const REASON_ICON: Record<NonNullable<StockDocumentRequestReason>, LucideIcon> = {
  SPOILED: Trash2,
  EXPIRED: CalendarX,
  BROKEN: Droplets,
  LOST: SearchX,
  INTERNAL_USE: Users,
  RETURNED: Truck,
  OTHER: Ellipsis,
}
export const ENTRY_ICON: Record<StockCardEntryKind, LucideIcon> = {
  SOLD: ReceiptText,
  SALE_CANCELLED: Undo2,
  SALE_RETURNED: PackageOpen,
  WRITTEN_OFF: Trash2,
  USED: Users,
  RETURNED: Truck,
  RECEIVED: ArrowDownToLine,
  COUNTED: ClipboardList,
  TRANSFERRED_OUT: ArrowLeftRight,
  TRANSFERRED_IN: ArrowLeftRight,
  TRANSFER_GAP: Scale,
}
export const ENTRY_KIND: Record<StockCardEntryKind, string> = {
  SOLD: 'Bán',
  get SALE_CANCELLED() {
    return say('Hủy món')
  },
  SALE_RETURNED: 'Khách trả lại',
  WRITTEN_OFF: 'Hủy, hỏng, mất',
  USED: 'Dùng nội bộ',
  RETURNED: 'Trả nhà cung cấp',
  RECEIVED: 'Nhập',
  COUNTED: 'Kiểm kê',
  TRANSFERRED_OUT: 'Chuyển đi',
  TRANSFERRED_IN: 'Chuyển đến',
  TRANSFER_GAP: 'Lệch khi nhận hàng chuyển',
}

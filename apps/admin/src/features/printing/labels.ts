import {
  ArrowLeftRight,
  Banknote,
  Calculator,
  FileText,
  type LucideIcon,
  ReceiptText,
  Truck,
  Undo2,
  Warehouse,
} from 'lucide-react'
import type {
  PrintTemplateViewPaper,
  PrintTemplateViewPartsItem,
  PrintViewKind,
} from '@/api/generated/api'

export type PrintKind = PrintViewKind
export type Paper = PrintTemplateViewPaper
export type Part = PrintTemplateViewPartsItem

export const KIND_NAMES: Record<PrintKind, string> = {
  BILL: 'Tạm tính',
  RECEIPT: 'Thanh toán',
  DELIVERY: 'Giao hàng',
  RETURN: 'Trả hàng',
  CASH_MOVE: 'Thu, chi',
  SHIFT: 'Đóng ca',
  STOCK: 'Phiếu kho',
  QUOTE: 'Báo giá',
}
export const KIND_ICONS: Record<PrintKind, LucideIcon> = {
  BILL: ReceiptText,
  RECEIPT: Banknote,
  DELIVERY: Truck,
  RETURN: Undo2,
  CASH_MOVE: ArrowLeftRight,
  SHIFT: Calculator,
  STOCK: Warehouse,
  QUOTE: FileText,
}
export const KINDS = Object.keys(KIND_NAMES) as PrintKind[]

export const PAPER_NAMES: Record<Paper, string> = {
  MM58: '58 mm',
  MM80: '80 mm',
  A5: 'A5',
  A4: 'A4',
}

export const PART_NAMES: Record<Part, string> = {
  LOGO: 'Logo',
  ADDRESS: 'Địa chỉ chi nhánh',
  PHONE: 'Điện thoại',
  CASHIER: 'Tên người in',
  CUSTOMER: 'Tên khách',
  FOOTER: 'Lời cuối phiếu',
}

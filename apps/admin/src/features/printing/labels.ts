import {
  ArrowLeftRight,
  Banknote,
  Calculator,
  ChefHat,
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
import { say } from '@/lib/wording'

export type PrintKind = PrintViewKind
export type Paper = PrintTemplateViewPaper
export type Part = PrintTemplateViewPartsItem

export const KIND_NAMES: Record<PrintKind, string> = {
  BILL: 'Tạm tính',
  RECEIPT: 'Thanh toán',
  KITCHEN: 'Phiếu bếp',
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
  KITCHEN: ChefHat,
  DELIVERY: Truck,
  RETURN: Undo2,
  CASH_MOVE: ArrowLeftRight,
  SHIFT: Calculator,
  STOCK: Warehouse,
  QUOTE: FileText,
}
/** Bán lẻ không có bếp. */
export const kindsFor = (food: boolean) =>
  (Object.keys(KIND_NAMES) as PrintKind[]).filter((k) => food || k !== 'KITCHEN')

export const PAPER_NAMES: Record<Paper, string> = {
  MM58: '58 mm',
  MM80: '80 mm',
  A5: 'A5',
  A4: 'A4',
}

export const PART_NAMES: Record<Part, string> = {
  LOGO: 'Logo',
  get ADDRESS() {
    return say('Địa chỉ cửa hàng')
  },
  PHONE: 'Điện thoại',
  CASHIER: 'Tên người in',
  CUSTOMER: 'Tên khách',
  FOOTER: 'Lời cuối phiếu',
}

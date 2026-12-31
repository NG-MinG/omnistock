import type { InvoiceView, IssuedInvoice } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'

export const STATUS: Record<InvoiceView['status'], { label: string; tone: Tone }> = {
  HELD: { label: 'Chờ đóng đơn', tone: 'plain' },
  WAITING: { label: 'Chờ xuất', tone: 'busy' },
  RECORDED: { label: 'Đã ghi số', tone: 'plain' },
  CANCELLED: { label: 'Đã hủy', tone: 'gone' },
}

/** Số hóa đơn dài tối đa 8 chữ số, viết đủ số 0 ở đầu. */
export const numberOf = ({ symbol, number }: IssuedInvoice) =>
  `${symbol} ${String(number).padStart(8, '0')}`

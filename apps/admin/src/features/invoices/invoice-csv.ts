import type { InvoiceView } from '@/api/generated/api'
import { formatDay } from '@/lib/format'

const HEAD = [
  'Ngày bán',
  'Đơn',
  'Số đơn',
  'Loại người mua',
  'Người mua',
  'Mã số thuế',
  'Địa chỉ',
  'Email',
  'Số tiền',
  'Đơn đã đổi',
  'Ký hiệu',
  'Số hóa đơn',
  'Ngày hóa đơn',
]

/** Bảng kê để nhập sang phần mềm hóa đơn. Ô chữ được chặn công thức ở `lib/csv`. */
export const invoiceRows = (list: InvoiceView[]): (string | number)[][] => [
  HEAD,
  ...list.map(({ buyer: b, invoice: i, ...r }) => [
    formatDay(r.day),
    r.orderTitle,
    r.orderNumber,
    b.kind === 'COMPANY' ? 'Đơn vị' : 'Cá nhân',
    b.name,
    b.taxCode ?? '',
    b.address ?? '',
    b.email ?? '',
    r.amount ?? '',
    r.changed ? 'Có' : '',
    i?.symbol ?? '',
    i ? String(i.number).padStart(8, '0') : '',
    i ? formatDay(i.issuedOn) : '',
  ]),
]

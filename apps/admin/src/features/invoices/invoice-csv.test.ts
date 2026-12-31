import { expect, test } from 'vitest'
import type { InvoiceView } from '@/api/generated/api'
import { toCsv } from '@/lib/csv'
import { invoiceRows } from './invoice-csv'

const request: InvoiceView = {
  id: '1',
  orderId: '2',
  orderTitle: 'Bàn 1',
  orderNumber: 12,
  day: '2026-12-29',
  status: 'RECORDED',
  buyer: { kind: 'COMPANY', name: '=HYPERLINK("x")', taxCode: '0312345678', address: '@A1' },
  amount: 125000,
  changed: false,
  invoice: { symbol: '1C26TAA', number: 7, issuedOn: '2026-12-29' },
  askedAt: '2026-12-29T03:00:00Z',
  version: 0,
}

test('ô bắt đầu như công thức thì bị chặn, mã số thuế và số hóa đơn giữ số 0 ở đầu', () => {
  const line = toCsv(invoiceRows([request])).split('\r\n')[1]
  expect(line).toContain(`"'=HYPERLINK(""x"")"`)
  expect(line).toContain(`"'@A1"`)
  expect(line).toContain('"0312345678"')
  expect(line).toContain('"00000007"')
  expect(line).toContain(',125000,')
})

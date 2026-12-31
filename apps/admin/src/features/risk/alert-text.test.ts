import { expect, test } from 'vitest'
import type { RiskAlertView } from '@/api/generated/api'
import { describeAlert } from './alert-text'

const alert = (part: Partial<RiskAlertView>): RiskAlertView => ({
  id: '1',
  rule: 'STAFF_TIP',
  people: ['lan'],
  amount: 0,
  hits: 0,
  sample: 0,
  usual: 0,
  raisedAt: '2026-12-22T10:00:00Z',
  ...part,
})

test('tỷ lệ hủy đổi từ phần nghìn sang phần trăm', () => {
  const text = describeAlert(alert({ rule: 'CANCEL_RATE', hits: 7, sample: 22, usual: 105 }))
  expect(text).toContain('7 trên 22 đơn')
  expect(text).toContain('10,5%')
})

test('ca lệch nêu số ca và tổng tiền', () => {
  const text = describeAlert(
    alert({ rule: 'CASH_DIFFERENCE', hits: 3, sample: 5, amount: 180_000 }),
  )
  expect(text).toContain('3 trên 5 ca')
  expect(text).toMatch(/180\.000/)
})

test('hao hụt nêu số lượng theo đơn vị của nguyên liệu, không phải tiền', () => {
  const text = describeAlert(
    alert({
      rule: 'STOCK_LOSS',
      amount: 1500,
      usual: 125,
      stockItem: { name: 'Thịt bò', unit: 'g' },
    }),
  )
  expect(text).toContain('Thịt bò: mất 1,5 kg')
  expect(text).toContain('12,5%')
  expect(text).not.toContain('₫')
})

test('khách báo bill sai: nêu số trong máy cạnh số bị đòi', () => {
  const told = alert({
    rule: 'GUEST_REPORT',
    orderLabel: 'Bàn 1',
    amount: 50_000,
    guestReport: { problem: 'WRONG_TOTAL', asked: 80_000 },
    message: 'Thêm tiền khăn',
  })
  expect(describeAlert(told)).toMatch(
    /^Bàn 1: khách báo "Bị đòi khác số trong máy"\. Trong máy là 50\.000.*bị đòi 80\.000.*Khách ghi: Thêm tiền khăn$/,
  )
  const silent = alert({ rule: 'GUEST_REPORT', guestReport: { problem: 'ODD_ACCOUNT' } })
  expect(describeAlert(silent)).not.toContain('bị đòi')
})

test('dừng giờ sớm nêu số lượt và nói rõ tiền là ước tính', () => {
  const text = describeAlert(
    alert({ rule: 'CLOCK_STOPPED_EARLY', hits: 3, sample: 12, amount: 250_000 }),
  )
  expect(text).toMatch(/12 lượt gần đây\. 3 lượt .* ước 250\.000/)
})

test('mua giá nhóm quá dày nêu khách, số bill, phần rẻ hơn', () => {
  const text = describeAlert(
    alert({ rule: 'GROUP_PRICE_OFTEN', customer: 'Chị Thủy', hits: 4, amount: 21_150 }),
  )
  expect(text).toMatch(/^Chị Thủy mua 4 bill theo giá nhóm.*21\.150.*Người lập bill: lan\./)
})

test('trừ cọc vào bill khác nêu bill và số tiền', () => {
  const text = describeAlert(
    alert({ rule: 'DEPOSIT_ELSEWHERE', orderLabel: 'Bàn 7', amount: 500_000 }),
  )
  expect(text).toMatch(/^Bàn 7: cọc .* 500\.000.*Người trừ: lan\.$/)
})

test('thiếu vé buffet nêu bàn, số khách, số vé thiếu và số tiền', () => {
  const text = describeAlert(
    alert({ rule: 'TICKETS_SHORT', orderLabel: 'Bàn 9', hits: 2, sample: 6, amount: 298_000 }),
  )
  expect(text).toMatch(/^Bàn 9: từng ghi 6 khách, đóng bàn thiếu 2 vé buffet, .* 298\.000/)
})

test('đơn sàn bán dưới giá kênh nêu số đơn, tổng tiền kém và mức thấp nhất', () => {
  const text = describeAlert(
    alert({ rule: 'CHANNEL_PRICE_LOW', hits: 2, sample: 2, amount: 175_000, usual: 400 }),
  )
  expect(text).toMatch(/2 đơn bán thấp hơn giá kênh, .*175\.000.* kém 40%\. Người nhập: lan\./)
})

// Phần 23: phí dịch vụ (DIN-5). Số mong đợi tính tay.
import { randomBytes } from 'node:crypto'
import { check, finish, id, line, must, outcome, readyToSell, send } from './lib.ts'

const shop = await readyToSell('Quán Có Phí')
const { as, ids, tables, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))
const waiter = as(await hire('WAITER', 'phuc-vu'))

type Line = { id: string; name: string; status: string }
const setCharge = (who: typeof boss, percent: unknown) => who('PUT', '/service-charge', { percent })
const seat = (table: string) => must(waiter('PUT', `/sessions/${id()}`, { tableId: table }))
const order = (key: string, lines: unknown[]) =>
  must(waiter('PUT', `/orders/${key}/rounds/${id()}`, { lines }))
const view = (key: string) => must(cashier('GET', `/orders/${key}`))
/** Mức phí, tiền phí, khách phải trả. */
const bill = async (key: string) => {
  const { servicePercent, serviceFee, total } = await view(key)
  return [servicePercent, serviceFee, total]
}
const lineOf = async (key: string, name: string): Promise<Line> =>
  (await view(key)).lines.find((l: Line) => l.name === name && l.status !== 'VOIDED')
const move = async (from: string, name: string, to: string | null, key = id()) => {
  const lines = [{ lineId: (await lineOf(from, name)).id, quantity: 1 }]
  await must(waiter('PUT', `/orders/${from}/moves/${key}`, { toOrderId: to, lines }))
  return key
}
const pay = (key: string, amount: number) =>
  must(cashier('PUT', `/orders/${key}/payments/${id()}`, { amount, tendered: amount }))

const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 500_000 }))

// Bàn 1 mở khi quán chưa thu phí.
const one = await seat(tables[0])
await order(one.orderId, [line(ids.pho, 1)])
check('Quán chưa đặt phí: 1 phở', [0, 0, 60_000], await bill(one.orderId))

check('Quản lý đặt phí', '403', outcome(await setCharge(manager, 5)))
check('Phí 31%', '400 VALIDATION_FAILED', outcome(await setCharge(boss, 31)))
check('Phí âm', '400 VALIDATION_FAILED', outcome(await setCharge(boss, -1)))
await must(setCharge(boss, 5))
check('Chủ quán đặt 5%', 5, (await must(boss('GET', '/service-charge'))).percent)
await order(one.orderId, [line(ids.beer, 1)])
check('Bàn 1 mở từ trước, gọi thêm bia: vẫn không phí', [0, 0, 90_000], await bill(one.orderId))

const { code } = await must(manager('PUT', `/tables/${tables[1]}/qr-code`, { replaces: null }))
const guest = (method: string, path: string, body?: unknown) =>
  send({ 'X-Table-Code': code, 'X-Guest-Key': key }, method, `/public${path}`, body)
const key = randomBytes(24).toString('base64url')
const before = await must(guest('GET', '/table'))
check(
  'Khách quét Bàn 2, chưa gọi gì: đã thấy mức phí',
  [false, 5],
  [before.open, before.servicePercent],
)

const two = await seat(tables[1])
await order(two.orderId, [line(ids.pho, 2), line(ids.beer, 1)])
check('2 phở + 1 bia: 150.000 + 7.500', [5, 7_500, 157_500], await bill(two.orderId))
await must(
  manager('PUT', `/orders/${two.orderId}/discounts/${id()}`, {
    percent: 10,
    reason: 'REGULAR_CUSTOMER',
  }),
)
check('Giảm 10%: 135.000 + 6.750', [5, 6_750, 141_750], await bill(two.orderId))

await must(setCharge(boss, 10))
check('Đổi lên 10%: Bàn 2 giữ 5%', [5, 6_750, 141_750], await bill(two.orderId))

const three = await seat(tables[2])
await order(three.orderId, [line(ids.pho, 1), line(ids.beer, 2)])
check('Bàn 3 mở sau: 120.000 + 12.000', [10, 12_000, 132_000], await bill(three.orderId))
const apart = await move(three.orderId, 'Bia', null)
check(
  'Tách 1 bia ra bill riêng: 99.000 + 33.000, tổng không đổi',
  [
    [10, 9_000, 99_000],
    [10, 3_000, 33_000],
  ],
  [await bill(three.orderId), await bill(apart)],
)
await move(apart, 'Bia', three.orderId)
check('Trả bia về bill cũ', [10, 12_000, 132_000], await bill(three.orderId))
await must(
  waiter('PUT', `/sessions/${one.id}/tables/${tables[2]}`, { sessionId: three.id, oneBill: true }),
)
check(
  'Gộp Bàn 3 (10%) vào bill Bàn 1 (0%): dùng mức thấp, 90.000 + 120.000',
  [0, 0, 210_000],
  await bill(one.orderId),
)

const takeaway = id()
await must(waiter('PUT', `/takeaways/${takeaway}`, { lines: [line(ids.pho, 1)] }))
check('Mang đi không phí', [0, 0, 60_000], await bill(takeaway))

for (const l of (await view(two.orderId)).lines as Line[])
  await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
await pay(two.orderId, 135_000)
const close = () => waiter('PUT', `/sessions/${two.id}/bills/${two.orderId}/closed`)
check('Trả đủ tiền món, thiếu phí: chưa đóng được', '409 NOT_FULLY_PAID', outcome(await close()))
await pay(two.orderId, 6_750)
check('Trả nốt 6.750', '200', outcome(await close()))

const { businessDate } = await view(two.orderId)
const { sales } = await must(manager('GET', `/days/${businessDate}`))
check(
  'Trong ngày: bán 141.750, gồm phí 6.750, giảm 15.000',
  [141_750, 6_750, 15_000],
  [sales.sales, sales.serviceFees, sales.discounted],
)
const report = await must(manager('GET', `/sales-report?from=${businessDate}&to=${businessDate}`))
check('Báo cáo cùng số', [141_750, 6_750], [report.totals.sales, report.totals.serviceFees])
const other = await readyToSell('Quán Không Phí')
check(
  'Quán khác xem mức phí của quán này',
  '404 NOT_FOUND',
  outcome(await other.as(other.owner)('GET', `/../${shop.store}/service-charge`)),
)
finish()

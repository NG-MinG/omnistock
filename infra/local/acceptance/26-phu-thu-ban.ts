// Phần 28: phụ thu bàn (DIN-5). Số mong đợi tính tay.
import { randomBytes } from 'node:crypto'
import { check, finish, id, line, must, outcome, readyToSell, send } from './lib.ts'

const shop = await readyToSell('Quán Có Phòng Riêng')
const { as, ids, tables, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))
const waiter = as(await hire('WAITER', 'phuc-vu'))

type Line = { id: string; name: string; status: string }
type Table = { id: string; surcharge: number; version: number }
const setSurcharge = async (who: typeof boss, tableId: string, surcharge: unknown) => {
  const now = (await must(boss('GET', '/tables'))).find((t: Table) => t.id === tableId)
  return who('PUT', `/tables/${tableId}`, { ...now, surcharge })
}
const seat = (table: string) => must(waiter('PUT', `/sessions/${id()}`, { tableId: table }))
const order = (key: string, lines: unknown[]) =>
  must(waiter('PUT', `/orders/${key}/rounds/${id()}`, { lines }))
const view = (key: string) => must(cashier('GET', `/orders/${key}`))
/** Phụ thu, khách phải trả. */
const bill = async (key: string) => {
  const { surcharge, total } = await view(key)
  return [surcharge, total]
}
const pay = (key: string, amount: number) =>
  must(cashier('PUT', `/orders/${key}/payments/${id()}`, { amount, tendered: amount }))
const waive = (who: typeof boss, key: string, reason: string) =>
  who('PUT', `/orders/${key}/surcharge-waived`, { reason })

await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 500_000 }))
const [room, plain, vip] = tables

check('Phục vụ đặt phụ thu', '403', outcome(await setSurcharge(waiter, room, 50_000)))
check('Số âm', '400 VALIDATION_FAILED', outcome(await setSurcharge(boss, room, -1)))
check('Trên 10 triệu', '400 VALIDATION_FAILED', outcome(await setSurcharge(boss, room, 10_000_001)))
await must(setSurcharge(manager, room, 50_000))
await must(setSurcharge(boss, vip, 80_000))
check(
  'Phòng 50.000, VIP 80.000 hiện trên sơ đồ',
  [50_000, 80_000],
  [
    (await must(waiter('GET', '/floor'))).find((t: Table) => t.id === room).surcharge,
    (await must(waiter('GET', '/floor'))).find((t: Table) => t.id === vip).surcharge,
  ],
)

const { code } = await must(manager('PUT', `/tables/${room}/qr-code`, { replaces: null }))
const key = randomBytes(24).toString('base64url')
const guest = await must(send({ 'X-Table-Code': code, 'X-Guest-Key': key }, 'GET', '/public/table'))
check(
  'Khách quét phòng, chưa gọi gì: đã thấy phụ thu',
  [false, 50_000],
  [guest.open, guest.surcharge],
)

const one = await seat(room)
check('Mở phòng, chưa gọi món: chưa thu', [0, 0], await bill(one.orderId))
await order(one.orderId, [line(ids.pho, 2), line(ids.beer, 1)])
check('2 phở + 1 bia + phòng', [50_000, 200_000], await bill(one.orderId))
await must(
  manager('PUT', `/orders/${one.orderId}/discounts/${id()}`, {
    percent: 10,
    reason: 'REGULAR_CUSTOMER',
  }),
)
check('Giảm 10% chỉ tính trên món: 135.000 + 50.000', [50_000, 185_000], await bill(one.orderId))
await must(setSurcharge(boss, room, 60_000))
check('Đổi phụ thu lên 60.000: bill đang mở giữ 50.000', [50_000, 185_000], await bill(one.orderId))
for (const l of (await view(one.orderId)).lines as Line[])
  await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
await pay(one.orderId, 135_000)
const close = () => waiter('PUT', `/sessions/${one.id}/closed`)
check('Trả đủ tiền món, thiếu phụ thu', '409 NOT_FULLY_PAID', outcome(await close()))
await pay(one.orderId, 50_000)
check('Trả nốt 50.000', '200', outcome(await close()))
check(
  'Quản lý bỏ phụ thu của bill đã đóng',
  '409 ORDER_CLOSED',
  outcome(await waive(manager, one.orderId, 'Khách quen')),
)

const two = await seat(plain)
await order(two.orderId, [line(ids.pho, 1)])
check('Bàn thường: không phụ thu', [0, 60_000], await bill(two.orderId))
const go = (table: string) => must(waiter('PUT', `/sessions/${two.id}/table`, { tableId: table }))
await go(room)
check('Chuyển sang phòng 60.000', [60_000, 120_000], await bill(two.orderId))
await go(vip)
await go(vip)
check(
  'Chuyển tiếp sang VIP 80.000: thêm 20.000, bấm lại không thêm',
  [80_000, 140_000],
  await bill(two.orderId),
)
await go(plain)
check('Về bàn thường trước khi thu: không bớt', [80_000, 140_000], await bill(two.orderId))
await must(waiter('PUT', `/sessions/${two.id}/tables/${room}`, { sessionId: null, oneBill: true }))
check('Gộp thêm phòng 60.000', [140_000, 200_000], await bill(two.orderId))

check('Thu ngân bỏ phụ thu', '403', outcome(await waive(cashier, two.orderId, 'Khách quen')))
check(
  'Bỏ mà không ghi lý do',
  '400 VALIDATION_FAILED',
  outcome(await waive(manager, two.orderId, ' ')),
)
await must(waive(manager, two.orderId, 'Phòng hỏng máy lạnh'))
check('Quản lý bỏ có lý do', [0, 60_000], await bill(two.orderId))

const { businessDate } = await view(one.orderId)
const { sales } = await must(manager('GET', `/days/${businessDate}`))
check(
  'Trong ngày: bán 185.000, gồm phụ thu 50.000',
  [185_000, 50_000],
  [sales.sales, sales.surcharges],
)
const report = await must(manager('GET', `/sales-report?from=${businessDate}&to=${businessDate}`))
check('Báo cáo cùng số', [185_000, 50_000], [report.totals.sales, report.totals.surcharges])
const other = await readyToSell('Quán Không Phòng')
check(
  'Quán khác bỏ phụ thu của quán này',
  '404 NOT_FOUND',
  outcome(
    await other.as(other.owner)('PUT', `/../${shop.store}/orders/${two.orderId}/surcharge-waived`, {
      reason: 'thử',
    }),
  ),
)
finish()

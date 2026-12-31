// Phần 8: giảm giá và món tặng (ORD-7). Số mong đợi tính tay.
import { check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Giảm Giá')
const { as, ids, tables, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))
const waiter = as(await hire('WAITER', 'phuc-vu'))
type Person = typeof boss

const opened = await must(cashier('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
const order = opened.orderId
const view = () => must(cashier('GET', `/orders/${order}`))
const total = async () => (await view()).total
const send = (lines: unknown[]) =>
  must(cashier('PUT', `/orders/${order}/rounds/${id()}`, { lines }))
const discount = (who: Person, body: object, key = id()) =>
  who('PUT', `/orders/${order}/discounts/${key}`, { reason: 'REGULAR_CUSTOMER', ...body })
const gift = (who: Person, lineId: string, quantity: number, key = id()) =>
  who('PUT', `/order-lines/${lineId}/gifts/${key}`, { quantity, reason: 'APOLOGY' })
const decide = (who: Person, key: string, approve: boolean) =>
  who('PUT', `/discounts/${key}/decision`, { approve })
const remove = (who: Person, key: string) => who('PUT', `/discounts/${key}/removed`)

await send([line(ids.pho, 2), line(ids.beer, 3)])
check('Gọi 2 phở 60.000 + 3 bia 30.000', 210_000, await total())
check('Phục vụ giảm giá', '403', outcome(await discount(waiter, { percent: 5 })))

const first = id()
const asked = await discount(cashier, { percent: 10 }, first)
check(
  'Thu ngân xin giảm 10%: chờ duyệt, bill chưa đổi',
  ['PENDING', 210_000],
  [asked.body.status, await total()],
)
check('Thu ngân tự duyệt', '403', outcome(await decide(cashier, first, true)))
check(
  'Quản lý duyệt: 210.000 − 21.000',
  [204, 189_000],
  [(await decide(manager, first, true)).status, await total()],
)
await send([line(ids.pho, 1)])
check('Gọi thêm 1 phở, 10% tính lại: 270.000 − 27.000', 243_000, await total())
check(
  'Giảm chồng khoản thứ hai',
  '409 DISCOUNT_EXISTS',
  outcome(await discount(boss, { amount: 1 })),
)

const beer = (await view()).lines.find((l: { name: string }) => l.name === 'Bia')
const beerGift = id()
const given = await gift(manager, beer.id, 1, beerGift)
check(
  'Quản lý tặng 1 trong 3 bia: tổng giảm 54.000/270.000 = đúng 20%',
  ['APPROVED', 216_000],
  [given.body.status, await total()],
)
await gift(manager, beer.id, 1, beerGift)
check('Mất mạng, gửi lại đúng lệnh tặng đó', 216_000, await total())
const rest = (await view()).lines.find(
  (l: { name: string; giftId: string | null }) => l.name === 'Bia' && !l.giftId,
)
const over = id()
check(
  'Tặng thêm 1 bia, vượt 20%: phải chờ',
  'PENDING',
  (await gift(manager, rest.id, 1, over)).body.status,
)
check(
  'Quản lý tự duyệt khoản mình xin',
  '409 OWN_REQUEST',
  outcome(await decide(manager, over, true)),
)
check(
  'Còn khoản chờ thì chưa đóng được bàn',
  '409 DISCOUNT_PENDING',
  outcome(await cashier('PUT', `/sessions/${opened.id}/closed`)),
)
check(
  'Chủ quán duyệt: (270.000 − 60.000) × 90%',
  [204, 189_000],
  [(await decide(boss, over, true)).status, await total()],
)
await must(remove(cashier, over))
check('Bỏ khoản tặng đó: bill tăng lại', 216_000, await total())

await must(cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: order }))
await must(remove(manager, first))
check('Bỏ giảm 10%: 270.000 − 30.000', 240_000, await total())
const late = id()
check(
  'Đã in tạm tính: quản lý giảm 1% cũng phải chờ',
  'PENDING',
  (await discount(manager, { percent: 1 }, late)).body.status,
)
await must(decide(boss, late, false))
check('Chủ quán từ chối: bill giữ nguyên', 240_000, await total())

const drawer = (await must(cashier('GET', '/drawers')))[0].id
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: drawer, openingCash: 0 }))
await must(
  cashier('PUT', `/orders/${order}/payments/${id()}`, { amount: 240_000, tendered: 250_000 }),
)
check(
  'Khách trả đủ rồi mới giảm khống 40.000',
  '409 REFUND_FIRST',
  outcome(await discount(boss, { amount: 40_000 })),
)

for (const l of (await view()).lines) {
  if (l.status !== 'VOIDED')
    await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
}
check('Đóng bàn', '200', outcome(await cashier('PUT', `/sessions/${opened.id}/closed`)))
const { businessDate } = await view()
const day = await must(manager('GET', `/days/${businessDate}`))
check('Trong ngày: bán được / giảm giá', [240_000, 30_000], [day.sales.sales, day.sales.discounted])
check('Giảm giá đơn đã đóng', '409 ORDER_CLOSED', outcome(await discount(boss, { percent: 5 })))
check(
  'Quản lý đổi hạn mức',
  '403',
  outcome(await manager('PUT', '/discount-policy', { cashierPercent: 50, managerPercent: 50 })),
)
finish()

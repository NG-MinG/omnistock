// Phần 9: gộp bàn, tách bill (DIN-1 phần 2). Số mong đợi tính tay.
import { check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Nhóm Đông')
const { as, ids, tables, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))
const waiter = as(await hire('WAITER', 'phuc-vu'))
const cook = as(await hire('KITCHEN', 'bep'))

type Line = { id: string; name: string; quantity: number; status: string; from: string | null }
const seat = (table: string | undefined) =>
  must(waiter('PUT', `/sessions/${id()}`, { tableId: table }))
const send = (order: string, lines: unknown[]) =>
  must(waiter('PUT', `/orders/${order}/rounds/${id()}`, { lines }))
const view = (order: string) => must(cashier('GET', `/orders/${order}`))
const total = async (order: string) => (await view(order)).total
const lineOf = async (order: string, name: string): Promise<Line> =>
  (await view(order)).lines.find((l: Line) => l.name === name && l.status !== 'VOIDED')
const move = (from: string, lineId: string, quantity: number, to: string | null, key = id()) =>
  waiter('PUT', `/orders/${from}/moves/${key}`, { toOrderId: to, lines: [{ lineId, quantity }] })
const join = (session: string, table: string | undefined, seen: string | null, oneBill: boolean) =>
  waiter('PUT', `/sessions/${session}/tables/${table}`, { sessionId: seen, oneBill })
const floor = async (index: number) =>
  (await must(waiter('GET', '/floor'))).find((t: { id: string }) => t.id === tables[index])
const pay = (order: string, amount: number) =>
  cashier('PUT', `/orders/${order}/payments/${id()}`, { amount, tendered: amount })
const serveAll = async (order: string) => {
  for (const l of (await view(order)).lines as Line[]) {
    if (l.status !== 'VOIDED')
      await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
  }
}

const one = await seat(tables[0])
const two = await seat(tables[1])
await send(one.orderId, [line(ids.pho, 2)])
await send(two.orderId, [line(ids.pho, 1), line(ids.beer, 3)])
check(
  'Bàn 1: 2 phở; Bàn 2: 1 phở + 3 bia',
  [120_000, 150_000],
  [await total(one.orderId), await total(two.orderId)],
)
check(
  'Bếp gộp bàn',
  '403',
  outcome(await cook('PUT', `/sessions/${one.id}/tables/${tables[1]}`, { oneBill: true })),
)
check(
  'Gộp Bàn 2 mà màn hình cũ còn tưởng bàn trống',
  '409 TABLE_CHANGED',
  outcome(await join(one.id, tables[1], null, true)),
)
await must(join(one.id, tables[1], two.id, true))
check('Gộp chung một bill: 120.000 + 150.000', 270_000, await total(one.orderId))
await must(join(one.id, tables[1], two.id, true))
check('Mất mạng, gửi lại lệnh gộp', 270_000, await total(one.orderId))
const second = await floor(1)
check(
  'Sơ đồ: Bàn 2 đi theo Bàn 1, tiền không đếm hai lần',
  ['Bàn 1', one.id, 0, 270_000],
  [second.joinedTo, second.sessionId, second.total, (await floor(0)).total],
)
const old = await view(two.orderId)
check('Đơn cũ của Bàn 2', ['MERGED', one.orderId, 0], [old.status, old.mergedInto, old.total])
check('Bia vẫn ghi gọi ở Bàn 2', 'Bàn 2', (await lineOf(one.orderId, 'Bia')).from)
const board = await must(cook('GET', '/kitchen'))
check(
  'Bếp thấy mọi món ở Bàn 1',
  ['Bàn 1', 'Bàn 1', 'Bàn 1'],
  board.map((l: { orderLabel: string }) => l.orderLabel),
)

const beer = await lineOf(one.orderId, 'Bia')
const bill2 = id()
await must(move(one.orderId, beer.id, 2, null, bill2))
check(
  'Tách 2 trong 3 bia sang bill 2',
  [210_000, 60_000],
  [await total(one.orderId), await total(bill2)],
)
await must(move(one.orderId, beer.id, 2, null, bill2))
check('Gửi lại đúng lệnh tách đó', 60_000, await total(bill2))
check(
  'Cùng mã nhưng đổi số phần',
  '409 MOVE_REUSED',
  outcome(await move(one.orderId, beer.id, 1, null, bill2)),
)
check('Tổng cả bàn vẫn là', [270_000, 2], [(await floor(0)).total, (await floor(0)).bills])

const off = id()
await must(boss('PUT', `/orders/${bill2}/discounts/${off}`, { percent: 10, reason: 'PROMOTION' }))
check('Giảm 10% riêng bill 2', [54_000, 210_000], [await total(bill2), await total(one.orderId)])
check(
  'Chuyển món vào bill đang giảm giá',
  '409 DISCOUNT_EXISTS',
  outcome(await move(one.orderId, beer.id, 1, bill2)),
)
await must(boss('PUT', `/discounts/${off}/removed`))
// Nhóm 270.000đ, quản lý được 20% = 54.000đ.
const beer2 = await lineOf(bill2, 'Bia')
const giving = await must(
  manager('PUT', `/order-lines/${beer2.id}/gifts/${id()}`, { quantity: 1, reason: 'APOLOGY' }),
)
check('Quản lý tặng 1 bia ở bill 2 (11% cả nhóm)', 'APPROVED', giving.status)
const extra = id()
const more = await must(
  manager('PUT', `/orders/${one.orderId}/discounts/${extra}`, {
    amount: 25_000,
    reason: 'PROMOTION',
  }),
)
check(
  'Giảm tiếp 25.000 ở bill 1: riêng bill thì trong mức, cả nhóm thì vượt',
  'PENDING',
  more.status,
)
await must(boss('PUT', `/discounts/${extra}/decision`, { approve: false }))

const drawer = (await must(cashier('GET', '/drawers')))[0].id
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: drawer, openingCash: 0 }))
await must(pay(bill2, 30_000))
check('Thu quá số của bill 2', '409 OVERPAID', outcome(await pay(bill2, 1)))
const paidBeer = (await view(bill2)).lines.find((l: Line & { giftId: string | null }) => !l.giftId)
check(
  'Khách trả bill 2 rồi mới rút bia ra khỏi bill',
  '409 REFUND_FIRST',
  outcome(await move(bill2, paidBeer.id, 1, one.orderId)),
)
check('Còn thiếu của cả bàn', 210_000, (await floor(0)).due)

const third = await must(join(one.id, tables[2], null, true))
const child = third.joined.find((t: { tableId: string }) => t.tableId === tables[2])
check('Gộp thêm Bàn 3 đang trống: không sinh bill', 2, (await view(one.orderId)).bills.length)
check(
  'Bàn 3 đang gộp thì không tự đóng được',
  '409 TABLE_JOINED',
  outcome(await waiter('PUT', `/sessions/${child.sessionId}/closed`)),
)
const pho = await lineOf(one.orderId, 'Phở bò')
const own = id()
await must(move(one.orderId, pho.id, 1, null, own))
await must(waiter('PUT', `/sessions/${child.sessionId}/separated`, { orderId: own }))
const free = await floor(2)
check('Tách Bàn 3 ra, mang theo 1 phở', [null, 60_000], [free.joinedTo, free.total])
check('Bàn 1 còn lại', 150_000, (await floor(0)).due)

await must(cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: own }))
await must(send(own, [line(ids.pho, 2)]))
const extraPho = (await view(own)).lines.at(-1)
const printed = id()
await must(move(own, extraPho.id, 2, null, printed))
const ask = id()
await must(
  waiter('PUT', `/order-lines/${extraPho.id}/cancel-requests/${ask}`, {
    quantity: 2,
    reason: 'CUSTOMER_CHANGED',
  }),
)
check(
  'In tạm tính, tách sang bill mới rồi nhờ bếp hủy',
  '409 NEEDS_MANAGER',
  outcome(await cook('PUT', `/cancel-requests/${ask}/decision`, { approve: true })),
)
await must(manager('PUT', `/cancel-requests/${ask}/decision`, { approve: true }))
const alerts = await must(boss('GET', '/risk-alerts'))
check(
  'Quản lý duyệt hủy 120.000: chủ quán có cảnh báo',
  ['CANCEL_AFTER_BILL', 120_000],
  [alerts[0]?.rule, alerts[0]?.amount],
)

await serveAll(one.orderId)
await serveAll(bill2)
check(
  'Đóng Bàn 1 khi bill 1 chưa trả',
  '409 NOT_FULLY_PAID',
  outcome(await waiter('PUT', `/sessions/${one.id}/closed`)),
)
await must(pay(one.orderId, 150_000))
check('Trả đủ cả hai bill', '200', outcome(await waiter('PUT', `/sessions/${one.id}/closed`)))
check(
  'Hai bill hoàn tất, Bàn 2 trống theo',
  ['COMPLETED', 'COMPLETED', null],
  [(await view(one.orderId)).status, (await view(bill2)).status, (await floor(1)).sessionId],
)
const { businessDate } = await view(own)
const day = await must(manager('GET', `/days/${businessDate}`))
check(
  'Trong ngày: bán 150.000 + 30.000, giảm 30.000',
  [180_000, 30_000],
  [day.sales.sales, day.sales.discounted],
)
const other = await readyToSell('Quán Bên Cạnh')
check(
  'Quán khác chuyển món của quán này',
  '404 NOT_FOUND',
  outcome(
    await other.as(other.owner)('PUT', `/orders/${own}/moves/${id()}`, {
      toOrderId: null,
      lines: [{ lineId: pho.id, quantity: 1 }],
    }),
  ),
)
finish()

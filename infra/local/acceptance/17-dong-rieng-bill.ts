// Phần 19: đóng riêng từng bill khi bàn còn khách (DIN-1 phần 2, quy tắc 13–19). Số tính tay.
import { call, check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Về Trước')
const { as, ids, tables, tenant, owner, hire } = shop
const boss = as(owner)
const manager = as(await hire('MANAGER', 'quan-ly'))
const cashier = as(await hire('CASHIER', 'thu-ngan'))
const waiter = as(await hire('WAITER', 'phuc-vu'))
const cook = as(await hire('KITCHEN', 'bep'))

type Line = { id: string; name: string; quantity: number; status: string }
const seat = (table: string | undefined) =>
  must(waiter('PUT', `/sessions/${id()}`, { tableId: table }))
const send = (order: string, lines: unknown[]) =>
  waiter('PUT', `/orders/${order}/rounds/${id()}`, { lines })
const view = (order: string) => must(cashier('GET', `/orders/${order}`))
const session = (key: string) => must(waiter('GET', `/sessions/${key}`))
const move = (from: string, lineId: string, quantity: number, to: string | null, key = id()) =>
  waiter('PUT', `/orders/${from}/moves/${key}`, { toOrderId: to, lines: [{ lineId, quantity }] })
const split = async (from: string, name: string, quantity: number) => {
  const found = (await view(from)).lines.find((l: Line) => l.name === name && l.status !== 'VOIDED')
  const bill = id()
  await must(move(from, found.id, quantity, null, bill))
  return bill
}
const floor = async (index: number) =>
  (await must(waiter('GET', '/floor'))).find((t: { id: string }) => t.id === tables[index])
const pay = (order: string, amount: number) =>
  cashier('PUT', `/orders/${order}/payments/${id()}`, { amount, tendered: amount })
const close = (at: string, bill: string, who = waiter) =>
  who('PUT', `/sessions/${at}/bills/${bill}/closed`)
const serveAll = async (order: string) => {
  for (const l of (await view(order)).lines as Line[]) {
    if (l.status !== 'VOIDED')
      await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
  }
}

// Bắt ghi đã mang ra (TEN-12, mức chặt); còn tự đóng bàn thì tắt để đóng tay từng bill.
await must(
  call(owner, tenant, 'PUT', '/settings', {
    storeId: null,
    changes: [
      { name: 'SERVE_FIRST', value: 1 },
      { name: 'CLOSE_WHEN_PAID', value: 0 },
    ],
  }),
)

const drawer = (await must(cashier('GET', '/drawers')))[0].id
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: drawer, openingCash: 0 }))

// Bàn 1: 4 phở + 3 bia = 240.000 + 90.000 = 330.000. Tách 1 phở, rồi 3 bia.
const one = await seat(tables[0])
const main = one.orderId
await must(send(main, [line(ids.pho, 4), line(ids.beer, 3)]))
const bill2 = await split(main, 'Phở bò', 1)
const bill3 = await split(main, 'Bia', 3)
check(
  'Ba bill: 180.000, 60.000, 90.000',
  [180_000, 60_000, 90_000],
  [(await view(main)).total, (await view(bill2)).total, (await view(bill3)).total],
)
check('Đóng bill 2 khi món chưa ra', '409 NOT_ALL_SERVED', outcome(await close(one.id, bill2)))
await serveAll(bill2)
check('Món ra rồi, chưa trả tiền', '409 NOT_FULLY_PAID', outcome(await close(one.id, bill2)))
await must(pay(bill2, 60_000))
check('Bếp đóng bill', '403', outcome(await close(one.id, bill2, cook)))
await must(close(one.id, bill2))
await must(close(one.id, bill2))
check(
  'Thu đủ thì đóng được (bấm hai lần): bàn vẫn mở, còn 270.000',
  ['COMPLETED', null, 270_000, 2],
  [
    (await view(bill2)).status,
    (await session(one.id)).closedAt,
    (await floor(0)).due,
    (await floor(0)).bills,
  ],
)
check(
  'Gọi thêm vào bill đã đóng',
  '409 ORDER_CLOSED',
  outcome(await send(bill2, [line(ids.beer, 1)])),
)

// Bill chính về trước. Trước đó giảm 60.000: đã gần hết hạn mức 20% của 330.000 là 66.000.
await must(
  manager('PUT', `/orders/${main}/discounts/${id()}`, { amount: 60_000, reason: 'PROMOTION' }),
)
await serveAll(main)
await must(pay(main, 120_000))
await must(close(one.id, main))
const later = await session(one.id)
check(
  'Đóng bill chính trước: bàn chuyển sang bill 3',
  [true, ['Bàn 1', 'Bàn 1, bill 2']],
  [later.orderId === bill3, later.closedBills.map((b: { label: string }) => b.label)],
)
const ask = id()
const more = await must(
  manager('PUT', `/orders/${bill3}/discounts/${ask}`, { amount: 9_000, reason: 'PROMOTION' }),
)
check('Bill 3 giảm thêm 9.000: cộng bill đã đóng là 69.000, vượt', 'PENDING', more.status)
await must(boss('PUT', `/discounts/${ask}/decision`, { approve: false }))
await must(send(later.orderId, [line(ids.pho, 1)]))
await must(waiter('PUT', `/sessions/${one.id}/table`, { tableId: tables[2] }))
check(
  'Gọi thêm 1 phở rồi sang Bàn 3: bill mở đi theo, bill đã đóng giữ tên cũ',
  ['Bàn 3, bill 3', 150_000, 'Bàn 1'],
  [(await view(bill3)).label, (await view(bill3)).total, (await view(main)).label],
)

// Bàn 2 vào nhóm, để riêng bill. Bill 3 trả xong; Bàn 2 ở lại.
const two = await seat(tables[1])
await must(send(two.orderId, [line(ids.beer, 2)]))
await must(
  waiter('PUT', `/sessions/${one.id}/tables/${tables[1]}`, { sessionId: two.id, oneBill: false }),
)
await serveAll(bill3)
await must(pay(bill3, 150_000))
await must(close(one.id, bill3))
check(
  'Khách Bàn 3 trả hết, Bàn 2 còn',
  [null, 60_000],
  [(await session(one.id)).closedAt, (await floor(2)).due],
)
await must(waiter('PUT', `/sessions/${two.id}/separated`, { orderId: two.orderId }))
check(
  'Tách Bàn 2 ra: Bàn 3 trống luôn, Bàn 2 giữ bill',
  [null, 60_000],
  [(await floor(2)).sessionId, (await floor(1)).due],
)
const last = await split(two.orderId, 'Bia', 1)
await serveAll(two.orderId)
await serveAll(last)
await must(pay(two.orderId, 30_000))
await must(pay(last, 30_000))
const both = await Promise.all([close(two.id, two.orderId), close(two.id, last, cashier)])
check(
  'Hai người cùng đóng hai bill cuối: bàn đóng theo',
  ['200', '200', null],
  [...both.map(outcome), (await floor(1)).sessionId],
)

const { businessDate } = await view(main)
const day = await must(manager('GET', `/days/${businessDate}`))
check(
  'Trong ngày: 120 + 60 + 150 + 30 + 30 = 390.000, giảm 60.000, 5 đơn',
  [390_000, 60_000, 5, 0],
  [day.sales.sales, day.sales.discounted, day.sales.completedOrders, day.sales.openOrders],
)
const other = await readyToSell('Quán Bên Kia Đường')
check(
  'Quán khác đóng bill của quán này',
  '404 NOT_FOUND',
  outcome(await other.as(other.owner)('PUT', `/sessions/${two.id}/bills/${last}/closed`)),
)
finish()

// Phần 13: số đơn, bán mang đi, danh sách đơn (ORD-1).
import { check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Quán Mang Đi')
const { as, ids, tables, hire, owner } = shop
const [managerP, cashierP, waiterP, kitchenP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('WAITER', 'phuc-vu'),
  hire('KITCHEN', 'bep'),
])
const [boss, manager, cashier, waiter, kitchen] = [
  as(owner),
  as(managerP),
  as(cashierP),
  as(waiterP),
  as(kitchenP),
]
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))
type Entry = { id: string; number: number; label: string; due: number; ready: number }
const sell = (who: typeof boss, order: string, lines: unknown[], guest?: string) =>
  who('PUT', `/takeaways/${order}`, { lines, ...(guest && { guest }) })
const give = (who: typeof boss, order: string) => who('PUT', `/takeaways/${order}/handed-over`)
const pay = (order: string, amount: number) =>
  must(cashier('PUT', `/orders/${order}/payments/${id()}`, { amount, tendered: amount }))
const view = (order: string) => must(waiter('GET', `/orders/${order}`))
const open = async (): Promise<Entry[]> => must(waiter('GET', '/orders/open'))

const lan = id()
const wanted = [line(ids.pho, 2), line(ids.beer, 1)] // 2 × 60.000 + 30.000
const made = await sell(waiter, lan, wanted, 'Lan')
check(
  'Phục vụ bán mang đi 2 phở + 1 bia cho Lan',
  ['200', 'Mang đi 1 – Lan', 150_000],
  [outcome(made), made.body.label, made.body.total],
)
await sell(waiter, lan, wanted, 'Lan')
check(
  'Mạng chập chờn, gửi lại: vẫn một đơn, vẫn 150.000',
  [1, 150_000],
  [(await open()).length, (await view(lan)).total],
)
check(
  'Dùng lại mã đơn với tên khách khác',
  '409 ORDER_REUSED',
  outcome(await sell(waiter, lan, wanted, 'Hoa')),
)

const table = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
await must(waiter('PUT', `/orders/${table.orderId}/rounds/${id()}`, { lines: [line(ids.pho, 1)] }))
const two = [id(), id()] as const
await Promise.all([
  sell(waiter, two[0], [line(ids.beer, 1)]),
  sell(cashier, two[1], [line(ids.beer, 1)]),
])
check(
  'Bàn 1 lấy số 2, hai người bán cùng lúc lấy số 3 và 4',
  [1, 2, 3, 4],
  (await open()).map((o) => o.number).sort(),
)
await must(boss('PUT', `/menu/items/${ids.beer}/sold-out`, { soldOut: true }))
check('Bán món đã hết', 409, (await sell(waiter, id(), [line(ids.beer, 1)])).status)
await must(boss('PUT', `/menu/items/${ids.beer}/sold-out`, { soldOut: false }))
const next = id()
await must(sell(waiter, next, [line(ids.beer, 1)]))
check('Đơn bị từ chối không làm mất số', 5, (await view(next)).number)

check('Giao khi chưa thu tiền', '409 NOT_FULLY_PAID', outcome(await give(waiter, lan)))
const firstLine = (await view(lan)).lines[0].id
check(
  'Lách bằng cách giao từng món',
  '409 NOT_FULLY_PAID',
  outcome(await waiter('PUT', `/order-lines/${firstLine}/status`, { status: 'SERVED' })),
)
await pay(lan, 100_000)
check('Mới thu 100.000 / 150.000', '409 NOT_FULLY_PAID', outcome(await give(waiter, lan)))
await pay(lan, 50_000)
for (const status of ['PREPARING', 'READY'])
  await must(kitchen('PUT', `/order-lines/${firstLine}/status`, { status }))
check(
  'Bếp xong 2 phở: đơn hiện 2 phần chờ giao',
  2,
  (await open()).find((o) => o.id === lan)?.ready,
)
const both = await Promise.all([give(waiter, lan), give(cashier, lan)])
check(
  'Hai người cùng bấm giao',
  [200, 200, 'COMPLETED'],
  [...both.map((r) => r.status), (await view(lan)).status],
)
check('Bếp giao hàng', '403', outcome(await give(kitchen, next)))
check('Giao đơn tại bàn bằng đường này', '409 AT_TABLE', outcome(await give(waiter, table.orderId)))

const cut = id()
await must(
  waiter('PUT', `/order-lines/${(await view(next)).lines[0].id}/cancel-requests/${cut}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(manager('PUT', `/cancel-requests/${cut}/decision`, { approve: true }))
check(
  'Khách bỏ đơn, quản lý duyệt hủy: thành đơn hủy, giữ số 5',
  ['CANCELLED', 5],
  [(await must(give(waiter, next))).status, (await view(next)).number],
)

const today = (await view(lan)).businessDate
check('Phục vụ xem đơn theo ngày', 403, (await waiter('GET', `/orders?date=${today}`)).status)
check(
  'Trong ngày: 1 đơn xong, bán 150.000',
  [1, 150_000],
  await (async () => {
    const { sales } = await must(manager('GET', `/days/${today}`))
    return [sales.completedOrders, sales.sales]
  })(),
)
check(
  'Database: dãy số không lỗ, không trùng',
  '5|5|1',
  sql(
    `select count(*) || '|' || max(number) || '|' || min(number) from sales_order where store_id = '${shop.at.split('/').at(-1)}'`,
  ),
)
finish()

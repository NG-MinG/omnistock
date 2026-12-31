// Phần 13: số đơn, bán mang đi, danh sách đơn (ORD-1).
import { check, finish, id, line, must, newOrder, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Cửa hàng Mang Đi')
const { as, ids, hire, owner } = shop
const [managerP, cashierP, sellerP, keeperP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('SELLER', 'ban-hang'),
  hire('WAREHOUSE', 'thu-kho'),
])
const [boss, manager, cashier, seller, keeper] = [
  as(owner),
  as(managerP),
  as(cashierP),
  as(sellerP),
  as(keeperP),
]
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))
type Entry = { id: string; number: number; label: string; due: number }
const sell = (who: typeof boss, order: string, lines: unknown[], guest?: string) =>
  who('PUT', `/takeaways/${order}`, { lines, ...(guest && { guest }) })
const give = (who: typeof boss, order: string) => who('PUT', `/takeaways/${order}/handed-over`)
const pay = (order: string, amount: number) =>
  must(cashier('PUT', `/orders/${order}/payments/${id()}`, { amount, tendered: amount }))
const view = (order: string) => must(seller('GET', `/orders/${order}`))
const open = async (): Promise<Entry[]> => must(seller('GET', '/orders/open'))

const lan = id()
const wanted = [line(ids.soap, 2), line(ids.oil, 1)] // 2 × 60.000 + 30.000
const made = await sell(seller, lan, wanted, 'Lan')
check(
  'Nhân viên bán hàng bán mang đi 2 chai nước rửa chén + 1 chai dầu cho Lan',
  ['200', 'Mang đi 1 – Lan', 150_000],
  [outcome(made), made.body.label, made.body.total],
)
await sell(seller, lan, wanted, 'Lan')
check(
  'Mạng chập chờn, gửi lại: vẫn một đơn, vẫn 150.000',
  [1, 150_000],
  [(await open()).length, (await view(lan)).total],
)
check(
  'Dùng lại mã đơn với tên khách khác',
  '409 ORDER_REUSED',
  outcome(await sell(seller, lan, wanted, 'Hoa')),
)

const second = await newOrder(seller, [line(ids.soap, 1)])
const two = [id(), id()] as const
await Promise.all([
  sell(seller, two[0], [line(ids.oil, 1)]),
  sell(cashier, two[1], [line(ids.oil, 1)]),
])
check(
  'Đơn sau lấy số 2, hai người bán cùng lúc lấy số 3 và 4',
  [1, 2, 3, 4],
  (await open()).map((o) => o.number).sort(),
)
await must(boss('PUT', `/menu/items/${ids.oil}/sold-out`, { soldOut: true }))
check('Bán hàng đã hết', 409, (await sell(seller, id(), [line(ids.oil, 1)])).status)
await must(boss('PUT', `/menu/items/${ids.oil}/sold-out`, { soldOut: false }))
const next = id()
await must(sell(seller, next, [line(ids.oil, 1)]))
check('Đơn bị từ chối không làm mất số', 5, (await view(next)).number)

check('Giao khi chưa thu tiền', '409 NOT_FULLY_PAID', outcome(await give(seller, lan)))
await pay(lan, 100_000)
check('Mới thu 100.000 / 150.000', '409 NOT_FULLY_PAID', outcome(await give(seller, lan)))
await pay(lan, 50_000)
check('Đơn đã thu đủ', 0, (await open()).find((o) => o.id === lan)?.due)
const both = await Promise.all([give(seller, lan), give(cashier, lan)])
check(
  'Hai người cùng bấm giao',
  [200, 200, 'COMPLETED'],
  [...both.map((r) => r.status), (await view(lan)).status],
)
check('Thủ kho giao đơn cho khách', '403', outcome(await give(keeper, next)))
check('Đơn kia chưa thu tiền', '409 NOT_FULLY_PAID', outcome(await give(seller, second.orderId)))

const cut = id()
await must(
  seller('PUT', `/order-lines/${(await view(next)).lines[0].id}/cancel-requests/${cut}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(manager('PUT', `/cancel-requests/${cut}/decision`, { approve: true }))
check(
  'Khách bỏ đơn, quản lý duyệt hủy: thành đơn hủy, giữ số 5',
  ['CANCELLED', 5],
  [(await must(give(seller, next))).status, (await view(next)).number],
)

const today = (await view(lan)).businessDate
check(
  'Nhân viên bán hàng xem đơn theo ngày',
  403,
  (await seller('GET', `/orders?date=${today}`)).status,
)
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

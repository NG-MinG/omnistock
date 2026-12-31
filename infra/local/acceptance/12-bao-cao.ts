// Phần 14: báo cáo bán hàng theo khoảng ngày (RPT-1).
import { check, closedBack, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Cửa hàng Báo Cáo')
const { as, ids, hire, owner } = shop
const [managerP, cashierP, sellerP, warehouseP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('SELLER', 'ban-hang'),
  hire('WAREHOUSE', 'thu-kho'),
])
const [manager, cashier, seller] = [as(managerP), as(cashierP), as(sellerP)]
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 }))

type Who = typeof manager
const day = (back: number) =>
  new Date(Date.now() + (7 - 4) * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10)
const range = (from: number, to: number) => `?from=${day(from)}&to=${day(to)}`
const report = (from: number, to: number) => must(manager('GET', `/sales-report${range(from, to)}`))
const order = async (who: Who, lines: unknown[]) => {
  const key = id()
  await must(who('PUT', `/takeaways/${key}`, { lines }))
  return key
}
const finishOrder = async (key: string) => {
  const { due } = await must(seller('GET', `/orders/${key}`))
  const payment = id()
  if (due > 0)
    await must(cashier('PUT', `/orders/${key}/payments/${payment}`, { amount: due, tendered: due }))
  await must(seller('PUT', `/takeaways/${key}/handed-over`))
  return payment
}

// Hôm nay: nhân viên bán hàng bán 2 chai nước rửa chén (120.000); thu ngân bán 3 chai dầu (90.000) giảm 10%.
const pho = await order(seller, [line(ids.soap, 2)])
const phoPayment = await finishOrder(pho)
const beer = await order(cashier, [line(ids.oil, 3)])
await must(
  manager('PUT', `/orders/${beer}/discounts/${id()}`, { percent: 10, reason: 'REGULAR_CUSTOMER' }),
)
await finishOrder(beer)
// Đơn đang mở và đơn bị hủy hết món thì không tính.
await order(seller, [line(ids.soap, 5)])
const dropped = await order(seller, [line(ids.oil, 1)])
const droppedLine = (await must(seller('GET', `/orders/${dropped}`))).lines[0].id
const cancel = id()
await must(
  seller('PUT', `/order-lines/${droppedLine}/cancel-requests/${cancel}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(manager('PUT', `/cancel-requests/${cancel}/decision`, { approve: true }))
await must(seller('PUT', `/takeaways/${dropped}/handed-over`))

const today = await report(0, 0)
check(
  'Hôm nay: 2 đơn, bán 120.000 + 81.000, giảm 9.000, hủy 30.000',
  [2, 201_000, 9_000, 30_000],
  [today.totals.orders, today.totals.sales, today.totals.discounted, today.totals.cancelledAmount],
)
const daily = await must(manager('GET', `/days/${day(0)}`))
check(
  'Khớp từng số với màn Trong ngày',
  [
    daily.sales.completedOrders,
    daily.sales.sales,
    daily.sales.discounted,
    daily.sales.refunded,
    daily.sales.cancelledAmount,
  ],
  [
    today.totals.orders,
    today.totals.sales,
    today.totals.discounted,
    today.totals.refunded,
    today.totals.cancelledAmount,
  ],
)

// Hôm qua, nhưng đóng lúc 01:30 sáng nay: túi vải 35.000, tặng 1 chai dầu.
const late = await order(seller, [line(ids.bag, 1), line(ids.oil, 1)])
const lines: { id: string; name: string }[] = (await must(seller('GET', `/orders/${late}`))).lines
const gift = lines.find((l) => l.name === 'Dầu ăn')?.id
await must(
  as(owner)('PUT', `/order-lines/${gift}/gifts/${id()}`, { quantity: 1, reason: 'APOLOGY' }),
)
await finishOrder(late)
closedBack(late, 1, `timestamptz '${day(0)} 01:30+07'`)
// Hai ngày trước: 1 chai nước rửa chén. Tuần trước: 10 chai dầu xong trước giờ này, 1 chai nước rửa chén xong sau giờ này.
const older = await order(seller, [line(ids.soap, 1)])
await finishOrder(older)
closedBack(older, 2)
const before = await order(seller, [line(ids.oil, 10)])
await finishOrder(before)
closedBack(before, 7, `now() - interval '7 days 5 minutes'`)
const after = await order(cashier, [line(ids.soap, 1)])
await finishOrder(after)
closedBack(after, 7, `now() - interval '7 days' + interval '5 minutes'`)

const week = await report(6, 0)
check(
  '7 ngày: 4 đơn, 201.000 + 35.000 + 60.000; giảm 9.000 + tặng 30.000',
  [4, 296_000, 39_000],
  [week.totals.orders, week.totals.sales, week.totals.discounted],
)
check(
  'Theo ngày',
  [60_000, 35_000, 201_000],
  week.days.map((d: { sales: number }) => d.sales),
)
type Hour = { hour: number; sales: number }
check(
  'Đơn 01:30 sáng nằm ở giờ 1h của ngày hôm trước',
  35_000,
  week.hours.find((h: Hour) => h.hour === 1)?.sales,
)
type Staff = { name: string; orders: number; sales: number }
check(
  'Nhân viên bán hàng mở 3 đơn 215.000, thu ngân 1 đơn 81.000',
  [
    [3, 215_000],
    [1, 81_000],
  ],
  week.staff.map((s: Staff) => [s.orders, s.sales]),
)
type Item = { name: string; quantity: number; amount: number; gifts: number; giftAmount: number }
check(
  'Theo món: chai nước rửa chén 3 phần, chai dầu 3 phần và tặng 1, túi vải 1',
  [
    ['Nước rửa chén', 3, 180_000, 0],
    ['Dầu ăn', 3, 90_000, 1],
    ['Túi vải', 1, 35_000, 0],
  ],
  week.items.map((i: Item) => [i.name, i.quantity, i.amount, i.gifts]),
)
const sum = (rows: Record<string, number>[], key: string) =>
  rows.reduce((total, row) => total + (row[key] ?? 0), 0)
check(
  'Cộng theo ngày, giờ, loại đơn, người đều ra số bán được',
  [296_000, 296_000, 296_000, 296_000],
  [week.days, week.hours, week.kinds, week.staff].map((rows) => sum(rows, 'sales')),
)
check(
  'Tiền món + món tặng = bán được + giảm giá',
  296_000 + 39_000,
  sum(week.items, 'amount') + sum(week.items, 'giftAmount'),
)
check(
  'Kỳ trước chỉ tính tới cùng giờ: có 10 chai dầu, chưa có đơn chai nước rửa chén đóng sau đó',
  [true, 1, 300_000],
  [week.previous.partial, week.previous.orders, week.previous.sales],
)

const refund = id()
await must(
  cashier('PUT', `/payments/${phoPayment}/refunds/${refund}`, {
    amount: 20_000,
    reason: 'Phở nguội',
  }),
)
await must(manager('PUT', `/refunds/${refund}/decision`, { approve: true }))
const refunded = await report(0, 0)
check(
  'Hoàn 20.000: ghi riêng, số bán không đổi',
  [20_000, 201_000],
  [refunded.totals.refunded, refunded.totals.sales],
)

const shifts = `/shifts${range(6, 0)}`
check('Ca đang mở chưa hiện con số nào', [], await must(manager('GET', shifts)))
// Phải có: 120 + 81 + 45 + 60 + 300 + 60 − 20 = 636 nghìn.
await must(cashier('PUT', `/shifts/${shift}/count`, { countedCash: 630_000 }))
const [closed] = await must(manager('GET', shifts))
check(
  'Đóng ca đếm 630.000: phải có 636.000, thiếu 6.000',
  [636_000, -6_000],
  [closed.result.expected, closed.result.difference],
)

const denied = []
for (const who of [cashierP, sellerP, warehouseP])
  for (const path of [`/sales-report${range(6, 0)}`, shifts])
    denied.push((await as(who)('GET', path)).status)
check('Thu ngân, nhân viên bán hàng, thủ kho mở báo cáo', Array(6).fill(403), denied)
const other = await readyToSell('Cửa hàng Hàng Xóm')
check(
  'Chủ cửa hàng khác mở báo cáo của cửa hàng này',
  404,
  (await other.as(other.owner)('GET', `/../${shop.store}/sales-report${range(6, 0)}`)).status,
)
check('Chủ cửa hàng xem được', 200, (await as(owner)('GET', `/sales-report${range(6, 0)}`)).status)
check(
  'Xem 94 ngày một lần',
  '409 BAD_PERIOD',
  outcome(await manager('GET', `/sales-report${range(93, 0)}`)),
)
finish()

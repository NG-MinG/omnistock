// Phần 17: đổi, trả hàng (ORD-6). Mọi số tiền mong đợi ở đây tính tay.
import { call, check, finish, id, line, must, openShop, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Đổi Trả')
const { as, ids, hire, owner, tenant } = shop
const [managerP, cashierP, waiterP, keeperP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('WAITER', 'phuc-vu'),
  hire('WAREHOUSE', 'thu-kho'),
])
const [boss, manager, cashier, waiter, keeper] = [
  as(owner),
  as(managerP),
  as(cashierP),
  as(waiterP),
  as(keeperP),
]
type Who = typeof boss
const [shirtM, shirtL, can, box] = [id(), id(), id(), id()]
const goods = (key: string, name: string, price: number, more: object) =>
  must(
    call(owner, tenant, 'PUT', `/menu/items/${key}`, {
      ...shop.item(name, price),
      goods: { barcodes: [], ...more },
    }),
  )
await goods(shirtM, 'Áo M', 150_000, { unit: 'cái' })
await goods(shirtL, 'Áo L', 160_000, { unit: 'cái' })
await goods(can, 'Bia lon', 15_000, { unit: 'lon' })
await goods(box, 'Bia thùng', 330_000, { unit: 'thùng', pack: { itemId: can, size: 24 } })
/** Tồn của lon, áo M, áo L. */
const stock = async () => {
  const levels: { name: string; onHand: number }[] = await must(boss('GET', '/stock'))
  return ['Bia lon', 'Áo M', 'Áo L'].map((n) => levels.find((l) => l.name === n)?.onHand)
}
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 500_000 }))

const view = (order: string) => must(cashier('GET', `/orders/${order}`))
const pay = (order: string, amount: number, key = id()) =>
  cashier('PUT', `/orders/${order}/payments/${key}`, { amount, tendered: amount })
const give = (order: string) => cashier('PUT', `/counter-sales/${order}/handed-over`)
/** Bán ở quầy, giảm nếu có, thu đủ, giao luôn. */
async function sell(lines: unknown[], total: number, off = 0) {
  const [order, payment] = [id(), id()]
  await must(cashier('PUT', `/counter-sales/${order}`, { lines }))
  if (off) {
    const body = { amount: off, reason: 'REGULAR_CUSTOMER' }
    await must(boss('PUT', `/orders/${order}/discounts/${id()}`, body))
  }
  await must(pay(order, total, payment))
  await must(give(order))
  const { lines: sold } = await view(order)
  const lineOf = (name: string): string => sold.find((l: { name: string }) => l.name === name).id
  return { order, payment, lineOf }
}
type Part = [lineId: string, quantity: number, condition: string]
const giveBack = (
  who: Who,
  order: string,
  parts: Part[],
  amount: number,
  exchange: { itemId: string; quantity: number }[] = [],
  key = id(),
) =>
  who('PUT', `/orders/${order}/returns/${key}`, {
    lines: parts.map(([lineId, quantity, condition]) => ({ lineId, quantity, condition })),
    reason: 'NOT_SUITABLE',
    amount,
    exchange,
  })
const decide = (who: Who, key: string, approve = true) =>
  who('PUT', `/returns/${key}/decision`, { approve })
const desk = (order: string, who: Who = cashier) => who('GET', `/orders/${order}/returns`)

// Đơn A: áo M 150.000 + 3 lon 45.000, giảm 7.000.
// Phần giảm: áo 5.384, bia 1.615, dư 1 đồng dồn vào áo. Khách trả áo 144.615, bia 43.385.
const a = await sell([line(shirtM, 1), line(can, 3)], 188_000, 7_000)
const [shirt, beer] = [a.lineOf('Áo M'), a.lineOf('Bia lon')]
check(
  'Giảm 7.000 chia về từng món, cộng lại đủ 188.000',
  [144_615, 43_385],
  await must(desk(a.order)).then((d) =>
    [shirt, beer].map((l) => d.lines.find((x: { lineId: string }) => x.lineId === l).paid),
  ),
)
check('Sau khi bán: kho âm 3 lon, 1 áo M', [-3, -1, 0], await stock())

const open = id()
await must(cashier('PUT', `/takeaways/${open}`, { lines: [line(ids.pho, 1)] }))
const openLine = (await view(open)).lines[0].id
check(
  'Trả đơn chưa đóng',
  '409 NOT_RETURNABLE',
  outcome(await giveBack(cashier, open, [[openLine, 1, 'NOT_RETURNED']], 60_000)),
)
check(
  'Phục vụ, thủ kho lập phiếu',
  ['403', '403'],
  [
    outcome(await giveBack(waiter, a.order, [[beer, 1, 'RESELLABLE']], 14_461)),
    outcome(await giveBack(keeper, a.order, [[beer, 1, 'RESELLABLE']], 14_461)),
  ],
)
check(
  'Máy bán gửi số hoàn sai 1 đồng',
  '409 RETURN_CHANGED',
  outcome(await giveBack(cashier, a.order, [[beer, 1, 'RESELLABLE']], 14_462)),
)

const one = id()
await must(giveBack(cashier, a.order, [[beer, 1, 'RESELLABLE']], 14_461, [], one))
await must(giveBack(cashier, a.order, [[beer, 1, 'RESELLABLE']], 14_461, [], one))
check(
  'Trả 1/3 lon (gửi đúp): một phiếu, kho chưa đổi, đơn chưa hoàn',
  [1, [-3, -1, 0], 0],
  [(await must(desk(a.order))).returns.length, await stock(), (await view(a.order)).refunded],
)
check(
  'Cùng mã phiếu, khác nội dung',
  '409 RETURN_REUSED',
  outcome(await giveBack(cashier, a.order, [[beer, 1, 'DAMAGED']], 14_461, [], one)),
)
check('Thu ngân tự duyệt', '403', outcome(await decide(cashier, one)))
await must(decide(manager, one))
await must(decide(manager, one))
check(
  'Quản lý duyệt (gửi đúp): hoàn 14.461 một lần, 1 lon về kho',
  [14_461, [-2, -1, 0]],
  [(await view(a.order)).refunded, await stock()],
)
const two = id()
const damaged: Part[] = [[beer, 1, 'DAMAGED']]
check(
  'Quản lý chưa mở ca lập phiếu: không có tiền để hoàn',
  '409 NO_OPEN_SHIFT',
  outcome(await giveBack(manager, a.order, damaged, 14_462)),
)
await must(giveBack(cashier, a.order, damaged, 14_462, [], two))
await must(decide(manager, two))
check('Lon thứ hai bị hỏng: hoàn 14.462, tồn không tăng', [-2, -1, 0], await stock())
const last = await Promise.all(
  [id(), id()].map(async (key) => ({
    key,
    reply: await giveBack(cashier, a.order, [[beer, 1, 'NOT_RETURNED']], 14_462, [], key),
  })),
)
check(
  'Hai máy cùng trả lon cuối: một phiếu được',
  ['204', '409'],
  last.map((r) => `${r.reply.status}`).sort(),
)
await must(decide(manager, last.find((r) => r.reply.status === 204)?.key ?? ''))
check(
  'Trả hết 3 lon: tổng hoàn đúng 43.385, không nhận lại thì kho không đổi',
  [43_385, [-2, -1, 0]],
  [(await view(a.order)).refunded, await stock()],
)
check(
  'Trả lon thứ tư',
  '409 RETURN_TOO_MANY',
  outcome(await giveBack(cashier, a.order, [[beer, 1, 'RESELLABLE']], 0)),
)

// Đổi áo M lấy áo L: khách bù 160.000 − 144.615 = 15.385.
const swap = id()
const toL = [{ itemId: shirtL, quantity: 1 }]
await must(giveBack(cashier, a.order, [[shirt, 1, 'RESELLABLE']], 144_615, toL, swap))
await must(giveBack(cashier, a.order, [[shirt, 1, 'RESELLABLE']], 144_615, toL, swap))
check(
  'Đổi M lấy L, chờ duyệt: chưa thu, chưa giao được đơn mới',
  [true, '409 RETURN_PENDING', '409 RETURN_PENDING'],
  [(await view(swap)).awaitingReturn, outcome(await pay(swap, 15_385)), outcome(await give(swap))],
)
await must(decide(manager, swap))
check('Duyệt: khách bù đúng 15.385', 15_385, (await view(swap)).due)
check('Chưa bù đủ thì chưa giao', '409 NOT_FULLY_PAID', outcome(await give(swap)))
await must(pay(swap, 15_385))
await must(give(swap))
check(
  'Bù đủ, giao: đơn mới xong, áo M về kho, áo L ra kho',
  ['COMPLETED', [-2, 0, -1]],
  [(await view(swap)).status, await stock()],
)

// Đơn B: đổi áo L 160.000 lấy 2 lon 30.000, trả khách 130.000.
const b = await sell([line(shirtL, 1)], 160_000)
const down = id()
const cans = [{ itemId: can, quantity: 2 }]
const b1: Part[] = [[b.lineOf('Áo L'), 1, 'RESELLABLE']]
await must(giveBack(cashier, b.order, b1, 160_000, cans, down))
await must(decide(manager, down))
check(
  'Đổi lấy hàng rẻ hơn: trả khách 130.000, đơn mới không còn nợ',
  [130_000, 0],
  [(await must(desk(b.order))).returns[0].toCustomer, (await view(down)).due],
)
await must(give(down))
check('Kho sau khi đổi', [-4, 0, -1], await stock())
const single = await sell([line(can, 1)], 15_000)
const single1: Part[] = [[single.lineOf('Bia lon'), 1, 'RESELLABLE']]
const pho = [{ itemId: ids.pho, quantity: 1 }]
check(
  'Đổi sang món phải nấu',
  '409 NEEDS_KITCHEN',
  outcome(await giveBack(cashier, single.order, single1, 15_000, pho)),
)

// Đơn C: xin đổi thùng, bị từ chối, rồi trả hẳn.
const c = await sell([line(box, 1)], 330_000)
const c1: Part[] = [[c.lineOf('Bia thùng'), 1, 'RESELLABLE']]
const refused = id()
await must(giveBack(cashier, c.order, c1, 330_000, toL, refused))
await must(decide(manager, refused, false))
check(
  'Từ chối: đơn đổi tự hủy, kho và tiền như cũ',
  ['CANCELLED', [-29, 0, -1], 0],
  [(await view(refused)).status, await stock(), (await view(c.order)).refunded],
)
const back = id()
await must(giveBack(cashier, c.order, c1, 330_000, [], back))
await must(decide(manager, back))
check('Bị từ chối vẫn lập lại được; trả thùng thì về 24 lon', [-5, 0, -1], await stock())

// Đơn D: hoàn tay không có hàng, luật R4.
const d = await sell([line(box, 1)], 330_000)
const handBack = async (amount: number) => {
  const key = id()
  const body = { amount, reason: 'Khách phàn nàn' }
  await must(cashier('PUT', `/payments/${d.payment}/refunds/${key}`, body))
  await must(manager('PUT', `/refunds/${key}/decision`, { approve: true }))
}
const noGoods = async () =>
  (await must(boss('GET', '/risk-alerts')))
    .filter((x: { rule: string }) => x.rule === 'REFUND_WITHOUT_GOODS')
    .map((x: { amount: number }) => x.amount)
await handBack(99_999)
check('Hoàn 99.999 không có hàng: chưa báo', [], await noGoods())
await handBack(1)
check('Cộng dồn đủ 100.000: chủ quán nhận cảnh báo', [100_000], await noGoods())
const rest = id()
const d1: Part[] = [[d.lineOf('Bia thùng'), 1, 'RESELLABLE']]
check(
  'Trả thùng sau khi đã hoàn 100.000: đòi hoàn đủ 330.000',
  '409 RETURN_CHANGED',
  outcome(await giveBack(cashier, d.order, d1, 330_000)),
)
await must(giveBack(cashier, d.order, d1, 230_000, [], rest))
await must(decide(manager, rest))
check(
  'Chỉ hoàn phần còn giữ 230.000',
  [330_000, 0],
  [(await view(d.order)).refunded, (await must(desk(d.order))).available],
)
check('Trả hàng có hàng về thì không báo thêm', [100_000], await noGoods())

// Sổ sách.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format()
const report = await must(boss('GET', `/sales-report?from=${today}&to=${today}`))
// Hoàn: 43.385 + 144.615 + 160.000 + 330.000 + 100.000 + 230.000.
// Bán: 188.000 + 160.000 + 160.000 + 30.000 + 15.000 + 330.000 + 330.000.
check(
  'Báo cáo hôm nay: bán 1.213.000, hoàn 1.008.000',
  [1_213_000, 1_008_000],
  [report.totals.sales, report.totals.refunded],
)
// Tiền có thật trong két: 500.000 + 188.000 − 43.385 + 15.385 + 160.000 − 130.000 + 15.000
// + 330.000 − 330.000 + 330.000 − 100.000 − 230.000.
const closed = await must(cashier('PUT', `/shifts/${shift}/count`, { countedCash: 705_000 }))
check(
  'Đóng ca đếm được 705.000: khớp',
  [705_000, 0],
  [closed.result.expected, closed.result.difference],
)
const other = await openShop('Quán Đổi Trả Khác')
check(
  'Quán khác xem đơn, duyệt phiếu',
  ['404', '404'],
  await Promise.all([
    call(other.owner, other.tenant, 'GET', `${other.at}/orders/${a.order}/returns`),
    call(other.owner, other.tenant, 'PUT', `${other.at}/returns/${one}/decision`, {
      approve: true,
    }),
  ]).then((all) => all.map((x) => `${x.status}`)),
)
finish()

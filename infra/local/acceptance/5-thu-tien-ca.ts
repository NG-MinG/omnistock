// Phần 5: ca, thu tiền mặt, thu chi khác, hoàn tiền, đếm mù, đóng ca (PAY-1, PAY-3, PAY-6).
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Quán Thu Tiền')
const { as, ids, tables, hire, owner, tenant } = shop
const [managerP, cashierP, cashier2P, waiterP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan-1'),
  hire('CASHIER', 'thu-ngan-2'),
  hire('WAITER', 'phuc-vu'),
])
const [boss, manager, cashier, cashier2, waiter] = [
  as(owner),
  as(managerP),
  as(cashierP),
  as(cashier2P),
  as(waiterP),
]
const drawer2 = id()
await must(boss('PUT', `/drawers/${drawer2}`, { name: 'Quầy 2', active: true }))

const seat = async (table: string, lines: unknown[]) => {
  const s = await must(waiter('PUT', `/sessions/${id()}`, { tableId: table }))
  await must(waiter('PUT', `/orders/${s.orderId}/rounds/${id()}`, { lines }))
  return { session: s.id as string, order: s.orderId as string }
}
const pay = (who: typeof boss, order: string, amount: number, tendered = amount, payment = id()) =>
  who('PUT', `/orders/${order}/payments/${payment}`, { amount, tendered })
const view = (order: string) => must(cashier('GET', `/orders/${order}`))

const a = await seat(tables[0], [line(ids.pho, 3), line(ids.beer, 2)]) // 240.000
check('Thu tiền khi chưa mở ca', 409, (await pay(cashier, a.order, 240_000)).status)
const shift = id()
const open = (who: typeof boss, drawer: string, amount: number, s = id()) =>
  who('PUT', `/shifts/${s}`, { drawerId: drawer, openingCash: amount })
check(
  'Thu ngân 1 mở ca, đầu ca 500.000',
  '200',
  outcome(await open(cashier, shop.drawer, 500_000, shift)),
)
check('Thu ngân 2 mở ca chung ngăn tiền đó', 409, (await open(cashier2, shop.drawer, 0)).status)
check('Phục vụ mở ca', '403', outcome(await open(waiter, drawer2, 0)))
check('Phục vụ thu tiền', '403', outcome(await pay(waiter, a.order, 240_000)))

const p1 = id()
const paid = await pay(cashier, a.order, 100_000, 200_000, p1)
check(
  'Khách trả trước 100.000, đưa tờ 200.000: thối',
  [200, 100_000],
  [paid.status, paid.body.change],
)
await pay(cashier, a.order, 100_000, 200_000, p1)
check('Gửi lại do mạng: đã thu', 100_000, (await view(a.order)).paid)
check(
  'Cùng mã lần thu, khác số tiền',
  409,
  (await pay(cashier, a.order, 50_000, 50_000, p1)).status,
)
check('Thu quá số còn thiếu (còn 140.000)', 409, (await pay(cashier, a.order, 150_000)).status)
const short = await pay(cashier, a.order, 140_000, 100_000)
check('Khách đưa thiếu', true, short.status >= 400 && short.status < 500)
await must(open(cashier2, drawer2, 0))
const race = await Promise.all([pay(cashier, a.order, 140_000), pay(cashier2, a.order, 140_000)])
check('Hai thu ngân cùng thu 140.000 một lúc', [200, 409], race.map((r) => r.status).sort())
check('Đơn A: đã thu / còn thiếu', [240_000, 0], await view(a.order).then((o) => [o.paid, o.due]))
const cashier1Got = race[0]?.status === 200

const b = await seat(tables[1], [line(ids.pho, 1), line(ids.tea, 1, [ids.large])]) // 105.000
const pb = id()
await must(pay(cashier, b.order, 105_000, 500_000, pb))
const phoLine = (await view(b.order)).lines.find((l: { name: string }) => l.name === 'Phở bò')
const cancel = id()
await must(
  waiter('PUT', `/order-lines/${phoLine.id}/cancel-requests/${cancel}`, {
    quantity: 1,
    reason: 'QUALITY',
  }),
)
const decideCancel = () => manager('PUT', `/cancel-requests/${cancel}/decision`, { approve: true })
check(
  'Phở của đơn B hỏng, đơn đã trả đủ: hủy món trước khi hoàn tiền',
  409,
  (await decideCancel()).status,
)
const refund = id()
const askRefund = (payment: string, amount: number, r = id()) =>
  cashier('PUT', `/payments/${payment}/refunds/${r}`, { amount, reason: 'Phở nguội' })
check('Xin hoàn 200.000 trên lần thu 105.000', 409, (await askRefund(pb, 200_000)).status)
check('Thu ngân xin hoàn 60.000', '204', outcome(await askRefund(pb, 60_000, refund)))
const decideRefund = (who: typeof boss, r: string, approve = true) =>
  who('PUT', `/refunds/${r}/decision`, { approve })
check('Thu ngân tự duyệt', '403', outcome(await decideRefund(cashier, refund)))
check('Quản lý duyệt', '204', outcome(await decideRefund(manager, refund)))
await must(decideCancel())
check(
  'Hủy phở được rồi. Đơn B: tổng / đã thu / đã hoàn / còn thiếu',
  [45_000, 105_000, 60_000, 0],
  await view(b.order).then((o) => [o.total, o.paid, o.refunded, o.due]),
)
const [r1, r2] = [id(), id()]
const asked = [await askRefund(pb, 40_000, r1), await askRefund(pb, 40_000, r2)]
await Promise.all([decideRefund(manager, r1), decideRefund(boss, r2)])
const refunded = (await view(b.order)).refunded
check(
  'Xin hoàn 40.000 hai lần khi chỉ còn hoàn được 45.000: lần hai bị từ chối ngay',
  ['204', '409 REFUND_TOO_LARGE'],
  asked.map(outcome),
)
check('Tổng đã hoàn của đơn B: 60.000 + 40.000', 100_000, refunded)

const move = (who: typeof boss, s: string, kind: string, amount: number, m = id()) =>
  who('PUT', `/shifts/${s}/movements/${m}`, { kind, amount, reason: 'Thử' })
const [payIn, payOut, drop, bad] = [id(), id(), id(), id()] as [string, string, string, string]
await must(move(cashier, shift, 'PAY_IN', 50_000, payIn))
await must(move(cashier, shift, 'PAY_OUT', 80_000, payOut))
await must(move(cashier, shift, 'SAFE_DROP', 300_000, drop))
await must(move(cashier, shift, 'PAY_OUT', 20_000, bad))
const decideMove = (who: typeof boss, m: string, approve = true) =>
  who('PUT', `/cash-movements/${m}/decision`, { approve })
check('Thu ngân tự duyệt phiếu chi', '403', outcome(await decideMove(cashier, payOut)))
for (const m of [payIn, payOut, drop]) await must(decideMove(manager, m))
check(
  'Quản lý duyệt 3 phiếu, từ chối phiếu chi 20.000',
  '204',
  outcome(await decideMove(manager, bad, false)),
)

const mine = await must(cashier('GET', '/shifts/mine'))
check(
  'Ca đang mở: máy không để lộ số phải có',
  [false, false],
  [!!mine.shift.result, JSON.stringify(mine).includes('expected')],
)
const today = mine.shift.businessDate
const day = await must(manager('GET', `/days/${today}`))
check(
  '"Trong ngày" của quản lý cũng không lộ tiền của ca đang mở',
  false,
  day.shifts.some((s: { result?: unknown }) => !!s.result),
)

const cashSales = 100_000 + (cashier1Got ? 140_000 : 0) + 105_000
const expected = 500_000 + cashSales + 50_000 - 80_000 - refunded - 300_000
const count = (who: typeof boss, s: string, countedCash: number) =>
  who('PUT', `/shifts/${s}/count`, { countedCash })
check(
  'Thu ngân 2 đóng ca của thu ngân 1',
  true,
  [403, 404].includes((await count(cashier2, shift, 0)).status),
)
const closed = await count(cashier, shift, expected - 30_000)
check(
  'Đếm két thiếu 30.000: phải có / đếm được / chênh',
  [expected, expected - 30_000, -30_000],
  [closed.body.result.expected, closed.body.result.counted, closed.body.result.difference],
)
check(
  'Bán / thu khác / chi khác / hoàn / nộp két',
  [cashSales, 50_000, 80_000, refunded, 300_000],
  [
    closed.body.result.sales,
    closed.body.result.payIns,
    closed.body.result.payOuts,
    closed.body.result.refunds,
    closed.body.result.safeDrops,
  ],
)
check(
  'Bấm đóng ca lần nữa cùng số đếm',
  -30_000,
  (await count(cashier, shift, expected - 30_000)).body.result.difference,
)
check('Sửa số đếm cho khớp', 409, (await count(cashier, shift, expected)).status)
check('Thu tiền sau khi đóng ca', 409, (await pay(cashier, b.order, 1_000)).status)

const mShift = id()
await must(open(manager, shop.drawer, 100_000, mShift))
const own = id()
await must(move(manager, mShift, 'PAY_OUT', 10_000, own))
check('Quản lý tự duyệt phiếu chi của mình', 409, (await decideMove(manager, own)).status)
check('Chủ quán duyệt giúp', '204', outcome(await decideMove(boss, own)))

const alone = await readyToSell('Quán Một Chủ')
const solo = alone.as(alone.owner)
const soloShift = id()
await must(solo('PUT', `/shifts/${soloShift}`, { drawerId: alone.drawer, openingCash: 100_000 }))
const soloOut = id()
await must(move(solo, soloShift, 'PAY_OUT', 10_000, soloOut))
check('Quán chỉ có một chủ: tự duyệt được', '204', outcome(await decideMove(solo, soloOut)))
check('Quán khác thu tiền vào đơn này', '404 NOT_FOUND', outcome(await pay(solo, a.order, 1_000)))

for (const [i, s] of [a, b].entries()) {
  for (const l of (await view(s.order)).lines)
    if (l.status === 'SENT')
      await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
  const o = await view(s.order)
  check(
    `Đóng bàn ${i ? 'B' : 'A'}: còn thiếu ${o.due}đ`,
    o.due === 0 ? 200 : 409,
    (await waiter('PUT', `/sessions/${s.session}/closed`)).status,
  )
}
const app = (query: string) =>
  sql(
    `begin; set local role omnistock_app; select set_config('app.tenant_id', '${tenant}', true); ${query}; rollback`,
  )
for (const [what, query] of [
  ['Sửa số tiền đã thu', 'update payment set amount = 1'],
  ['Xóa lần thu', 'delete from payment'],
] as const) {
  let refusedByDb = false
  try {
    app(query)
  } catch {
    refusedByDb = true
  }
  check(`${what} thẳng trong database bằng tài khoản ứng dụng: bị chặn`, true, refusedByDb)
}
check(
  'Quán khác xem ngày bán',
  '404 NOT_FOUND',
  outcome(await call(alone.owner, alone.tenant, 'GET', `${shop.at}/days/${today}`)),
)
finish()

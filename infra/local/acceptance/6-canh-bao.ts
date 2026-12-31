// Phần 6: cảnh báo bất thường và báo tin cho chủ quán (RSK-2, RSK-3).
import { call, check, finish, id, line, must, outcome, type Reply, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Cảnh Báo')
const { as, ids, tables, hire } = shop
const [m1P, m2P, cashierP, waiterP, kitchenP] = await Promise.all([
  hire('MANAGER', 'quan-ly-1'),
  hire('MANAGER', 'quan-ly-2'),
  hire('CASHIER', 'thu-ngan'),
  hire('WAITER', 'phuc-vu'),
  hire('KITCHEN', 'bep'),
])
const boss = as(shop.owner)
const [m1, m2, cashier, waiter, kitchen] = [
  as(m1P),
  as(m2P),
  as(cashierP),
  as(waiterP),
  as(kitchenP),
]
type Alert = {
  id: string
  rule: string
  amount: number
  hits: number
  sample: number
  usual: number
  people: string[]
  stockItem?: { name: string; unit: string }
  message?: string
  conclusion?: unknown
}
const alerts = async (who: typeof boss): Promise<Alert[]> => must(who('GET', '/risk-alerts'))
const open = async (who: typeof boss, rule: string) =>
  (await alerts(who)).filter((a) => a.rule === rule && !a.conclusion)

const s = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
await must(
  waiter('PUT', `/orders/${s.orderId}/rounds/${id()}`, {
    lines: [line(ids.pho, 3), line(ids.beer, 4)],
  }),
)
type Line = { id: string; name: string; status: string }
/** Bớt một phần thì phần còn lại thành dòng mới, nên luôn đọc lại đơn. */
const cancel = async (name: string, quantity: number) => {
  const { lines } = await must(waiter('GET', `/orders/${s.orderId}`))
  const lineId = lines.find((l: Line) => l.name === name && l.status !== 'VOIDED').id
  const r = id()
  await must(
    waiter('PUT', `/order-lines/${lineId}/cancel-requests/${r}`, {
      quantity,
      reason: 'CUSTOMER_CHANGED',
    }),
  )
  await must(m1('PUT', `/cancel-requests/${r}/decision`, { approve: true }))
}
const print = () => must(cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: s.orderId }))
await cancel('Phở bò', 1)
await cancel('Bia', 1)
check('Hủy 90.000đ trước khi in tạm tính: không cảnh báo', 0, (await alerts(boss)).length)
await print()
await cancel('Phở bò', 1)
check('In tạm tính rồi hủy 60.000đ: dưới ngưỡng 100.000đ', 0, (await alerts(boss)).length)
await print()
await cancel('Bia', 1)
check('In lại rồi hủy thêm 30.000đ: tổng 90.000đ, vẫn dưới', 0, (await alerts(boss)).length)
await cancel('Bia', 1)
const [r1] = await open(boss, 'CANCEL_AFTER_BILL')
check(
  'Hủy thêm 30.000đ: chia nhỏ vẫn bị cộng dồn, một cảnh báo',
  [1, 120_000],
  [(await alerts(boss)).length, r1?.amount],
)

check('Quản lý 1, người đã duyệt các lần hủy: thấy mấy cảnh báo', 0, (await alerts(m1)).length)
const conclude = (
  who: typeof boss,
  a: string,
  outcomeOf: string,
  note: string | null = null,
): Promise<Reply> => who('PUT', `/risk-alerts/${a}/conclusion`, { outcome: outcomeOf, note })
check(
  'Quản lý 1 kết luận "không có vấn đề" cho việc của mình',
  '404 NOT_FOUND',
  outcome(await conclude(m1, r1?.id ?? id(), 'FALSE_ALARM')),
)
check('Quản lý 2 không liên quan: thấy mấy cảnh báo', 1, (await alerts(m2)).length)
check(
  'Thu ngân / phục vụ / bếp xem cảnh báo',
  [403, 403, 403],
  await Promise.all(
    [cashier, waiter, kitchen].map(async (w) => (await w('GET', '/risk-alerts')).status),
  ),
)
check(
  'Chủ quán kết luận',
  '204',
  outcome(await conclude(boss, r1?.id ?? '', 'UNCLEAR', 'Hỏi lại khách')),
)
check(
  'Bấm lại y hệt',
  '204',
  outcome(await conclude(boss, r1?.id ?? '', 'UNCLEAR', 'Hỏi lại khách')),
)
check(
  'Sửa kết luận thành "không có vấn đề"',
  409,
  (await conclude(boss, r1?.id ?? '', 'FALSE_ALARM')).status,
)
await cancel('Bia', 1)
check(
  'Đã kết luận mà lại hủy tiếp: cảnh báo mới',
  1,
  (await open(boss, 'CANCEL_AFTER_BILL')).length,
)

const shift = async (difference: number) => {
  const sh = id()
  await must(cashier('PUT', `/shifts/${sh}`, { drawerId: shop.drawer, openingCash: 500_000 }))
  await must(cashier('PUT', `/shifts/${sh}/count`, { countedCash: 500_000 + difference }))
  return (await open(boss, 'CASH_DIFFERENCE')).length
}
check(
  'Ca lệch lần lượt −60.000, −49.000, 0, +50.000, −80.000: số cảnh báo sau từng ca',
  [0, 0, 0, 0, 1],
  [
    await shift(-60_000),
    await shift(-49_000),
    await shift(0),
    await shift(50_000),
    await shift(-80_000),
  ],
)
const [r3] = await open(boss, 'CASH_DIFFERENCE')
check('Cảnh báo ghi 3 lần lệch trong 5 ca', [3, 5], [r3?.hits, r3?.sample])

const tip = (who: typeof boss, message: string, named: boolean, t = id()) =>
  who('PUT', `/tips/${t}`, { message, named })
const t1 = id()
check(
  'Phục vụ báo tin giấu tên',
  '204',
  outcome(await tip(waiter, 'Quản lý 1 hay hủy bill sau khi khách về', false, t1)),
)
await tip(waiter, 'Quản lý 1 hay hủy bill sau khi khách về', false, t1)
check('Dùng lại mã tin với nội dung khác', 409, (await tip(waiter, 'Khác', false, t1)).status)
await must(tip(kitchen, 'Tủ lạnh hỏng', true))
const tips = await open(boss, 'STAFF_TIP')
const secret = tips.find((t) => t.message?.startsWith('Quản lý 1'))
check('Chủ quán nhận 2 tin; tin giấu tên không ghi ai gửi', [2, []], [tips.length, secret?.people])
check(
  'Cả gói dữ liệu của tin giấu tên có lộ email người gửi không',
  false,
  JSON.stringify(secret).includes(waiterP.email),
)
check(
  'Tin ký tên thì hiện người gửi (phần trước chữ @)',
  [kitchenP.email.split('@')[0]],
  tips.find((t) => t.message === 'Tủ lạnh hỏng')?.people,
)
check(
  'Quản lý đọc được mấy tin',
  [0, 0],
  [(await open(m1, 'STAFF_TIP')).length, (await open(m2, 'STAFF_TIP')).length],
)
const many = []
for (let i = 0; i < 10; i++) many.push((await tip(waiter, `Tin ${i}`, false)).status)
check('Phục vụ gửi thêm 10 tin (đã gửi 1): tin thứ 11 trong ngày', [204, 409], [many[8], many[9]])

const lan = `lan-${id().slice(0, 8)}`
for (const domain of ['a.localhost', 'b.localhost']) {
  const person = await hire('WAITER', 'lan', [shop.store], `${lan}@${domain}`)
  await must(tip(as(person), `Tôi là ${person.email}`, true))
}
const signed = (await open(boss, 'STAFF_TIP'))
  .filter((t) => t.message?.startsWith('Tôi là'))
  .flatMap((t) => t.people)
check('Hai nhân viên lan@a… và lan@b…: chủ quán thấy mấy tên khác nhau', 2, new Set(signed).size)

// Giảm giá sau khi in tạm tính (R9), trên một bàn riêng.
const d = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[1] }))
await must(waiter('PUT', `/orders/${d.orderId}/rounds/${id()}`, { lines: [line(ids.pho, 10)] }))
const discount = (who: typeof boss, amount: number, key = id()) =>
  must(who('PUT', `/orders/${d.orderId}/discounts/${key}`, { amount, reason: 'REGULAR_CUSTOMER' }))
const approved = async (amount: number) => {
  const key = id()
  await discount(cashier, amount, key)
  await must(m1('PUT', `/discounts/${key}/decision`, { approve: true }))
  return key
}
const reduced = async (who = boss) => (await open(who, 'DISCOUNT_AFTER_BILL')).map((a) => a.amount)
await must(cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: d.orderId }))
await must(boss('PUT', '/discount-policy', { cashierPercent: 0, managerPercent: 50 }))
const small = await approved(99_000)
check('Quản lý duyệt giảm 99.000đ sau khi in: dưới ngưỡng', [], await reduced())
await must(m1('PUT', `/discounts/${small}/removed`))
await approved(150_000)
check('Bỏ khoản đó, duyệt giảm 150.000đ: tính ròng', [150_000], await reduced())
check(
  'Quản lý đã duyệt không thấy, quản lý kia thấy',
  [[], [150_000]],
  [await reduced(m1), await reduced(m2)],
)

// Hao hụt kho (R10): bán 50 phần × 100 g, mất từ 10% trở lên.
const beef = id()
const shared = (path: string, body: unknown) =>
  must(call(shop.owner, shop.tenant, 'PUT', path, body))
await shared(`/stock-items/${beef}`, { name: 'Thịt bò', unit: 'g', lowAt: 0, active: true })
await shared(`/recipes/${ids.pho}`, {
  target: 'ITEM',
  lines: [{ stockItemId: beef, quantity: 100 }],
})
const keeper = as(await hire('WAREHOUSE', 'thu-kho'))
await must(
  keeper('PUT', `/stock-documents/${id()}`, {
    kind: 'RECEIPT',
    reason: null,
    lines: [{ stockItemId: beef, quantity: 20_000 }],
  }),
)
await must(waiter('PUT', `/orders/${d.orderId}/rounds/${id()}`, { lines: [line(ids.pho, 50)] }))
const lose = async (quantity: number) => {
  const document = id()
  await must(
    keeper('PUT', `/stock-documents/${document}`, {
      kind: 'ISSUE',
      reason: 'SPOILED',
      lines: [{ stockItemId: beef, quantity }],
    }),
  )
  await must(m1('PUT', `/stock-documents/${document}/decision`, { approve: true }))
  return (await open(boss, 'STOCK_LOSS')).map((a) => [a.stockItem?.name, a.amount, a.usual])
}
check('Bán 5.000 g, xuất hỏng 500 g (9,1%): chưa cảnh báo', [], await lose(500))
check('Xuất hỏng thêm 125 g: 625 / 5.625 = 11,1%', [['Thịt bò', 625, 111]], await lose(125))
check('Quản lý duyệt phiếu không thấy cảnh báo đó', 0, (await open(m1, 'STOCK_LOSS')).length)

const rival = await readyToSell('Quán Khác')
check(
  'Chủ quán khác xem / kết luận cảnh báo của quán này',
  [404, 404],
  [
    (await call(rival.owner, rival.tenant, 'GET', `${shop.at}/risk-alerts`)).status,
    (
      await rival.as(rival.owner)('PUT', `/risk-alerts/${r3?.id}/conclusion`, {
        outcome: 'UNCLEAR',
        note: null,
      })
    ).status,
  ],
)
finish()

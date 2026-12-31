// Phần 21: so hao hụt kho theo người (INV-6). Bò giá vốn 250 đ/g; bia chưa ghi giá.
import { call, check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Hao Hụt')
const { as, ids, tables, hire, owner, tenant } = shop
const [managerP, keeperP, cookP, helperP, waiterP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('WAREHOUSE', 'thu-kho'),
  hire('KITCHEN', 'bep-truong'),
  hire('KITCHEN', 'phu-bep'),
  hire('WAITER', 'phuc-vu'),
])
const [boss, manager, keeper, cook, helper, waiter] = [
  as(owner),
  as(managerP),
  as(keeperP),
  as(cookP),
  as(helperP),
  as(waiterP),
]
type Who = typeof boss
const shared = (path: string, body: unknown) => must(call(owner, tenant, 'PUT', path, body))
const [beef, can, butcher] = [id(), id(), id()]
await shared(`/stock-items/${beef}`, { name: 'Thịt bò', unit: 'g', lowAt: 0, active: true })
await shared(`/stock-items/${can}`, { name: 'Bia lon', unit: 'lon', lowAt: 0, active: true })
await shared(`/suppliers/${butcher}`, { name: 'Lò mổ Tư', phone: '0903111222', active: true })
await shared(`/recipes/${ids.pho}`, {
  target: 'ITEM',
  lines: [{ stockItemId: beef, quantity: 100 }],
})

const paper = async (
  who: Who,
  kind: string,
  stockItemId: string,
  quantity: number,
  more: object = {},
) => {
  const document = id()
  const body = { kind, lines: [{ stockItemId, quantity }], ...more }
  await must(who('PUT', `/stock-documents/${document}`, body))
  return document
}
const decide = (who: Who, document: string, approve = true) =>
  must(who('PUT', `/stock-documents/${document}/decision`, { approve }))
const lose = async (who: Who, quantity: number, reason = 'SPOILED', item = beef) =>
  decide(boss, await paper(who, 'ISSUE', item, quantity, { reason }))

const receipt = await paper(keeper, 'RECEIPT', beef, 20_000)
await must(
  manager('PUT', `/stock-documents/${receipt}/bills/${id()}`, {
    supplierId: null,
    lines: [{ stockItemId: beef, amount: 5_000_000 }],
  }),
)
await paper(keeper, 'RECEIPT', can, 48)

// Trước giờ chuyển ngày thì ngày kinh doanh vẫn là hôm qua, nên xem cả hai ngày.
const vn = (back: number) =>
  new Date(Date.now() + 7 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10)
const span = `?from=${vn(1)}&to=${vn(0)}`
const report = (who: Who) => must(who('GET', `/stock-losses${span}`))
type Loss = {
  userId: string
  slips: number
  withoutPhoto: number
  cost: { amount: number | null; unpriced: boolean }
  standout?: { reason: string; usual: number; times: number }
}
const people = async (who: Who) => (await report(who)).people as Loss[]

check('Chưa ai khai: danh sách trống', [], await people(boss))

await lose(helper, 160)
await lose(keeper, 160)
await lose(cook, 200)
await lose(cook, 200, 'LOST')
await paper(cook, 'ISSUE', beef, 5_000, { reason: 'BROKEN' })
check(
  'Phụ bếp, thủ kho mỗi người 160 g; bếp trưởng 400 g',
  [100_000, 40_000, 40_000],
  [...(await people(boss)).map((p) => p.cost.amount)],
)
const top = async (who: Who) => (await people(who))[0]
check('Bếp trưởng mới 2 phiếu: chưa nêu', null, (await top(boss))?.standout ?? null)
await lose(cook, 80)
check(
  'Phiếu thứ ba, 120.000 đ, gấp 3 lần mức chung 40.000 đ',
  { reason: 'ABOVE_OTHERS', usual: 40_000, times: 3 },
  (await top(manager))?.standout,
)
check(
  'Đếm phiếu, phiếu thiếu ảnh (báo mất thì không cần ảnh)',
  [3, 2],
  [(await top(boss))?.slips, (await top(boss))?.withoutPhoto],
)

// Những thứ không được tính cho ai.
await decide(boss, await paper(keeper, 'ISSUE', beef, 1_000, { reason: 'INTERNAL_USE' }))
await decide(
  boss,
  await paper(keeper, 'ISSUE', beef, 1_000, { reason: 'RETURNED', supplierId: butcher }),
)
await decide(boss, await paper(keeper, 'ISSUE', beef, 3_000, { reason: 'SPOILED' }), false)
const members: { userId: string; email: string }[] = await must(
  call(owner, tenant, 'GET', '/members'),
)
const keeperId = members.find((m) => m.email === keeperP.email)?.userId
const mine = async () => (await people(boss)).find((p) => p.userId === keeperId)?.cost.amount
check('Dùng nội bộ, trả nhà cung cấp, phiếu bị từ chối: thủ kho vẫn 40.000', 40_000, await mine())

const seated = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
await must(waiter('PUT', `/orders/${seated.orderId}/rounds/${id()}`, { lines: [line(ids.pho, 1)] }))
const dish = (await must(waiter('GET', `/orders/${seated.orderId}`))).lines[0].id
await must(cook('PUT', `/order-lines/${dish}/status`, { status: 'PREPARING' }))
const request = id()
await must(
  waiter('PUT', `/order-lines/${dish}/cancel-requests/${request}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(manager('PUT', `/cancel-requests/${request}/decision`, { approve: true }))
const onHand = (await must(boss('GET', '/stock'))).find((i: { id: string }) => i.id === beef).onHand
await decide(manager, await paper(keeper, 'COUNT', beef, onHand - 200))
const all = await report(boss)
check(
  'Khai 200.000; đếm thiếu 200 g và món đã nấu 100 g đứng riêng',
  [200_000, 50_000, 25_000],
  [all.declared.amount, all.shortage.amount, all.returned.amount],
)
check('Người đếm không bị cộng phần thiếu', 40_000, await mine())

await lose(helper, 5, 'BROKEN', can)
const partly = (await people(boss)).find((p) => p.cost.unpriced)
check(
  'Bia chưa ghi giá: báo còn thiếu, không tính 0 đồng',
  [40_000, true],
  [partly?.cost.amount, partly?.cost.unpriced],
)

// Từng phiếu.
const cookId = (await top(boss))?.userId
const slips = await must(boss('GET', `/stock-losses/${cookId}/documents${span}`))
check(
  'Mở bếp trưởng: ba phiếu, không có phiếu đang chờ',
  [80, 200, 200],
  slips.map((d: { lines: { quantity: number }[] }) => d.lines[0]?.quantity),
)

// Người đang xem.
for (let i = 0; i < 3; i++) await lose(manager, 400)
check(
  'Chủ quán thấy quản lý khai 300.000, có nhãn',
  'ABOVE_OTHERS',
  (await top(boss))?.standout?.reason,
)
check(
  'Quản lý thấy số của mình nhưng không có nhãn',
  [300_000, null],
  [(await top(manager))?.cost.amount, (await top(manager))?.standout ?? null],
)

// Quyền.
check(
  'Thủ kho, bếp, phục vụ mở báo cáo',
  ['403', '403', '403'],
  (await Promise.all([keeper, cook, waiter].map((w) => w('GET', `/stock-losses${span}`)))).map(
    outcome,
  ),
)
check(
  'Bếp mở phiếu của chính mình ở đây',
  '403',
  outcome(await cook('GET', `/stock-losses/${cookId}/documents${span}`)),
)
const other = await readyToSell('Quán Khác')
const spy = await other.hire('MANAGER', 'quan-ly-khac')
check(
  'Quản lý quán khác hỏi cửa hàng này',
  404,
  (await call(spy, other.tenant, 'GET', `${shop.at}/stock-losses${span}`)).status,
)
check(
  'Khoảng ngày quá 3 tháng',
  '409 BAD_PERIOD',
  outcome(await boss('GET', `/stock-losses?from=${vn(100)}&to=${vn(0)}`)),
)

finish()

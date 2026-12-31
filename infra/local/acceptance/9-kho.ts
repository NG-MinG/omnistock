// Phần 10: xuất, nhập, kiểm kê kho và định lượng (INV-1, INV-3).
import { readFileSync } from 'node:fs'
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Quán Kho')
const { as, ids, tables, hire, owner, tenant } = shop
const [keeperP, managerP, kitchenP, waiterP] = await Promise.all([
  hire('WAREHOUSE', 'thu-kho'),
  hire('MANAGER', 'quan-ly'),
  hire('KITCHEN', 'bep'),
  hire('WAITER', 'phuc-vu'),
])
const [boss, keeper, manager, kitchen, waiter] = [
  as(owner),
  as(keeperP),
  as(managerP),
  as(kitchenP),
  as(waiterP),
]
const [beef, milk, can] = [id(), id(), id()]
const shared = (path: string, body: unknown) => call(owner, tenant, 'PUT', path, body)
const item = (name: string, unit: string, lowAt = 0) => ({ name, unit, lowAt, active: true })
await must(shared(`/stock-items/${beef}`, item('Thịt bò', 'g', 4_300)))
await must(shared(`/stock-items/${milk}`, item('Sữa tươi', 'ml')))
await must(shared(`/stock-items/${can}`, item('Bia lon', 'lon')))
const recipe = (target: string, dish: string, stockItemId: string, quantity: number) =>
  must(shared(`/recipes/${dish}`, { target, lines: [{ stockItemId, quantity }] }))
await recipe('ITEM', ids.pho, beef, 100)
await recipe('ITEM', ids.tea, milk, 100)
await recipe('OPTION', ids.large, milk, 50)
await recipe('ITEM', ids.beer, can, 1)

const level = async (stockItem: string) =>
  (await must(boss('GET', '/stock'))).find((i: { id: string }) => i.id === stockItem)
const onHand = async (stockItem: string) => (await level(stockItem)).onHand
const paper = (
  who: typeof boss,
  kind: string,
  stockItemId: string,
  quantity: number,
  reason: string | null = null,
  document = id(),
) =>
  who('PUT', `/stock-documents/${document}`, { kind, reason, lines: [{ stockItemId, quantity }] })
const decide = (who: typeof boss, document: string, approve = true) =>
  who('PUT', `/stock-documents/${document}/decision`, { approve })

const receipt = id()
check(
  'Thủ kho nhập 5 kg bò: có hiệu lực ngay',
  'APPROVED',
  (await paper(keeper, 'RECEIPT', beef, 5_000, null, receipt)).body.status,
)
await paper(keeper, 'RECEIPT', beef, 5_000, null, receipt)
check('Gửi lại phiếu do mạng: vẫn 5.000 g', 5_000, await onHand(beef))
check(
  'Cùng mã phiếu, khác số lượng',
  '409 DOCUMENT_REUSED',
  outcome(await paper(keeper, 'RECEIPT', beef, 6_000, null, receipt)),
)
check('Bếp lập phiếu nhập', '403', outcome(await paper(kitchen, 'RECEIPT', beef, 1)))
await must(paper(keeper, 'RECEIPT', milk, 2_000))

const seated = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
const order = seated.orderId as string
const round = id()
const send = (lines: unknown[], r = id()) =>
  must(waiter('PUT', `/orders/${order}/rounds/${r}`, { lines }))
await send([line(ids.pho, 3), line(ids.tea, 1, [ids.large])], round)
await send([line(ids.pho, 3), line(ids.tea, 1, [ids.large])], round)
check('Gửi bếp 3 phở × 100 g (gửi đúp): bò còn', 4_700, await onHand(beef))
check('1 trà sữa lớn 100 + 50 ml: sữa còn', 1_850, await onHand(milk))

const pho = async () =>
  (await must(waiter('GET', `/orders/${order}`))).lines.find(
    (l: { name: string; status: string }) => l.name === 'Phở bò' && l.status !== 'VOIDED',
  ).id as string
const cancelOne = async () => {
  const request = id()
  await must(
    waiter('PUT', `/order-lines/${await pho()}/cancel-requests/${request}`, {
      quantity: 1,
      reason: 'CUSTOMER_CHANGED',
    }),
  )
  await must(manager('PUT', `/cancel-requests/${request}/decision`, { approve: true }))
}
await must(
  shared(`/recipes/${ids.pho}`, {
    target: 'ITEM',
    version: 0,
    lines: [{ stockItemId: beef, quantity: 120 }],
  }),
)
await cancelOne()
check('Hủy 1 phở chưa nấu, sau khi đổi định lượng: trả đúng 100 g', 4_800, await onHand(beef))
await must(kitchen('PUT', `/order-lines/${await pho()}/status`, { status: 'PREPARING' }))
await cancelOne()
check('Hủy 1 phở đã nấu: không trả lại', 4_800, await onHand(beef))
await must(
  shared(`/recipes/${ids.pho}`, {
    target: 'ITEM',
    version: 1,
    lines: [{ stockItemId: beef, quantity: 100 }],
  }),
)

await send([line(ids.beer, 2)])
check('Bán 2 bia khi sổ đang 0: vẫn bán, tồn âm', -2, await onHand(can))

const spoiled = id()
check(
  'Thủ kho xuất 400 g hỏng',
  'PENDING',
  (await paper(keeper, 'ISSUE', beef, 400, 'SPOILED', spoiled)).body.status,
)
check('Chưa duyệt thì tồn chưa đổi', 4_800, await onHand(beef))
check('Thủ kho tự duyệt', '403', outcome(await decide(keeper, spoiled)))
const race = await Promise.all([decide(manager, spoiled), decide(boss, spoiled)])
check(
  'Quản lý và chủ quán duyệt cùng lúc',
  [204, 204],
  race.map((r) => r.status),
)
check('Chỉ trừ một lần', 4_400, await onHand(beef))
const own = id()
await must(paper(manager, 'ISSUE', beef, 100, 'LOST', own))
check('Quản lý duyệt phiếu của mình', '409 OWN_REQUEST', outcome(await decide(manager, own)))
await must(decide(boss, own, false))
check('Chủ quán từ chối: không trừ', 4_400, await onHand(beef))
check('Xuất không ghi lý do', 400, (await paper(keeper, 'ISSUE', beef, 1)).status)

const seen = await must(keeper('GET', '/stock'))
check(
  'Thủ kho không thấy số tồn',
  [null, null, null],
  seen.map((i: { onHand: unknown }) => i.onHand),
)
check('Thủ kho mở thẻ kho', '403', outcome(await keeper('GET', `/stock/${beef}/card`)))
const [first, second] = [id(), id()]
await must(paper(keeper, 'COUNT', beef, 4_300, null, first))
await must(paper(keeper, 'COUNT', beef, 4_300, null, second))
const mine = await must(keeper('GET', '/stock-documents'))
check('Thủ kho không thấy số sổ trong phiếu đếm', null, mine[0].lines[0].book)
const waiting = await must(manager('GET', '/stock-approvals'))
check(
  'Người duyệt thấy sổ 4.400, đếm 4.300',
  [4_400, 4_300],
  [waiting[0].lines[0].book, waiting[0].lines[0].quantity],
)
await send([line(ids.pho, 1)])
await must(decide(manager, first))
check('Bán thêm 1 phở trong lúc chờ rồi mới duyệt', 4_200, await onHand(beef))
check('Duyệt phiếu đếm trùng', '409 COUNT_OUTDATED', outcome(await decide(manager, second)))
check('Dưới mức nhắc 4.300 g', 'LOW', (await level(beef)).state)

const card = await must(boss('GET', `/stock/${beef}/card`))
check('Thẻ kho: tồn sau dòng mới nhất', 4_200, card.entries[0].balance)
const date = (await must(waiter('GET', `/orders/${order}`))).businessDate
const report = await must(manager('GET', `/stock-report?from=${date}&to=${date}`))
const row = report.find((r: { id: string }) => r.id === beef)
check(
  'Bảng ngày: nhập / bán / hủy hỏng / kiểm kê',
  [5_000, 200, 500, -100],
  [row.received, row.sold, row.writtenOff, row.counted],
)
check(
  'Database: tổng sổ kho bằng tồn',
  '4200|4200',
  sql(
    `select (select sum(quantity) from stock_entry where stock_item_id = '${beef}'), (select on_hand from stock_level where stock_item_id = '${beef}')`,
  ),
)
check('Phục vụ mở kho', '403', outcome(await waiter('GET', '/stock')))
// Ảnh hàng hỏng (quy tắc 10).
const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`
const jpeg = readFileSync(new URL('../../../apps/admin/preview/anh-mon.jpg', import.meta.url))
const signed = (who: typeof owner) => ({
  Authorization: `Bearer ${who.token}`,
  'X-Tenant-ID': tenant,
})
const upload = (who: typeof owner) =>
  fetch(`${API}${shop.at}/stock-photos`, {
    method: 'POST',
    headers: { ...signed(who), 'Content-Type': 'image/jpeg' },
    body: jpeg,
  })
const photoId = ((await (await upload(kitchenP)).json()) as { id: string }).id
const wasted = (document: string) =>
  kitchen('PUT', `/stock-documents/${document}`, {
    kind: 'ISSUE',
    reason: 'SPOILED',
    photoId,
    lines: [{ stockItemId: beef, quantity: 10 }],
  })
const shown = id()
check('Bếp gửi phiếu hỏng kèm ảnh', 'PENDING', (await wasted(shown)).body.status)
const look = async (who: typeof owner) =>
  (await fetch(`${API}${shop.at}/stock-documents/${shown}/photo/large`, { headers: signed(who) }))
    .status
check(
  'Bếp, quản lý / thủ kho, phục vụ xem ảnh',
  [200, 200, 404, 403],
  await Promise.all([kitchenP, managerP, keeperP, waiterP].map(look)),
)
check(
  'Xem ảnh đó qua đường công khai',
  404,
  (await fetch(`${API}/public/photos/${tenant}/${photoId}/large`)).status,
)
check('Dùng lại ảnh cho phiếu khác', '409 PHOTO_REUSED', outcome(await wasted(id())))
check('Phục vụ tải ảnh hàng hỏng', 403, (await upload(waiterP)).status)

finish()

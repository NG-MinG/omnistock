// Phần 10: xuất, nhập, kiểm kê kho và định lượng (INV-1, INV-3).
import { readFileSync } from 'node:fs'
import { call, check, finish, id, line, must, newOrder, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Cửa hàng Kho')
const { as, ids, hire, owner, tenant } = shop
const [keeperP, managerP, driverP, sellerP] = await Promise.all([
  hire('WAREHOUSE', 'thu-kho'),
  hire('MANAGER', 'quan-ly'),
  hire('DRIVER', 'giao-hang'),
  hire('SELLER', 'ban-hang'),
])
const [boss, keeper, manager, driver, seller] = [
  as(owner),
  as(keeperP),
  as(managerP),
  as(driverP),
  as(sellerP),
]
const [beef, milk, can] = [id(), id(), id()]
const shared = (path: string, body: unknown) => call(owner, tenant, 'PUT', path, body)
const item = (name: string, unit: string, lowAt = 0) => ({ name, unit, lowAt, active: true })
await must(shared(`/stock-items/${beef}`, item('Hương liệu', 'g', 4_300)))
await must(shared(`/stock-items/${milk}`, item('Nước cất', 'ml')))
await must(shared(`/stock-items/${can}`, item('Dầu ăn lon', 'lon')))
const recipe = (target: string, dish: string, stockItemId: string, quantity: number) =>
  must(shared(`/recipes/${dish}`, { target, version: 0, lines: [{ stockItemId, quantity }] }))
await recipe('ITEM', ids.soap, beef, 100)
await recipe('ITEM', ids.bag, milk, 150)
await recipe('ITEM', ids.oil, can, 1)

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
  'Thủ kho nhập 5 kg hương liệu: có hiệu lực ngay',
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
check('Người giao hàng lập phiếu nhập', '403', outcome(await paper(driver, 'RECEIPT', beef, 1)))
await must(paper(keeper, 'RECEIPT', milk, 2_000))

const { orderId: order } = await newOrder(seller, [line(ids.bag, 1)])
const round = id()
const send = (lines: unknown[], r = id()) =>
  must(seller('PUT', `/orders/${order}/rounds/${r}`, { lines }))
await send([line(ids.soap, 3)], round)
await send([line(ids.soap, 3)], round)
check('Bán 3 chai nước rửa chén × 100 g (gửi đúp): hương liệu còn', 4_700, await onHand(beef))
check('1 túi vải dùng 150 ml: nước cất còn', 1_850, await onHand(milk))

const pho = async () =>
  (await must(seller('GET', `/orders/${order}`))).lines.find(
    (l: { name: string; status: string }) => l.name === 'Nước rửa chén' && l.status !== 'VOIDED',
  ).id as string
const cancelOne = async () => {
  const request = id()
  await must(
    seller('PUT', `/order-lines/${await pho()}/cancel-requests/${request}`, {
      quantity: 1,
      reason: 'CUSTOMER_CHANGED',
    }),
  )
  await must(manager('PUT', `/cancel-requests/${request}/decision`, { approve: true }))
}
await must(
  shared(`/recipes/${ids.soap}`, {
    target: 'ITEM',
    version: 1,
    lines: [{ stockItemId: beef, quantity: 120 }],
  }),
)
await cancelOne()
check('Hủy 1 chai nước rửa chén sau khi đổi định lượng: trả đúng 100 g', 4_800, await onHand(beef))
await must(
  shared(`/recipes/${ids.soap}`, {
    target: 'ITEM',
    version: 2,
    lines: [{ stockItemId: beef, quantity: 100 }],
  }),
)

await send([line(ids.oil, 2)])
check('Bán 2 chai dầu khi sổ đang 0: vẫn bán, tồn âm', -2, await onHand(can))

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
  'Quản lý và chủ cửa hàng duyệt cùng lúc',
  [204, 204],
  race.map((r) => r.status),
)
check('Chỉ trừ một lần', 4_400, await onHand(beef))
const own = id()
await must(paper(manager, 'ISSUE', beef, 100, 'LOST', own))
check('Quản lý duyệt phiếu của mình', '409 OWN_REQUEST', outcome(await decide(manager, own)))
await must(decide(boss, own, false))
check('Chủ cửa hàng từ chối: không trừ', 4_400, await onHand(beef))
check('Xuất không ghi lý do', 400, (await paper(keeper, 'ISSUE', beef, 1)).status)

const seen = await must(keeper('GET', '/stock'))
check(
  'Thủ kho không thấy số tồn',
  true,
  seen.every((i: { onHand: unknown }) => i.onHand === null),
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
await send([line(ids.soap, 1)])
await must(decide(manager, first))
check('Bán thêm 1 chai nước rửa chén trong lúc chờ rồi mới duyệt', 4_200, await onHand(beef))
check('Duyệt phiếu đếm trùng', '409 COUNT_OUTDATED', outcome(await decide(manager, second)))
check('Dưới mức nhắc 4.300 g', 'LOW', (await level(beef)).state)

const card = await must(boss('GET', `/stock/${beef}/card`))
check('Thẻ kho: tồn sau dòng mới nhất', 4_200, card.entries[0].balance)
const date = (await must(seller('GET', `/orders/${order}`))).businessDate
const report = await must(manager('GET', `/stock-report?from=${date}&to=${date}`))
const row = report.find((r: { id: string }) => r.id === beef)
check(
  'Bảng ngày: nhập / bán / hủy hỏng / kiểm kê',
  [5_000, 300, 400, -100],
  [row.received, row.sold, row.writtenOff, row.counted],
)
check(
  'Database: tổng sổ kho bằng tồn',
  '4200|4200',
  sql(
    `select (select sum(quantity) from stock_entry where stock_item_id = '${beef}'), (select on_hand from stock_level where stock_item_id = '${beef}')`,
  ),
)
check('Nhân viên bán hàng mở kho', '403', outcome(await seller('GET', '/stock')))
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
const photoId = ((await (await upload(keeperP)).json()) as { id: string }).id
const wasted = (document: string) =>
  keeper('PUT', `/stock-documents/${document}`, {
    kind: 'ISSUE',
    reason: 'SPOILED',
    photoId,
    lines: [{ stockItemId: beef, quantity: 10 }],
  })
const shown = id()
check('Thủ kho gửi phiếu hỏng kèm ảnh', 'PENDING', (await wasted(shown)).body.status)
const look = async (who: typeof owner) =>
  (await fetch(`${API}${shop.at}/stock-documents/${shown}/photo/large`, { headers: signed(who) }))
    .status
check(
  'Thủ kho gửi phiếu, quản lý / người giao hàng, nhân viên bán hàng xem ảnh',
  [200, 200, 403, 403],
  await Promise.all([keeperP, managerP, driverP, sellerP].map(look)),
)
check(
  'Xem ảnh đó qua đường công khai',
  404,
  (await fetch(`${API}/public/photos/${tenant}/${photoId}/large`)).status,
)
check('Dùng lại ảnh cho phiếu khác', '409 PHOTO_REUSED', outcome(await wasted(id())))
check('Nhân viên bán hàng tải ảnh hàng hỏng', 403, (await upload(sellerP)).status)

finish()

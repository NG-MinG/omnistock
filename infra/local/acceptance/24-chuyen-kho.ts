// Phần 26: chuyển kho giữa các cửa hàng (INV-7). Số mong đợi tính tay.
import { call, check, finish, id, must, openShop, outcome, type Person, sql } from './lib.ts'

const shop = await openShop('Cửa hàng Hai Cửa Hàng')
const { tenant, owner, store: one, hire } = shop
const two = id()
const boss = (method: string, path: string, body?: unknown) =>
  must(call(owner, tenant, method, path, body))
await boss('PUT', `/stores/${two}`, { name: 'Chi nhánh 2' })
const keeper1 = await hire('WAREHOUSE', 'kho-1', [one])
const keeper2 = await hire('WAREHOUSE', 'kho-2', [two])
const driver = await hire('WAREHOUSE', 'kho-ca-hai', [one, two])
const manager1 = await hire('MANAGER', 'quan-ly-1', [one])
const manager2 = await hire('MANAGER', 'quan-ly-2', [two])
const courier = await hire('DRIVER', 'giao-hang', [one])

const [beef, beer] = [id(), id()]
await boss('PUT', `/stock-items/${beef}`, { name: 'Thịt bò', unit: 'g', lowAt: 0, active: true })
await boss('PUT', `/stock-items/${beer}`, { name: 'Dầu ăn', unit: 'lon', lowAt: 0, active: true })
type Line = [string, number]
const lines = (all: Line[]) => all.map(([stockItemId, quantity]) => ({ stockItemId, quantity }))
/** Nhập kho kèm giá, để có giá vốn. */
async function buy(store: string, item: string, quantity: number, amount: number) {
  const receipt = `/stores/${store}/stock-documents/${id()}`
  await boss('PUT', receipt, { kind: 'RECEIPT', lines: lines([[item, quantity]]) })
  await boss('PUT', `${receipt}/bills/${id()}`, { lines: [{ stockItemId: item, amount }] })
}
await buy(one, beef, 10_000, 1_000_000) // 100 đ/g
await buy(one, beer, 48, 480_000) // 10.000 đ/lon
await buy(two, beef, 1_000, 200_000) // 200 đ/g

const send = (who: Person, key: string, all: Line[], from = one, to = two) =>
  call(who, tenant, 'PUT', `/stores/${from}/stock-transfers/${key}`, {
    toStoreId: to,
    lines: lines(all),
  })
const receive = (who: Person, key: string, all: Line[], at = two) =>
  call(who, tenant, 'PUT', `/stores/${at}/stock-transfers/${key}/receipt`, { lines: lines(all) })
const cancel = (who: Person, key: string, at = one) =>
  call(who, tenant, 'PUT', `/stores/${at}/stock-transfers/${key}/cancellation`)
const level = async (store: string, item: string) => {
  const all: { id: string; onHand: number; unitCost: number }[] = await boss(
    'GET',
    `/stores/${store}/stock`,
  )
  return all.find((l) => l.id === item)
}
const onHand = async (item: string) => [
  (await level(one, item))?.onHand,
  (await level(two, item))?.onHand,
]
const seen = async (who: Person, store: string, key: string) =>
  (await must(call(who, tenant, 'GET', `/stores/${store}/stock-transfers`))).transfers.find(
    (t: { id: string }) => t.id === key,
  )

check('Người giao hàng lập phiếu chuyển', '403', outcome(await send(courier, id(), [[beef, 1]])))
check(
  'Thủ kho 2 chuyển hàng của cửa hàng 1',
  '404 NOT_FOUND',
  outcome(await send(keeper2, id(), [[beef, 1]])),
)
check(
  'Chuyển cho chính cửa hàng mình',
  '409 SAME_STORE',
  outcome(await send(keeper1, id(), [[beef, 1]], one, one)),
)

const first = id()
const load: Line[] = [
  [beef, 3_000],
  [beer, 24],
]
await must(send(keeper1, first, load))
check('Gửi lại do mạng: một lần', '204', outcome(await send(keeper1, first, load)))
check('Bò: cửa hàng 1 trừ ngay, cửa hàng 2 chưa có', [7_000, 1_000], await onHand(beef))
const blind = await seen(keeper2, two, first)
check(
  'Thủ kho 2 thấy tên hàng, không thấy số gửi',
  ['Thịt bò', null],
  [blind.lines[0].name, blind.lines[0].sent],
)
check('Quản lý 2 thấy số gửi', 3_000, (await seen(manager2, two, first)).lines[0].sent)
check(
  'Nhận mà bỏ sót chai dầu',
  '409 LINES_MISMATCH',
  outcome(await receive(keeper2, first, [[beef, 3_000]])),
)
check(
  'Đếm được 2.900 g bò, đủ 24 chai dầu',
  '204',
  outcome(
    await receive(keeper2, first, [
      [beef, 2_900],
      [beer, 24],
    ]),
  ),
)
check('Bò ở hai cửa hàng', [7_000, 3_900], await onHand(beef))
check('Dầu ăn ở hai cửa hàng', [24, 24], await onHand(beer))
// (1.000 × 200 + 2.900 × 100) / 3.900 = 125,641 đ/g
check('Giá vốn bò ở cửa hàng 2, phần nghìn đồng', 125_641, (await level(two, beef))?.unitCost)
check('Giá vốn chai dầu theo sang', 10_000_000, (await level(two, beer))?.unitCost)
const [{ today }] = [{ today: (await seen(manager2, two, first)).sentAt }]
const day = new Date(today).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
const reportOf = async (store: string) => {
  const rows = await boss('GET', `/stores/${store}/stock-report?from=${day}&to=${day}`)
  const row = rows.find((r: { id: string }) => r.id === beef)
  return [row.transferred, row.counted, row.lostCost]
}
check('Bảng cửa hàng 1: chuyển đi, lệch, tiền hao', [-3_000, 0, null], await reportOf(one))
check('Bảng cửa hàng 2: thiếu 100 g × 100 đ', [3_000, -100, 10_000], await reportOf(two))
check(
  'Nhận lần nữa với số khác',
  '409 TRANSFER_CLOSED',
  outcome(await receive(keeper2, first, load)),
)

const own = id()
await must(send(driver, own, [[beer, 4]]))
check(
  'Người gửi tự nhận hàng mình gửi',
  '409 OWN_REQUEST',
  outcome(await receive(driver, own, [[beer, 4]])),
)
check('Thủ kho hủy phiếu', '403', outcome(await cancel(keeper1, own)))
check('Quản lý nơi nhận hủy phiếu', '404 NOT_FOUND', outcome(await cancel(manager2, own)))
check('Quản lý nơi gửi hủy', '204', outcome(await cancel(manager1, own)))
check('Dầu ăn về lại đủ', [24, 24], await onHand(beer))
check('Nhận phiếu đã hủy', '409 TRANSFER_CLOSED', outcome(await receive(keeper2, own, [[beer, 4]])))

const race = id()
await must(send(keeper1, race, [[beer, 10]]))
const both = await Promise.all([receive(keeper2, race, [[beer, 10]]), cancel(manager1, race)])
check(
  'Nhận và hủy cùng lúc: một bên được',
  ['204', '409 TRANSFER_CLOSED'],
  both.map(outcome).sort(),
)
const after = await onHand(beer)
check('Tổng chai dầu hai nơi vẫn 48', 48, (after[0] ?? 0) + (after[1] ?? 0))
check(
  'Database: tổng sổ kho bằng tồn ở mọi nơi',
  '0',
  sql(`select count(*) from stock_level l where tenant_id = '${tenant}' and on_hand <>
    (select coalesce(sum(quantity), 0) from stock_entry e where e.tenant_id = l.tenant_id
      and e.store_id = l.store_id and e.stock_item_id = l.stock_item_id)`),
)
finish()

// Phần 27: hạn dùng (INV-4). Số mong đợi tính tay.
import { call, check, finish, id, must, openShop, outcome, type Person, sql } from './lib.ts'

const shop = await openShop('Cửa hàng Sữa Tươi')
const { tenant, owner, store: one, hire } = shop
const two = id()
const boss = (method: string, path: string, body?: unknown) =>
  must(call(owner, tenant, method, path, body))
await boss('PUT', `/stores/${two}`, { name: 'Chi nhánh 2' })
const keeper1 = await hire('WAREHOUSE', 'kho-1', [one])
const keeper2 = await hire('WAREHOUSE', 'kho-2', [two])
const manager = await hire('MANAGER', 'quan-ly', [one])
const driver = await hire('DRIVER', 'giao-hang', [one])

const [JUNE, JULY] = ['2027-06-01', '2027-07-01']
const milk = id()
const item = { name: 'Sữa tươi', unit: 'hộp', lowAt: 0, active: true }
await boss('PUT', `/stock-items/${milk}`, { ...item, tracksExpiry: true })

const document = (who: Person, key: string, body: object) =>
  call(who, tenant, 'PUT', `/stores/${one}/stock-documents/${key}`, body)
const line = (quantity: number, expiresOn: string | null = null) => ({
  stockItemId: milk,
  quantity,
  expiresOn,
})
const receipt = (quantity: number, on: string | null) => ({
  kind: 'RECEIPT',
  lines: [line(quantity, on)],
})
const issue = (quantity: number, reason: string) => ({
  kind: 'ISSUE',
  reason,
  lines: [line(quantity)],
})
const batches = (who: Person, store = one) =>
  must(call(who, tenant, 'GET', `/stores/${store}/stock-batches`))
type Batch = { id: string; expiresOn: string; left: number | null; name: string }
const left = async (who = owner, store = one) =>
  ((await batches(who, store)) as Batch[]).map((b) => [b.expiresOn, b.left])
const onHand = async () => (await boss('GET', `/stores/${one}/stock`))[0].onHand

const july = id()
await must(document(keeper1, july, receipt(20, JULY)))
await must(document(keeper1, id(), receipt(10, JUNE)))
check(
  'Gửi lại phiếu nhập do mạng',
  '200',
  outcome(await document(keeper1, july, receipt(20, JULY))),
)
check(
  'Cùng phiếu, khác ngày hết hạn',
  '409 DOCUMENT_REUSED',
  outcome(await document(keeper1, july, receipt(20, JUNE))),
)
const all = [
  [JUNE, 10],
  [JULY, 20],
]
check('Hai đợt, gần hết hạn đứng trước', all, await left())
const blind = (await batches(keeper1)) as Batch[]
check(
  'Thủ kho thấy tên, ngày; không thấy số',
  ['Sữa tươi', JUNE, null],
  [blind[0]?.name, blind[0]?.expiresOn, blind[0]?.left],
)
check(
  'Người giao hàng xem đợt hàng',
  '403',
  outcome(await call(driver, tenant, 'GET', `/stores/${one}/stock-batches`)),
)

await must(document(owner, id(), issue(12, 'INTERNAL_USE')))
check('Dùng 12: đợt đầu hết, đợt sau còn 18', [[JULY, 18]], await left())
await must(document(keeper1, id(), receipt(2, null)))
check('Nhập 2 không ghi hạn: các đợt không đổi', [[JULY, 18]], await left())

check(
  'Ghi hạn trên phiếu xuất',
  '400 VALIDATION_FAILED',
  outcome(await document(keeper1, id(), { ...issue(1, 'EXPIRED'), lines: [line(1, JUNE)] })),
)
check(
  'Gõ nhầm năm 0202',
  '400 VALIDATION_FAILED',
  outcome(await document(keeper1, id(), receipt(1, '0202-06-01'))),
)

const note = (who: Person, key: string, quantity: number, expiresOn: string) =>
  call(who, tenant, 'PUT', `/stores/${one}/stock-batches/${key}`, line(quantity, expiresOn))
await must(document(keeper1, id(), receipt(5, null)))
const noted = id()
check('Người giao hàng ghi hạn', '403', outcome(await note(driver, id(), 5, '2026-01-01')))
await must(note(keeper1, noted, 5, '2026-01-01'))
check(
  'Thủ kho ghi hạn hàng có sẵn, gửi hai lần',
  '204',
  outcome(await note(keeper1, noted, 5, '2026-01-01')),
)
const withOld = [
  ['2026-01-01', 5],
  [JULY, 18],
]
check('Hàng đã quá hạn đứng đầu', withOld, await left())

const spoiled = id()
await must(document(keeper1, spoiled, issue(5, 'EXPIRED')))
check('Khai hết hạn, chưa ai duyệt: chưa đổi gì', [25, withOld], [await onHand(), await left()])
check(
  'Thủ kho tự duyệt',
  '403',
  outcome(
    await call(keeper1, tenant, 'PUT', `/stores/${one}/stock-documents/${spoiled}/decision`, {
      approve: true,
    }),
  ),
)
await must(
  call(manager, tenant, 'PUT', `/stores/${one}/stock-documents/${spoiled}/decision`, {
    approve: true,
  }),
)
check('Quản lý duyệt: trừ kho, đợt quá hạn hết', [20, [[JULY, 18]]], [await onHand(), await left()])

const wrong = id()
await must(note(keeper1, wrong, 3, JUNE))
check(
  'Ghi 3 vừa thấy, 2 không rõ hạn: bớt 1 ở đợt sau',
  [
    [JUNE, 3],
    [JULY, 17],
  ],
  await left(),
)
const remove = (who: Person, store = one) =>
  call(who, tenant, 'PUT', `/stores/${store}/stock-batches/${wrong}/removal`)
check('Thủ kho bỏ đợt', '403', outcome(await remove(keeper1)))
check('Bỏ đợt qua cửa hàng khác', '404 NOT_FOUND', outcome(await remove(owner, two)))
await must(remove(manager))
check('Quản lý bỏ đợt ghi nhầm, bấm hai lần', '204', outcome(await remove(manager)))
check('Tồn không đổi', 20, await onHand())

const moved = id()
await must(
  call(keeper1, tenant, 'PUT', `/stores/${one}/stock-transfers/${moved}`, {
    toStoreId: two,
    lines: [{ stockItemId: milk, quantity: 8 }],
  }),
)
await must(
  call(keeper2, tenant, 'PUT', `/stores/${two}/stock-transfers/${moved}/receipt`, {
    lines: [line(7, JULY)],
  }),
)
check(
  'Chuyển 8, nhận 7 có ghi hạn',
  [[[JULY, 12]], [[JULY, 7]]],
  [await left(), await left(owner, two)],
)

const version = (await boss('GET', `/stores/${one}/stock`))[0].version
await boss('PUT', `/stock-items/${milk}`, { ...item, lowAt: 5, version })
check('Sửa mức nhắc bằng app cũ: vẫn theo dõi hạn', [[JULY, 12]], await left())
await boss('PUT', `/stock-items/${milk}`, {
  ...item,
  lowAt: 5,
  tracksExpiry: false,
  version: version + 1,
})
check('Tắt theo dõi: danh sách trống', [], await left())

const stranger = await openShop('Cửa hàng Khác')
check(
  'Nhân viên cửa hàng khác xem hạn dùng',
  '403',
  outcome(
    await call(
      await stranger.hire('MANAGER', 'nguoi-la'),
      tenant,
      'GET',
      `/stores/${one}/stock-batches`,
    ),
  ),
)
check(
  'Database: ghi và bỏ đợt đều có trong nhật ký, mỗi việc một dòng',
  ['STOCK_BATCH_NOTED:2', 'STOCK_BATCH_REMOVED:1'],
  sql(
    `select action || ':' || count(*) from audit_log where tenant_id = '${tenant}' and action like 'STOCK_BATCH_%' group by action order by action`,
  )
    .trim()
    .split('\n'),
)
finish()

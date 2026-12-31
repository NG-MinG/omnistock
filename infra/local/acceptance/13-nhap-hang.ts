// Phần 15: nhà cung cấp, đặt và nhận hàng, công nợ, giá vốn, lãi gộp (INV-5, CAT-5, RPT-2).
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Cửa hàng Nhập Hàng')
const { as, ids, hire, owner, tenant } = shop
const [managerP, keeperP, cashierP, driverP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('WAREHOUSE', 'thu-kho'),
  hire('CASHIER', 'thu-ngan'),
  hire('DRIVER', 'giao-hang'),
])
const [boss, manager, keeper, cashier, driver] = [
  as(owner),
  as(managerP),
  as(keeperP),
  as(cashierP),
  as(driverP),
]
type Who = typeof boss
const shared = (path: string, body: unknown) => call(owner, tenant, 'PUT', path, body)
const [beef, can, hoa] = [id(), id(), id()]
const item = (name: string, unit: string) => ({ name, unit, lowAt: 0, active: true })
await must(shared(`/stock-items/${beef}`, item('Hương liệu', 'g')))
await must(shared(`/stock-items/${can}`, item('Dầu ăn lon', 'lon')))
const supplier = { name: 'Đại lý cô Hoa', phone: '0903111222', active: true }
await must(shared(`/suppliers/${hoa}`, supplier))
await must(
  shared(`/recipes/${ids.soap}`, {
    target: 'ITEM',
    version: 0,
    otherCost: 3_000,
    lines: [{ stockItemId: beef, quantity: 100 }],
  }),
)

const debt = async () =>
  (await must(boss('GET', '/suppliers'))).find((s: { id: string }) => s.id === hoa).debt
const cost = async () =>
  (await must(boss('GET', '/stock'))).find((i: { id: string }) => i.id === beef).unitCost
const receive = (who: Who, quantity: number, more: object = {}, document = id()) =>
  who('PUT', `/stock-documents/${document}`, {
    kind: 'RECEIPT',
    supplierId: hoa,
    lines: [{ stockItemId: beef, quantity }],
    ...more,
  })
const bill = (who: Who, document: string, amount: number, more: object = {}, b = id()) =>
  who('PUT', `/stock-documents/${document}/bills/${b}`, {
    supplierId: hoa,
    lines: [{ stockItemId: beef, amount }],
    ...more,
  })
const paper = async (document: string, who: Who = boss) =>
  (await must(who('GET', '/stock-documents'))).find((d: { id: string }) => d.id === document)

// Đặt hàng, nhận thiếu, ghi giá.
const order = id()
const wanted = {
  supplierId: hoa,
  lines: [{ stockItemId: beef, quantity: 10_000, amount: 2_500_000 }],
}
await must(manager('PUT', `/purchase-orders/${order}`, wanted))
check(
  'Gửi lại đơn đặt do mạng',
  204,
  (await manager('PUT', `/purchase-orders/${order}`, wanted)).status,
)
check('Đặt hàng: chưa thành nợ', 0, await debt())
const [seen] = await must(keeper('GET', '/purchase-orders'))
check(
  'Thủ kho thấy đơn chờ, không thấy giá',
  ['OPEN', null, null],
  [seen.status, seen.total, seen.lines[0].amount],
)
const first = id()
await must(receive(keeper, 8_000, { purchaseOrderId: order }, first))
check('Đặt 10 kg nhận 8 kg: vẫn chưa nợ, chưa có giá vốn', [0, null], [await debt(), await cost()])
check(
  'Nhận đơn đó lần nữa',
  409,
  (await receive(manager, 2_000, { purchaseOrderId: order })).status,
)
check('Thủ kho ghi giá', '403', outcome(await bill(keeper, first, 2_000_000)))
check('Giá gợi ý theo số thực nhận', 2_000_000, (await paper(first)).lines[0].expectedAmount)
const firstBill = id()
await must(bill(manager, first, 2_000_000, {}, firstBill))
await must(bill(manager, first, 2_000_000, {}, firstBill))
check(
  'Ghi giá 2.000.000 (gửi đúp): nợ, giá vốn 250 đ/g',
  [2_000_000, 250_000],
  [await debt(), await cost()],
)

// Sửa giá: gõ thừa số 0 rồi sửa.
const second = id()
await must(receive(keeper, 8_000, {}, second))
const wrong = id()
await must(bill(manager, second, 24_000_000, {}, wrong))
check('Gõ thừa số 0: nợ 26.000.000', 26_000_000, await debt())
await must(bill(manager, second, 2_400_000, { replaces: wrong }))
check(
  'Sửa còn 2.400.000: nợ 4.400.000, giá vốn (250 + 300) / 2',
  [4_400_000, 275_000],
  [await debt(), await cost()],
)
check('Ghi giá đè lên bản đã cũ', 409, (await bill(boss, second, 1, { replaces: wrong })).status)

// Bán rồi giá mới tăng: phần đã bán giữ giá cũ.
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 3_000_000 }))
const sell = async (itemId: string, quantity: number) => {
  const takeaway = id()
  const { due } = await must(
    cashier('PUT', `/takeaways/${takeaway}`, { lines: [line(itemId, quantity)] }),
  )
  await must(cashier('PUT', `/orders/${takeaway}/payments/${id()}`, { amount: due, tendered: due }))
  await must(cashier('PUT', `/takeaways/${takeaway}/handed-over`))
  return (await must(cashier('GET', `/orders/${takeaway}`))).businessDate as string
}
const today = await sell(ids.soap, 10)
await sell(ids.oil, 2)
const margins = (who: Who = boss) => who('GET', `/margin-report?from=${today}&to=${today}`)
type Row = { itemId: string; portionCost: number; costNow: number; profit: number }
const phoRow = (r: { items: Row[] }) => r.items.find((i) => i.itemId === ids.soap) as Row
let report = await must(margins())
check(
  'Phở 100 g × 275 đ + 3.000 đ chi phí nhỏ = 30.500; 10 phần lãi 295.000',
  [30_500, 295_000],
  [phoRow(report).portionCost, phoRow(report).profit],
)
check(
  'Dầu ăn chưa có định lượng: 60.000 nằm riêng, không tính là lãi',
  [660_000, 60_000, 305_000, 295_000],
  [report.sales, report.unknownSales, report.cost, report.profit],
)
const dear = id()
await must(receive(keeper, 15_000, {}, dear))
await must(bill(manager, dear, 5_625_000))
report = await must(margins())
check(
  'Bò tăng lên 375 đ/g: bình quân 325, món đã bán giữ 30.500, bán lúc này 35.500',
  [325_000, 30_500, 35_500],
  [await cost(), phoRow(report).portionCost, phoRow(report).costNow],
)

// Trả hàng.
const back = id()
const giveBack = {
  kind: 'ISSUE',
  reason: 'RETURNED',
  supplierId: hoa,
  lines: [{ stockItemId: beef, quantity: 2_000 }],
}
await must(keeper('PUT', `/stock-documents/${back}`, giveBack))
check('Trả hàng chưa duyệt: chưa ghi giá được', 409, (await bill(manager, back, 750_000)).status)
await must(manager('PUT', `/stock-documents/${back}/decision`, { approve: true }))
await must(bill(manager, back, 750_000))
check(
  'Trả 2 kg giá 750.000: nợ còn 9.275.000, bình quân giữ nguyên',
  [9_275_000, 325_000],
  [await debt(), await cost()],
)

// Trả tiền.
const payOut = id()
const spend = { kind: 'PAY_OUT', amount: 1_000_000, reason: 'Trả tiền bò', supplierId: hoa }
await must(cashier('PUT', `/shifts/${shift}/movements/${payOut}`, spend))
check('Thu ngân chi két trả nhà cung cấp, chưa duyệt: nợ chưa giảm', 9_275_000, await debt())
const decide = (who: Who, m: string, approve: boolean) =>
  who('PUT', `/cash-movements/${m}/decision`, { approve })
const race = await Promise.all([decide(manager, payOut, true), decide(boss, payOut, true)])
check(
  'Quản lý và chủ cửa hàng duyệt cùng lúc',
  [204, 204],
  race.map((r) => r.status),
)
check('Nợ chỉ giảm một lần', 8_275_000, await debt())
const refused = id()
await must(cashier('PUT', `/shifts/${shift}/movements/${refused}`, spend))
await must(decide(manager, refused, false))
check('Từ chối phiếu chi: nợ giữ nguyên', 8_275_000, await debt())
const transfer = id()
const pay = (who: Who, amount: number, p = id()) =>
  who('PUT', `/suppliers/${hoa}/payments/${p}`, { method: 'TRANSFER', amount })
await must(pay(manager, 8_000_000, transfer))
await must(pay(manager, 8_000_000, transfer))
check('Chuyển khoản 8.000.000 (gửi đúp): còn 275.000', 275_000, await debt())
check('Cùng mã, khác số tiền', 409, (await pay(manager, 1, transfer)).status)
await must(pay(boss, 500_000))
check('Trả dư: thành trả trước 225.000', -225_000, await debt())
const adjust = (who: Who) =>
  who('PUT', `/suppliers/${hoa}/adjustments/${id()}`, { amount: 225_000, note: 'Đối chiếu sổ' })
check('Quản lý điều chỉnh nợ', '403', outcome(await adjust(manager)))
await must(adjust(boss))
const ledger = await must(boss('GET', `/suppliers/${hoa}/entries`))
check(
  'Chủ cửa hàng điều chỉnh: hết nợ, sổ đủ 9 dòng',
  [0, 9],
  [await debt(), ledger.entries.length],
)

// Người không được biết giá.
const blocked = await Promise.all(
  [keeper, cashier, driver].flatMap((who) => [
    margins(who),
    who('GET', `/suppliers/${hoa}/entries`),
    pay(who, 1_000),
  ]),
)
check(
  'Thủ kho, thu ngân, bếp mở lãi gộp, sổ nợ, ghi trả tiền',
  Array(9).fill(403),
  blocked.map((r) => r.status),
)
const names = await must(keeper('GET', '/suppliers'))
check(
  'Thủ kho chỉ thấy tên nhà cung cấp',
  [supplier.name, null, null],
  [names[0].name, names[0].phone, names[0].debt],
)
const stockSeen = await must(keeper('GET', '/stock'))
const paperSeen = await paper(first, keeper)
check(
  'Thủ kho không thấy giá vốn, giá phiếu',
  [null, null, null],
  [stockSeen[0].unitCost, paperSeen.total, paperSeen.lines[0].amount],
)
const other = await readyToSell('Cửa hàng Hàng Xóm')
check(
  'Cửa hàng khác mở sổ nợ của cửa hàng này',
  404,
  (await call(other.owner, other.tenant, 'GET', `${other.at}/suppliers/${hoa}/entries`)).status,
)
check(
  'Database: không cho sửa, xóa sổ nợ và giá đã ghi',
  'f|f|f|f',
  sql(
    `select ${['supplier_entry', 'supplier_bill'].flatMap((t) => ['UPDATE', 'DELETE'].map((p) => `has_table_privilege('omnistock_app', '${t}', '${p}')`)).join(', ')}`,
  ),
)
finish()

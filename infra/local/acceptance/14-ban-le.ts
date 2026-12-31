// Phần 16: hàng hóa, biến thể, mã vạch, bán tại quầy (CAT-1).
import { call, check, finish, id, line, must, openShop, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Bán Lẻ')
const { as, ids, tables, hire, owner, tenant } = shop
const [managerP, cashierP, waiterP, kitchenP, keeperP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('WAITER', 'phuc-vu'),
  hire('KITCHEN', 'bep'),
  hire('WAREHOUSE', 'thu-kho'),
])
const [boss, manager, cashier, waiter, kitchen, keeper] = [
  as(owner),
  as(managerP),
  as(cashierP),
  as(waiterP),
  as(kitchenP),
  as(keeperP),
]
type Who = typeof boss
const shared = (path: string, body: unknown, who = owner) => call(who, tenant, 'PUT', path, body)

// Áo 2 màu × 2 cỡ.
const shirt = id()
const variant = (color: string, size: string, price: number, ...barcodes: string[]) => ({
  id: id(),
  values: [color, size],
  price,
  barcodes,
  active: true,
})
const redM = variant('Đỏ', 'M', 150_000, '8930000000017')
const redL = variant('Đỏ', 'L', 160_000, 'AO-DO-L')
const blueM = variant('Xanh', 'M', 150_000)
const blueL = variant('Xanh', 'L', 160_000)
const product = (variants: object[], version: number | null = null, name = 'Áo thun') => ({
  categoryId: ids.food,
  name,
  unit: 'cái',
  position: 2,
  active: true,
  axes: ['Màu', 'Cỡ'],
  variants,
  version,
})
const save = (variants: object[], version: number | null = null, name?: string) =>
  shared(`/menu/products/${shirt}`, product(variants, version, name))
const menu = () => must(call(owner, tenant, 'GET', '/menu'))
const stock = async (who: Who = boss) => must(who('GET', '/stock'))
/** Tồn theo tên, vì mục kho tự tạo cùng tên với hàng. */
const left = async (name: string) =>
  (await stock()).find((i: { name: string }) => i.name === name)?.onHand ?? null

await must(save([redM, redL, blueM, blueL]))
await must(save([redM, redL, blueM, blueL]))
check(
  'Áo 2 màu × 2 cỡ (gửi đúp): đúng 4 hàng, giá từng loại',
  [
    ['Áo thun (Xanh, L)', 160_000],
    ['Áo thun (Xanh, M)', 150_000],
    ['Áo thun (Đỏ, L)', 160_000],
    ['Áo thun (Đỏ, M)', 150_000],
  ],
  (await menu()).items
    .filter((i: { name: string }) => i.name.startsWith('Áo'))
    .map((i: { name: string; price: number }) => [i.name, i.price])
    .sort(),
)
check('Kho tự có 4 mục cùng tên', 4, (await stock()).length)

// Lon và thùng 24.
const [can, box] = [id(), id()]
const goods = (name: string, price: number, more: object) => ({
  ...shop.item(name, price),
  goods: { unit: 'lon', barcodes: [], ...more },
})
await must(shared(`/menu/items/${can}`, goods('Bia lon', 15_000, { barcodes: ['8930000000024'] })))
await must(
  shared(
    `/menu/items/${box}`,
    goods('Bia thùng', 330_000, {
      unit: 'thùng',
      barcodes: ['8930000000031'],
      pack: { itemId: can, size: 24 },
    }),
  ),
)
check('Thùng không thành mục kho riêng', 5, (await stock()).length)
check(
  'Thùng của thùng',
  '409 NOT_PACKABLE',
  outcome(
    await shared(
      `/menu/items/${id()}`,
      goods('Kiện', 3_000_000, { unit: 'kiện', pack: { itemId: box, size: 10 } }),
    ),
  ),
)

// Mã vạch.
const taken = await shared(
  `/menu/items/${id()}`,
  goods('Nước suối', 10_000, { barcodes: ['8930000000017'] }),
)
check(
  'Trùng mã: từ chối và nêu tên hàng đang giữ',
  ['409 BARCODE_TAKEN', true],
  [outcome(taken), JSON.stringify(taken.body).includes('Áo thun (Đỏ, M)')],
)
const swap = [
  { ...redM, barcodes: redL.barcodes },
  { ...redL, barcodes: redM.barcodes },
  blueM,
  blueL,
]
await must(save(swap, 0))
check('Sửa bằng bản cũ', '409 EDIT_CONFLICT', outcome(await save([redM, redL, blueM, blueL], 0)))
await must(save([redM, redL, blueM, blueL], 1))
check(
  'Bỏ hẳn một loại khỏi danh sách',
  '409 VARIANT_MISSING',
  outcome(await save([redM, redL, blueM], 2)),
)
const race = await Promise.all(
  ['Khăn', 'Nón'].map((name) =>
    shared(`/menu/items/${id()}`, goods(name, 20_000, { barcodes: ['TRANH-1'] })),
  ),
)
check('Hai người cùng gắn một mã: một người được', [201, 409], race.map((r) => r.status).sort())
check(
  'Thủ kho quét: mã thùng là 24 lon, không kèm giá',
  [24, ['code', 'quantity', 'stockItemId']],
  await must(keeper('GET', '/stock-barcodes')).then((codes) => {
    const found = codes.find((c: { code: string }) => c.code === '8930000000031')
    return [found.quantity, Object.keys(found).sort()]
  }),
)

// Bán tại quầy.
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 200_000 }))
const sell = (who: Who, sale: string, lines: unknown[]) =>
  who('PUT', `/counter-sales/${sale}`, { lines })
const give = (who: Who, sale: string) => who('PUT', `/counter-sales/${sale}/handed-over`)
const pay = (sale: string, amount: number, tendered: number, payment = id()) =>
  cashier('PUT', `/orders/${sale}/payments/${payment}`, { amount, tendered })
const first = id()
const bought = [line(redM.id, 1), line(box, 1), line(can, 2)] // 150.000 + 330.000 + 2 × 15.000
const made = await must(sell(cashier, first, bought))
await must(sell(cashier, first, bought))
check('1 áo + 1 thùng + 2 lon (gửi đúp)', ['Quầy 1', 510_000], [made.label, made.total])
check('Giao khi chưa thu', '409 NOT_FULLY_PAID', outcome(await give(cashier, first)))
const payment = id()
await must(pay(first, 510_000, 600_000, payment))
await must(pay(first, 510_000, 600_000, payment))
await must(give(cashier, first))
check(
  'Thu và giao (đều gửi đúp): đơn xong, không còn nợ',
  ['COMPLETED', 0],
  await must(give(cashier, first)).then((o) => [o.status, o.due]),
)
check(
  'Kho trừ một lần: 1 áo, 24 + 2 = 26 lon',
  [-1, -26],
  [await left('Áo thun (Đỏ, M)'), await left('Bia lon')],
)
check(
  'Bán kèm phở ở quầy',
  '409 NEEDS_KITCHEN',
  outcome(await sell(cashier, id(), [line(can, 1), line(ids.pho, 1)])),
)
check('Đơn bị từ chối không trừ kho', -26, await left('Bia lon'))
check('Phục vụ bán ở quầy', '403', outcome(await sell(waiter, id(), [line(can, 1)])))

// Hàng hóa trong đơn bàn.
const { orderId } = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
const round = await must(
  waiter('PUT', `/orders/${orderId}/rounds/${id()}`, { lines: [line(can, 3)] }),
)
check(
  'Gọi 3 lon tại bàn: chờ giao ngay, bếp không thấy',
  ['READY', 0],
  [round.lines[0].status, (await must(kitchen('GET', '/kitchen'))).length],
)
const askCancel = async (lineId: string, quantity: number) => {
  const request = id()
  await must(
    waiter('PUT', `/order-lines/${lineId}/cancel-requests/${request}`, {
      quantity,
      reason: 'CUSTOMER_CHANGED',
    }),
  )
  return request
}
const decide = (who: Who, request: string) =>
  who('PUT', `/cancel-requests/${request}/decision`, { approve: true })
const request = await askCancel(round.lines[0].id, 1)
check('Bếp duyệt hủy lon bia', '409 NEEDS_MANAGER', outcome(await decide(kitchen, request)))
await must(decide(manager, request))
check('Quản lý duyệt: 1 lon về kho', -28, await left('Bia lon'))
const rest = (await must(waiter('GET', `/orders/${orderId}`))).lines.find(
  (l: { status: string }) => l.status === 'READY',
).id
await must(waiter('PUT', `/order-lines/${rest}/status`, { status: 'SERVED' }))
await must(decide(manager, await askCancel(rest, 1)))
check('Đưa khách rồi mới hủy: tính hao hụt, không về kho', -28, await left('Bia lon'))

// Đổi tên, tắt bán.
await must(save([redM, redL, blueM, { ...blueL, active: false }], 2, 'Áo phông'))
check('Đổi tên áo: kho đổi theo, tồn giữ nguyên', -1, await left('Áo phông (Đỏ, M)'))
check('Loại đã tắt không bán được', 409, (await sell(cashier, id(), [line(blueL.id, 1)])).status)
check(
  'Đơn cũ giữ tên lúc bán',
  true,
  (await must(cashier('GET', `/orders/${first}`))).lines.some(
    (l: { name: string }) => l.name === 'Áo thun (Đỏ, M)',
  ),
)

// Quyền và quán khác.
check(
  'Thu ngân sửa áo; thu ngân, phục vụ lấy bảng mã của kho',
  ['403', '403', '403'],
  [
    outcome(await shared(`/menu/products/${shirt}`, product([redM], 3), cashierP)),
    outcome(await cashier('GET', '/stock-barcodes')),
    outcome(await waiter('GET', '/stock-barcodes')),
  ],
)
const other = await openShop('Quán Bán Lẻ Khác')
const category = id()
await must(
  call(other.owner, other.tenant, 'PUT', `/menu/categories/${category}`, {
    name: 'Hàng',
    position: 1,
    active: true,
  }),
)
const theirs = await call(other.owner, other.tenant, 'PUT', `/menu/items/${id()}`, {
  ...goods('Áo khác', 99_000, { barcodes: ['8930000000017'] }),
  categoryId: category,
})
check(
  'Quán khác dùng cùng mã vạch: được, không thấy hàng của nhau',
  [201, 1],
  [theirs.status, (await must(call(other.owner, other.tenant, 'GET', '/menu'))).items.length],
)
finish()

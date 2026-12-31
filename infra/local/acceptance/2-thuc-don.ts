// Phần 2: thực đơn, giá chung, giá riêng, báo hết món (CAT-2, CAT-3, CAT-4).
import { call, check, finish, id, must, openShop, outcome } from './lib.ts'

const shop = await openShop('Quán Thực Đơn')
const { tenant, store: s1, owner } = shop
const s2 = id()
await must(call(owner, tenant, 'PUT', `/stores/${s2}`, { name: 'Chi nhánh 2' }))
const [manager, chief, cashier, waiter, kitchen] = await Promise.all([
  shop.hire('MANAGER', 'quan-ly-cn1'),
  shop.hire('MANAGER', 'quan-ly-ca-hai', [s1, s2]),
  shop.hire('CASHIER', 'thu-ngan'),
  shop.hire('WAITER', 'phuc-vu'),
  shop.hire('KITCHEN', 'bep'),
])
type Who = typeof owner
const put = (who: Who, path: string, body: unknown) => call(who, tenant, 'PUT', path, body)

const [drinks, food, size, topping, m, l, pearl, tea, pho] = Array.from({ length: 9 }, id) as [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
]
check(
  'Thêm nhóm "Đồ uống"',
  '201',
  outcome(
    await put(owner, `/menu/categories/${drinks}`, { name: 'Đồ uống', position: 2, active: true }),
  ),
)
check(
  'Thêm nhóm "Món chính", đứng trước',
  '201',
  outcome(
    await put(owner, `/menu/categories/${food}`, { name: 'Món chính', position: 1, active: true }),
  ),
)
const sizes = {
  name: 'Cỡ ly',
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: m, name: 'Vừa', price: 0 },
    { id: l, name: 'Lớn', price: 10_000 },
  ],
}
check(
  'Nhóm tùy chọn bắt buộc "Cỡ ly"',
  '201',
  outcome(await put(owner, `/menu/option-groups/${size}`, sizes)),
)
check(
  'Nhóm tùy chọn không bắt buộc "Topping"',
  '201',
  outcome(
    await put(owner, `/menu/option-groups/${topping}`, {
      name: 'Topping',
      minSelect: 0,
      maxSelect: 1,
      options: [{ id: pearl, name: 'Trân châu', price: 7_000 }],
    }),
  ),
)
const teaBody = {
  categoryId: drinks,
  name: 'Trà sữa',
  price: 35_000,
  position: 1,
  active: true,
  optionGroupIds: [size, topping],
}
const created = await put(owner, `/menu/items/${tea}`, teaBody)
check('Thêm "Trà sữa" 35.000đ', '201', outcome(created))
await must(
  put(owner, `/menu/items/${pho}`, {
    categoryId: food,
    name: 'Phở bò',
    price: 60_000,
    position: 1,
    active: true,
    optionGroupIds: [],
  }),
)
check(
  'Gửi lại y hệt',
  '200',
  outcome(await put(owner, `/menu/items/${tea}`, { ...teaBody, version: created.body.version })),
)

type Item = {
  id: string
  name: string
  price: number
  sharedPrice: number
  hasStorePrice: boolean
  soldOut: boolean
  soldOutByOptions: boolean
}
const menu = async (store = s1): Promise<{ name: string; items: Item[] }[]> =>
  (await must(call(owner, tenant, 'GET', `/stores/${store}/menu`))).categories
const item = async (itemId: string, store = s1) =>
  (await menu(store)).flatMap((c) => c.items).find((i) => i.id === itemId)
check(
  'Thực đơn đúng thứ tự',
  ['Món chính: Phở bò', 'Đồ uống: Trà sữa'],
  (await menu()).map((c) => `${c.name}: ${c.items.map((i) => i.name)}`),
)

for (const [what, price] of [
  ['Giá lẻ 35.000,5đ', 35_000.5],
  ['Giá âm', -1],
  ['Bỏ trống giá', null],
] as const) {
  check(
    what,
    '400',
    String((await put(owner, `/menu/items/${id()}`, { ...teaBody, price })).status),
  )
}
check(
  'Cho chọn tối đa 3 mà chỉ có 1 tùy chọn',
  '400',
  String(
    (
      await put(owner, `/menu/option-groups/${id()}`, {
        name: 'Topping',
        minSelect: 0,
        maxSelect: 3,
        options: [{ id: id(), name: 'Thạch', price: 5_000 }],
      })
    ).status,
  ),
)
check(
  'Bắt chọn 3 mà chỉ có 2 tùy chọn',
  '400',
  String(
    (
      await put(owner, `/menu/option-groups/${id()}`, {
        ...sizes,
        minSelect: 3,
        maxSelect: 3,
        options: sizes.options.map((o) => ({ ...o, id: id() })),
      })
    ).status,
  ),
)

const v1 = created.body.version
const raised = await put(owner, `/menu/items/${tea}`, { ...teaBody, price: 39_000, version: v1 })
check('Đổi giá chung 35.000 → 39.000đ', '200', outcome(raised))
const stale = await put(owner, `/menu/items/${tea}`, { ...teaBody, price: 20_000, version: v1 })
check('Người thứ hai lưu bằng bản cũ', 409, stale.status)
check('Giá sau lần lưu bị từ chối', 39_000, (await item(tea))?.price)

const storePrice = (who: Who, store: string, price: number | null) =>
  put(who, `/stores/${store}/menu/items/${tea}/price`, { price })
check(
  'Quản lý chi nhánh 1 đặt giá riêng 45.000đ',
  '204',
  outcome(await storePrice(manager, s1, 45_000)),
)
check(
  'Giá ở chi nhánh 1 / chi nhánh 2',
  [45_000, 39_000],
  [(await item(tea))?.price, (await item(tea, s2))?.price],
)
await must(
  put(owner, `/menu/items/${tea}`, { ...teaBody, price: 40_000, version: raised.body.version }),
)
check(
  'Đổi giá chung lên 40.000đ: giá hai chi nhánh',
  [45_000, 40_000],
  [(await item(tea))?.price, (await item(tea, s2))?.price],
)
await must(storePrice(manager, s1, null))
check('Bỏ giá riêng: quay về giá chung', 40_000, (await item(tea))?.price)
const history: { price: number | null; storeId?: string | null }[] = await must(
  call(owner, tenant, 'GET', `/menu/items/${tea}/prices`),
)
check(
  'Lịch sử giá, mới nhất trước',
  [null, 40_000, 45_000, 39_000, 35_000],
  history.map((h) => h.price ?? null),
)

const soldOut = (who: Who, path: string, value: boolean) =>
  put(who, `/stores/${s1}/menu/${path}/sold-out`, { soldOut: value })
check('Bếp báo hết phở ở chi nhánh 1', '204', outcome(await soldOut(kitchen, `items/${pho}`, true)))
check(
  'Phở hết ở chi nhánh 1 / 2',
  [true, false],
  [(await item(pho))?.soldOut, (await item(pho, s2))?.soldOut],
)
check('Thu ngân báo còn lại', '204', outcome(await soldOut(cashier, `items/${pho}`, false)))
await must(soldOut(kitchen, `options/${m}`, true))
check('Hết cỡ Vừa: trà sữa vẫn bán (còn cỡ Lớn)', false, (await item(tea))?.soldOut)
await must(soldOut(kitchen, `options/${l}`, true))
check('Hết cả hai cỡ: trà sữa tự hết', true, (await item(tea))?.soldOut)
await must(soldOut(kitchen, `options/${l}`, false))
check('Có lại cỡ Lớn: trà sữa tự bán lại', false, (await item(tea))?.soldOut)
await must(soldOut(kitchen, `options/${pearl}`, true))
check('Hết trân châu (không bắt buộc): trà sữa vẫn bán', false, (await item(tea))?.soldOut)

const editing = (who: Who) =>
  put(who, `/menu/categories/${id()}`, { name: 'Thử', position: 9, active: true })
check('Phục vụ báo hết món', '403', outcome(await soldOut(waiter, `items/${pho}`, true)))
check('Thu ngân đổi giá riêng', '403', outcome(await storePrice(cashier, s1, 1_000)))
check('Quản lý một chi nhánh sửa thực đơn chung', '403', outcome(await editing(manager)))
check('Quản lý phụ trách mọi chi nhánh sửa thực đơn chung', '201', outcome(await editing(chief)))
check(
  'Quản lý chi nhánh 1 đặt giá ở chi nhánh 2',
  '404 NOT_FOUND',
  outcome(await storePrice(manager, s2, 1_000)),
)

const rival = await openShop('Quán Khác')
check(
  'Quán khác đặt giá cho món này',
  '404 NOT_FOUND',
  outcome(
    await call(rival.owner, rival.tenant, 'PUT', `/stores/${rival.store}/menu/items/${tea}/price`, {
      price: 1,
    }),
  ),
)
check(
  'Quán khác thấy bao nhiêu món',
  0,
  (await must(call(rival.owner, rival.tenant, 'GET', '/menu'))).items?.length ?? -1,
)
finish()

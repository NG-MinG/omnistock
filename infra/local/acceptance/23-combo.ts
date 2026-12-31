// Phần 25: combo và hàng bán theo giờ (CAT-6). Số mong đợi tính tay.
import { randomBytes } from 'node:crypto'
import {
  call,
  check,
  finish,
  id,
  line,
  must,
  newPerson,
  OPEN_WEB,
  outcome,
  readyToSell,
  send,
} from './lib.ts'

const shop = await readyToSell('Cửa hàng Có Combo')
const { as, ids, item, owner, tenant, hire } = shop
const boss = as(owner)
const cashierPerson = await hire('CASHIER', 'thu-ngan')
const cashier = as(cashierPerson)
const second = as(await hire('CASHIER', 'thu-ngan-2'))
const stranger = await newPerson('nguoi-la')
const shared = (path: string, body: unknown, who = owner) => call(who, tenant, 'PUT', path, body)

// Nước rửa chén 200 g hương liệu, chi phí nhỏ 1.000. Coca là hàng hóa nên kho tự trừ một đổi một.
const [beef, coke, snack, combo] = [id(), id(), id(), id()]
await must(
  shared(`/stock-items/${beef}`, { name: 'Hương liệu', unit: 'g', lowAt: 0, active: true }),
)
await must(
  shared(`/recipes/${ids.soap}`, {
    target: 'ITEM',
    version: 0,
    otherCost: 1_000,
    lines: [{ stockItemId: beef, quantity: 200 }],
  }),
)
const goods = { unit: 'lon', barcodes: [] }
await must(shared(`/menu/items/${coke}`, { ...item('Coca', 15_000), goods }))
await must(shared(`/menu/items/${snack}`, { ...item('Bim bim', 10_000), goods }))
type Part = { itemId: string; quantity: number }
const comboOf = (name: string, price: number, parts: Part[], version?: number) => ({
  ...item(name, price),
  goods: null,
  parts,
  version,
})
const lunch = [
  { itemId: ids.soap, quantity: 1 },
  { itemId: coke, quantity: 2 },
]
const tryPart = async (parts: Part[], who = owner) =>
  outcome(await shared(`/menu/items/${id()}`, comboOf('Thử', 1_000, parts), who))

check('Thu ngân tạo combo', '403', await tryPart(lunch, cashierPerson))
check('Người ngoài cửa hàng tạo combo', '403', await tryPart(lunch, stranger))
check(
  'Chủ tạo Combo trưa: 1 chai nước rửa chén + 2 Coca, 79.000',
  '201',
  outcome(await shared(`/menu/items/${combo}`, comboOf('Combo trưa', 79_000, lunch))),
)
check(
  'Combo chỉ có một phần',
  '400 VALIDATION_FAILED',
  await tryPart([{ itemId: ids.soap, quantity: 1 }]),
)
check('Cho combo vào combo', '409 NOT_COMBO_PART', await tryPart([{ itemId: combo, quantity: 2 }]))

const onHand = async () => {
  const levels: { id: string; onHand: number }[] = await must(boss('GET', '/stock'))
  return [beef, coke].map((i) => levels.find((l) => l.id === i)?.onHand)
}
const takeaway = async (lines: unknown[], key = id()) => {
  await must(cashier('PUT', `/takeaways/${key}`, { lines }))
  return key
}
const view = (order: string) => must(cashier('GET', `/orders/${order}`))
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))

const order = await takeaway([line(combo, 2)])
const sold = await view(order)
check('Bán 2 combo: khách trả', 158_000, sold.total)
check('Kho trừ 400 g hương liệu, 4 lon', [-400, -4], await onHand())
check('Đơn ghi các hàng bên trong', ['Nước rửa chén', '2 × Coca'], sold.lines[0].options)

await must(
  shared(`/menu/items/${combo}`, comboOf('Combo trưa', 79_000, [{ itemId: coke, quantity: 6 }], 0)),
)
check(
  'Sửa combo thành 6 Coca: đơn cũ vẫn ghi',
  ['Nước rửa chén', '2 × Coca'],
  (await view(order)).lines[0].options,
)
const cancel = id()
await must(
  cashier('PUT', `/order-lines/${sold.lines[0].id}/cancel-requests/${cancel}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(boss('PUT', `/cancel-requests/${cancel}/decision`, { approve: true }))
check('Hủy 1 combo: trả kho đúng như lúc bán', [-200, -2], await onHand())
await must(shared(`/menu/items/${combo}`, comboOf('Combo trưa', 79_000, lunch, 1)))

const inMenu = async () => {
  const menu = await must(cashier('GET', '/menu'))
  const all = menu.categories.flatMap((c: { items: { id: string }[] }) => c.items)
  const { soldOut, soldOutPart } = all.find((i: { id: string }) => i.id === combo)
  return [soldOut, soldOutPart ?? null]
}
await must(second('PUT', `/menu/items/${coke}/sold-out`, { soldOut: true }))
check('Thu ngân thứ hai báo hết Coca: combo hết theo', [true, 'Coca'], await inMenu())
check(
  'Vẫn cố bán combo',
  '409 ITEMS_UNAVAILABLE',
  outcome(await cashier('PUT', `/takeaways/${id()}`, { lines: [line(combo, 1)] })),
)
await must(second('PUT', `/menu/items/${coke}/sold-out`, { soldOut: false }))
check('Có Coca lại: combo bán lại', [false, null], await inMenu())

const treats = id()
await must(
  shared(
    `/menu/items/${treats}`,
    comboOf('Combo vặt', 22_000, [
      { itemId: coke, quantity: 1 },
      { itemId: snack, quantity: 1 },
    ]),
  ),
)
const atCounter = async (what: string) =>
  outcome(await cashier('PUT', `/counter-sales/${id()}`, { lines: [line(what, 1)] }))
check(
  'Bán ở quầy: combo đồ ăn vặt / combo trưa',
  ['200', '200'],
  [await atCounter(treats), await atCounter(combo)],
)

// Giờ bán: một khung chưa tới, tính theo giờ Việt Nam lúc chạy.
const clock = (plusHours: number) =>
  new Date(Date.now() + plusHours * 3_600_000).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  })
const everyDay = [1, 2, 3, 4, 5, 6, 7]
let version = 0
const serve = async (hours: unknown) => {
  const body = { name: 'Món', position: 1, active: true, hours, version }
  const reply = await shared(`/menu/categories/${ids.group}`, body)
  if (reply.status < 300) version++
  return outcome(reply)
}
check(
  'Giờ 25:00 / từ bằng đến / không chọn ngày',
  ['400 VALIDATION_FAILED', '400 VALIDATION_FAILED', '400 VALIDATION_FAILED'],
  [
    await serve({ from: '25:00', to: '10:00', days: everyDay }),
    await serve({ from: '06:00', to: '06:00', days: everyDay }),
    await serve({ from: '06:00', to: '10:00', days: [] }),
  ],
)
const { code } = await must(call(owner, tenant, 'PUT', `${shop.at}/web-shop`, OPEN_WEB))
const phone = () => {
  const key = randomBytes(24).toString('base64url')
  return (method: string, path: string, body?: unknown) =>
    send({ 'X-Shop-Code': code, 'X-Guest-Key': key }, method, `/public${path}`, body)
}
const late = phone()
check('Đặt giờ bán chưa tới', '200', await serve({ from: clock(2), to: clock(3), days: everyDay }))
const seen = (await must(late('GET', '/shop/menu'))).categories[0]
check(
  'Khách thấy hàng, thấy giờ, chưa đặt được',
  [false, `${clock(2)}–${clock(3)}`],
  [seen.serving, seen.hours],
)
check(
  'Khách đặt ngoài giờ',
  '409 ITEMS_UNAVAILABLE',
  outcome(
    await late('PUT', `/shop/orders/${id()}`, {
      name: 'Khách',
      phone: '0901234567',
      total: 79_000,
      lines: [line(combo, 1)],
    }),
  ),
)
check(
  'Nhân viên bán ngoài giờ',
  '200',
  outcome(await cashier('PUT', `/takeaways/${id()}`, { lines: [line(combo, 1)] })),
)
await serve({ from: clock(-1), to: clock(1), days: everyDay })
check(
  'Đang trong giờ: khách đặt được',
  '200',
  outcome(
    await late('PUT', `/shop/orders/${id()}`, {
      name: 'Khách',
      phone: '0901234567',
      total: 79_000,
      lines: [line(combo, 1)],
    }),
  ),
)
finish()

// Phần 30: chia món về bếp, bar (DIN-3).
import { call, check, finish, id, line, must, outcome, readyToSell } from './lib.ts'

const shop = await readyToSell('Quán Có Bar')
const { as, tables, tenant, owner, hire } = shop
const shared = (who: typeof owner) => (method: string, path: string, body?: unknown) =>
  call(who, tenant, method, path, body)
const waiterPerson = await hire('WAITER', 'phuc-vu')
const kitchenPerson = await hire('KITCHEN', 'bep')
const boss = shared(owner)
const manager = shared(await hire('MANAGER', 'quan-ly'))
const waiter = as(waiterPerson)
const kitchen = as(kitchenPerson)

type Line = { name: string; station: string | null; quantity: number; orderLabel: string }
type Category = { id: string; version: number }
const group = async (name: string, station: string | null) => {
  const key = id()
  await must(boss('PUT', `/menu/categories/${key}`, { name, position: 1, active: true, station }))
  return key
}
const dish = async (categoryId: string, name: string, parts?: string[]) => {
  const key = id()
  const body = { categoryId, name, price: 30_000, position: 0, active: true, optionGroupIds: [] }
  await must(
    boss('PUT', `/menu/items/${key}`, {
      ...body,
      ...(parts && { parts: parts.map((itemId) => ({ itemId, quantity: 1 })) }),
    }),
  )
  return key
}
const move = async (who: typeof boss, categoryId: string, station: string | null) => {
  const { categories } = await must(boss('GET', '/menu', undefined))
  const now = categories.find((c: Category) => c.id === categoryId)
  return who('PUT', `/menu/categories/${categoryId}`, { ...now, station })
}
const stationOf = async (name: string) =>
  (await must(kitchen('GET', '/kitchen')))
    .filter((l: Line) => l.name === name)
    .map((l: Line) => l.station)

const hot = await group('Món nóng', 'Bếp')
const drinks = await group('Pha chế', '  Bar  ')
const misc = await group('Khác', null)
const rice = await dish(hot, 'Cơm rang')
const latte = await dish(drinks, 'Bạc xỉu')
const juice = await dish(drinks, 'Nước ép')
const fruit = await dish(misc, 'Trái cây')
const pair = await dish(misc, 'Đôi bạn', [latte, juice])
const lunch = await dish(misc, 'Cơm trưa', [rice, latte])

const { orderId } = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }))
const order = (items: string[], quantity = 1) =>
  must(
    waiter('PUT', `/orders/${orderId}/rounds/${id()}`, {
      lines: items.map((i) => line(i, quantity)),
    }),
  )
await order([rice, latte, fruit, pair, lunch])
check('Món nóng về Bếp', ['Bếp'], await stationOf('Cơm rang'))
check('Tên khu gõ thừa dấu cách vẫn là Bar', ['Bar'], await stationOf('Bạc xỉu'))
check('Nhóm chưa chia: khu nào cũng thấy', [null], await stationOf('Trái cây'))
check('Combo toàn đồ pha: về Bar', ['Bar'], await stationOf('Đôi bạn'))
check('Combo cơm và nước: khu nào cũng thấy', [null], await stationOf('Cơm trưa'))

check('Phục vụ đổi khu', '403', outcome(await move(shared(waiterPerson), drinks, 'Bếp')))
check('Bếp đổi khu', '403', outcome(await move(shared(kitchenPerson), drinks, 'Bếp')))
check(
  'Tên khu dài 31 chữ',
  '400 VALIDATION_FAILED',
  outcome(await move(boss, drinks, 'x'.repeat(31))),
)
await must(move(manager, drinks, 'Quầy pha'))
await order([juice])
check('Đổi tên khu: ly đã gửi ở lại Bar', ['Bar'], await stationOf('Bạc xỉu'))
check('Ly gọi sau về khu mới', ['Quầy pha'], await stationOf('Nước ép'))
await must(move(manager, drinks, null))
await order([juice])
check('Bỏ chia: ly sau hiện mọi khu', ['Quầy pha', null], await stationOf('Nước ép'))

const other = await readyToSell('Quán Bên Cạnh')
check(
  'Quán khác không thấy món của quán này',
  0,
  (await must(other.as(other.owner)('GET', '/kitchen'))).length,
)
finish()

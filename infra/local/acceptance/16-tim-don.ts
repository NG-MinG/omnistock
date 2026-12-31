// Phần 18: tìm đơn theo món, mã vạch (ORD-8).
import {
  call,
  check,
  closedBack,
  finish,
  id,
  line,
  must,
  openShop,
  outcome,
  readyToSell,
  sql,
} from './lib.ts'

const shop = await readyToSell('Cửa hàng Tìm Đơn')
const { as, ids, hire, owner, tenant } = shop
const [managerP, cashierP, sellerP, driverP, keeperP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('SELLER', 'ban-hang'),
  hire('DRIVER', 'giao-hang'),
  hire('WAREHOUSE', 'thu-kho'),
])
const [manager, cashier, seller, driver, keeper] = [
  as(managerP),
  as(cashierP),
  as(sellerP),
  as(driverP),
  as(keeperP),
]
const [black, white, can, box] = [id(), id(), id(), id()]
const save = (key: string, name: string, price: number, more: object, version?: number) =>
  must(
    call(owner, tenant, 'PUT', `/menu/items/${key}`, {
      ...shop.item(name, price),
      goods: { unit: 'cái', ...more },
      ...(version !== undefined && { version }),
    }),
  )
await save(black, 'Áo thun (Đen, L)', 160_000, { barcodes: ['AO-DEN-L'] })
await save(white, 'Áo thun (Trắng, L)', 160_000, { barcodes: ['AO-TRANG-L'] })
await save(can, 'Dầu ăn lon', 15_000, { barcodes: ['8930000000024'] })
await save(box, 'Dầu ăn thùng', 330_000, {
  barcodes: ['8930000000031'],
  pack: { itemId: can, size: 24 },
})
await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))
async function sell(total: number, ...lines: unknown[]) {
  const order = id()
  await must(cashier('PUT', `/counter-sales/${order}`, { lines }))
  const money = { amount: total, tendered: total }
  await must(cashier('PUT', `/orders/${order}/payments/${id()}`, money))
  await must(cashier('PUT', `/counter-sales/${order}/handed-over`))
  return order
}
const day = (back: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    Date.now() - (back * 24 + 4) * 3_600_000,
  )
type Who = typeof cashier
const search = (q: string, back = 30, who: Who = cashier) =>
  who('GET', `/orders/search?q=${encodeURIComponent(q)}&from=${day(back)}&to=${day(0)}`)
type Hit = { order: { label: string }; matched: { name: string; quantity: number }[] }
/** Nhãn đơn kèm món khớp. */
const hits = async (q: string, back?: number) =>
  ((await must(search(q, back))).orders as Hit[]).map(
    (h) => `${h.order.label}: ${h.matched.map((m) => `${m.quantity} ${m.name}`).join(' + ')}`,
  )

await sell(335_000, line(black, 2), line(can, 1)) // Quầy 1
await sell(160_000, line(white, 1)) // Quầy 2
await sell(330_000, line(box, 1)) // Quầy 3
const old = await sell(160_000, line(black, 1)) // Quầy 4
closedBack(old, 45)
// Đơn bán 45 ngày trước thì giờ mở cũng cũ; danh sách xếp theo giờ mở.
sql(`update sales_order set opened_at = opened_at - interval '45 days' where id = '${old}'`)

check(
  'Gõ "den ao" (không dấu, ngược thứ tự): đúng áo đen',
  ['Quầy 1: 2 Áo thun (Đen, L)'],
  await hits('den ao'),
)
check(
  'Gõ "áo l": cả hai màu, mới nhất trước',
  ['Quầy 2: 1 Áo thun (Trắng, L)', 'Quầy 1: 2 Áo thun (Đen, L)'],
  await hits('áo l'),
)
check('Gõ "áo m": không có cỡ đó', [], await hits('áo m'))
check('Quét mã lon: chỉ đơn mua lon', ['Quầy 1: 1 Dầu ăn lon'], await hits('8930000000024'))
check('Quét mã thùng: chỉ đơn mua thùng', ['Quầy 3: 1 Dầu ăn thùng'], await hits('8930000000031'))
check('Mã không của cửa hàng', [], await hits('8939999999999'))
check(
  'Tìm 90 ngày: thêm đơn bán 45 ngày trước',
  ['Quầy 1: 2 Áo thun (Đen, L)', 'Quầy 4: 1 Áo thun (Đen, L)'],
  await hits('AO-DEN-L', 90),
)
await save(black, 'Áo phông đen', 160_000, { barcodes: ['AO-DEN-L'] }, 0)
check(
  'Đổi tên áo rồi quét: vẫn ra đơn cũ, giữ tên lúc bán',
  ['Quầy 1: 2 Áo thun (Đen, L)'],
  await hits('AO-DEN-L'),
)

// Hàng đã hủy.
const away = id()
const pho = await must(seller('PUT', `/takeaways/${away}`, { lines: [line(ids.soap, 1)] }))
check('Đơn đang bán cũng ra', ['Mang đi 5: 1 Nước rửa chén'], await hits('rua chen'))
const cut = id()
await must(
  seller('PUT', `/order-lines/${pho.lines[0].id}/cancel-requests/${cut}`, {
    quantity: 1,
    reason: 'CUSTOMER_CHANGED',
  }),
)
await must(manager('PUT', `/cancel-requests/${cut}/decision`, { approve: true }))
check('Hàng đã hủy thì không ra', [], await hits('rua chen'))

check('Tìm quá 92 ngày', '409 BAD_PERIOD', outcome(await search('áo', 93)))
check('Gõ một chữ', 400, (await search('á')).status)
check(
  'Nhân viên bán hàng, bếp, thủ kho',
  ['403', '403', '403'],
  await Promise.all([seller, driver, keeper].map(async (w) => outcome(await search('áo', 30, w)))),
)
const other = await openShop('Cửa hàng Tìm Đơn Khác')
const theirs = `/orders/search?q=AO-DEN-L&from=${day(30)}&to=${day(0)}`
check(
  'Cửa hàng khác tìm ở cửa hàng này, rồi ở cửa hàng mình',
  [404, 0],
  [
    (await call(other.owner, other.tenant, 'GET', shop.at + theirs)).status,
    (await must(call(other.owner, other.tenant, 'GET', other.at + theirs))).orders.length,
  ],
)
finish()

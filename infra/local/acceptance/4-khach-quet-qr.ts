// Phần 4: khách quét QR gọi món (DIN-2).
import { randomBytes } from 'node:crypto'
import { check, finish, id, line, must, outcome, readyToSell, send } from './lib.ts'

const shop = await readyToSell('Quán QR')
const { as, ids, tables, hire } = shop
const [managerP, waiterP, kitchenP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('WAITER', 'phuc-vu'),
  hire('KITCHEN', 'bep'),
])
const [manager, waiter, kitchen] = [as(managerP), as(waiterP), as(kitchenP)]

const newCode = async (table: string, replaces?: string) =>
  (await must(manager('PUT', `/tables/${table}/qr-code`, { replaces: replaces ?? null })))
    .code as string
const [code1, code2] = [await newCode(tables[0]), await newCode(tables[1])]
/** Một điện thoại: khóa ngẫu nhiên của máy, kèm mã bàn đã quét. */
const phone =
  (key = randomBytes(24).toString('base64url')) =>
  (code: string) =>
  (method: string, path: string, body?: unknown) =>
    send({ 'X-Table-Code': code, 'X-Guest-Key': key }, method, `/public${path}`, body)
const [an, binh] = [phone(), phone()]
const order = (who: ReturnType<ReturnType<typeof phone>>, lines: unknown[], roundId = id()) =>
  who('PUT', `/rounds/${roundId}`, { lines })
const waiting = async () =>
  (await must(waiter('GET', '/guest-requests'))).rounds as {
    id: string
    tableName: string
    total: number
  }[]
const kitchenCount = async () => (await must(kitchen('GET', '/kitchen'))).length
const decide = (who: typeof waiter, round: string, approve: boolean) =>
  who('PUT', `/guest-rounds/${round}/decision`, { approve })
const floor = async (table: string) =>
  (await must(waiter('GET', '/floor'))).find((t: { id: string }) => t.id === table)

const seen = await an(code1)('GET', '/table')
check(
  'An quét mã Bàn 1, không cần đăng nhập',
  [200, 'Bàn 1', false],
  [seen.status, seen.body.tableName, seen.body.open],
)
check(
  'An thấy thực đơn, không thấy giá chung nội bộ',
  [3, false],
  await an(code1)('GET', '/menu').then((r) => [
    r.body.categories[0].items.length,
    JSON.stringify(r.body).includes('sharedPrice'),
  ]),
)

const r1 = id()
const first = await order(an(code1), [{ ...line(ids.pho, 2), price: 1 }], r1)
check(
  'An gọi 2 phở, tự gửi giá 1đ: lượt chờ',
  [200, 'WAITING', 120_000],
  [first.status, first.body.latestRound.state, first.body.latestRound.total],
)
check(
  'Bếp chưa thấy gì, bàn chưa mở',
  [0, null],
  [await kitchenCount(), (await floor(tables[0])).sessionId ?? null],
)
await order(an(code1), [line(ids.pho, 2)], r1)
check('Gửi lại do mạng: vẫn một lượt chờ', 1, (await waiting()).length)
check('Cùng mã lượt, khác món', 409, (await order(an(code1), [line(ids.beer, 9)], r1)).status)
check(
  'An gửi thêm lượt khi lượt đầu còn chờ',
  409,
  (await order(an(code1), [line(ids.beer, 1)])).status,
)
check('Bếp xác nhận lượt của khách', '403', outcome(await decide(kitchen, r1, true)))
const both = await Promise.all([decide(waiter, r1, true), decide(manager, r1, true)])
check(
  'Phục vụ và quản lý cùng bấm xác nhận',
  [[204, 204], 1],
  [both.map((r) => r.status), await kitchenCount()],
)
check('Bàn tự mở, tổng', 120_000, (await floor(tables[0])).total)
check('Đã xác nhận rồi mới từ chối', 409, (await decide(waiter, r1, false)).status)

const direct = await order(an(code1), [line(ids.beer, 2)])
check(
  'An gọi tiếp 2 bia: thẳng xuống bếp',
  ['ACCEPTED', 2, 180_000],
  [direct.body.latestRound.state, await kitchenCount(), direct.body.order.total],
)
const bySide = await order(binh(code1), [line(ids.tea, 1, [ids.medium])])
check('Bình cùng bàn gọi lần đầu: vẫn phải chờ', 'WAITING', bySide.body.latestRound.state)
check(
  'Bình chưa được xác nhận thì không thấy món, tiền của bàn',
  false,
  'order' in bySide.body && bySide.body.order !== null,
)
await must(decide(waiter, bySide.body.latestRound.id, false))
check(
  'Nhân viên từ chối: Bình thấy',
  'REJECTED',
  (await binh(code1)('GET', '/table')).body.latestRound.state,
)

const big = await order(an(code1), [line(ids.beer, 11)])
check(
  'An gọi 11 bia một lần (quá 10): chờ, không bị từ chối',
  'WAITING',
  big.body.latestRound.state,
)
await must(decide(waiter, big.body.latestRound.id, false))
const costly = await order(an(code1), [line(ids.pho, 10), line(ids.tea, 10, [ids.large])])
check(
  'Lượt 1.050.000đ (quá 1 triệu): chờ',
  ['WAITING', 1_050_000],
  [costly.body.latestRound.state, costly.body.latestRound.total],
)
await must(decide(waiter, costly.body.latestRound.id, false))

check('Khách bấm xin tính tiền', '200', outcome(await an(code1)('PUT', '/calls/BILL')))
await an(code1)('PUT', '/calls/BILL')
check(
  'Bấm hai lần: nhân viên thấy một lời gọi',
  1,
  (await must(waiter('GET', '/guest-requests'))).calls.length,
)

const session = (await floor(tables[0])).sessionId
await must(
  waiter('PUT', `/prints/${id()}`, {
    kind: 'BILL',
    documentId: (await must(waiter('GET', `/sessions/${session}`))).orderId,
  }),
)
const late = await order(an(code1), [line(ids.beer, 1)])
check('Sau khi in tạm tính, An gọi thêm: phải chờ', 'WAITING', late.body.latestRound.state)
await must(shop.as(shop.owner)('PUT', `/menu/items/${ids.beer}/sold-out`, { soldOut: true }))
const gone = await decide(waiter, late.body.latestRound.id, true)
check(
  'Bia hết trong lúc chờ: xác nhận bị từ chối, nêu tên món',
  [409, true],
  [gone.status, gone.body.detail.includes('Bia')],
)
await must(shop.as(shop.owner)('PUT', `/menu/items/${ids.beer}/sold-out`, { soldOut: false }))
await must(decide(waiter, late.body.latestRound.id, false))

await must(waiter('PUT', `/sessions/${session}/table`, { tableId: tables[2] }))
const moved = await an(code1)('GET', '/table')
check(
  'Chuyển sang Bàn 3: điện thoại An vẫn theo đúng đơn',
  ['Bàn 3', true, 180_000],
  [moved.body.tableName, moved.body.confirmed, moved.body.order?.total],
)

check('Gọi nhân viên ở bàn chưa mở', 409, (await binh(code2)('PUT', '/calls/STAFF')).status)
const fresh = await newCode(tables[1], code2)
check(
  'Quản lý đổi mã Bàn 2: mã cũ / mã mới',
  [404, 200],
  [(await binh(code2)('GET', '/table')).status, (await binh(fresh)('GET', '/table')).status],
)
const forged = `${fresh.slice(0, -4)}AAAA`
check(
  'Mã giả và mã đã đổi trả lời giống hệt nhau',
  true,
  JSON.stringify((await binh(forged)('GET', '/table')).body) ===
    JSON.stringify((await binh(code2)('GET', '/table')).body),
)
check(
  'Dùng mã bàn để đọc danh sách đơn của nhân viên',
  401,
  (await send({ 'X-Table-Code': fresh, 'X-Tenant-ID': shop.tenant }, 'GET', `${shop.at}/floor`))
    .status,
)
check(
  'Phục vụ đổi mã QR',
  '403',
  outcome(await waiter('PUT', `/tables/${tables[1]}/qr-code`, { replaces: fresh })),
)

const { orderId } = await must(waiter('GET', `/sessions/${session}`))
for (const l of (await must(waiter('GET', `/orders/${orderId}`))).lines)
  await must(waiter('PUT', `/order-lines/${l.id}/status`, { status: 'SERVED' }))
const boss = shop.as(shop.owner)
await must(boss('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))
await must(
  boss('PUT', `/orders/${orderId}/payments/${id()}`, { amount: 180_000, tendered: 200_000 }),
)
await must(waiter('PUT', `/sessions/${session}/closed`))
const after = await an(code1)('GET', '/table')
check(
  'Đóng bàn: điện thoại An mất quyền, không thấy đơn cũ',
  [false, false],
  [after.body.confirmed, !!after.body.order],
)
check(
  'An gọi tiếp sau khi về: lại phải chờ như khách mới',
  'WAITING',
  (await order(an(code1), [line(ids.beer, 1)])).body.latestRound.state,
)

finish()

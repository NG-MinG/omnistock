// Phần 3: mở bàn, gọi món, bếp, hủy món, chuyển bàn, đóng bàn (DIN-1, ORD-1, ORD-2).
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Quán Bán Bàn')
const { as, ids, tables, tenant, owner, hire } = shop
const [managerP, cashierP, waiterP, kitchenP] = await Promise.all([
  hire('MANAGER', 'quan-ly'),
  hire('CASHIER', 'thu-ngan'),
  hire('WAITER', 'phuc-vu'),
  hire('KITCHEN', 'bep'),
])
const [boss, manager, cashier, waiter, kitchen] = [
  owner,
  managerP,
  cashierP,
  waiterP,
  kitchenP,
].map(as) as ReturnType<typeof as>[] as [
  ReturnType<typeof as>,
  ReturnType<typeof as>,
  ReturnType<typeof as>,
  ReturnType<typeof as>,
  ReturnType<typeof as>,
]

const [a, b] = await Promise.all([
  waiter('PUT', `/sessions/${id()}`, { tableId: tables[0] }),
  cashier('PUT', `/sessions/${id()}`, { tableId: tables[0] }),
])
check(
  'Phục vụ và thu ngân cùng mở Bàn 1 một lúc',
  [200, 200, true],
  [a.status, b.status, a.body.id === b.body.id],
)
const session = a.body.id
const order = a.body.orderId
const view = () => must(cashier('GET', `/orders/${order}`))
const total = async () => (await view()).total
const round = (who: typeof waiter, lines: unknown[], roundId = id()) =>
  who('PUT', `/orders/${order}/rounds/${roundId}`, { lines })

const r1 = id()
const firstLines = [{ ...line(ids.pho, 2), price: 1 }, line(ids.tea, 1, [ids.large])]
check(
  'Gọi 2 phở 60.000 + 1 trà sữa cỡ lớn 45.000, máy khách tự gửi giá 1đ',
  '200',
  outcome(await round(waiter, firstLines, r1)),
)
check('Tổng = 2×60.000 + 45.000', 165_000, await total())
await round(waiter, firstLines, r1)
check('Mạng chập chờn, gửi lại đúng lượt đó', 165_000, await total())
check('Dùng lại mã lượt với món khác', 409, (await round(waiter, [line(ids.beer, 1)], r1)).status)
await must(round(waiter, [line(ids.beer, 3)]))
check('Gọi thêm 3 bia: 165.000 + 90.000', 255_000, await total())
await must(
  call(owner, tenant, 'PUT', `/menu/items/${ids.pho}`, {
    ...shop.item('Phở bò', 70_000),
    version: 0,
  }),
)
check('Quán tăng giá phở lên 70.000: bill cũ', 255_000, await total())
await must(round(waiter, [line(ids.pho, 1)]))
check('Gọi thêm 1 phở theo giá mới', 325_000, await total())

await must(
  call(owner, tenant, 'PUT', `${shop.at}/menu/items/${ids.beer}/sold-out`, { soldOut: true }),
)
const refused = await round(waiter, [line(ids.pho, 1), line(ids.beer, 1)])
check(
  'Lượt có món đã hết: từ chối cả lượt',
  [409, true, 325_000],
  [refused.status, refused.body.detail.includes('Bia'), await total()],
)
await must(
  call(owner, tenant, 'PUT', `${shop.at}/menu/items/${ids.beer}/sold-out`, { soldOut: false }),
)
const noSize = await round(waiter, [line(ids.tea, 1)])
check(
  'Trà sữa không chọn cỡ',
  [true, 325_000],
  [noSize.status >= 400 && noSize.status < 500, await total()],
)
check('Bếp gửi món', '403', outcome(await round(kitchen, [line(ids.pho, 1)])))

type Line = {
  id: string
  name: string
  quantity: number
  status: string
  wasted: boolean
  unitPrice: number
}
const find = async (name: string, status?: string): Promise<Line> =>
  (await view()).lines.find((l: Line) => l.name === name && (!status || l.status === status))
const status = (who: typeof waiter, lineId: string, value: string) =>
  who('PUT', `/order-lines/${lineId}/status`, { status: value })
check('Bếp thấy đủ 4 dòng món', 4, (await must(kitchen('GET', '/kitchen'))).length)
const pho = await find('Phở bò')
check('Phục vụ bấm "đang nấu" thay bếp', '403', outcome(await status(waiter, pho.id, 'PREPARING')))
check(
  'Bếp: đang nấu → xong',
  ['204', '204'],
  [
    outcome(await status(kitchen, pho.id, 'PREPARING')),
    outcome(await status(kitchen, pho.id, 'READY')),
  ],
)
const readyAt = async () =>
  (await must(kitchen('GET', '/kitchen'))).find((l: { id: string }) => l.id === pho.id)?.readyAt
const undo = (who: typeof waiter, at: string) =>
  who('PUT', `/order-lines/${pho.id}/ready-undo`, { readyAt: at })
const firstReady = await readyAt()
check('Phục vụ hoàn tác "Nấu xong"', '403', outcome(await undo(waiter, firstReady)))
check(
  'Bếp bấm nhầm, hoàn tác (gửi hai lần): món về đang nấu',
  ['204', '204', 'PREPARING'],
  [
    outcome(await undo(kitchen, firstReady)),
    outcome(await undo(kitchen, firstReady)),
    (await find('Phở bò')).status,
  ],
)
await must(status(kitchen, pho.id, 'READY'))
check(
  'Nấu xong lại rồi mới tới lệnh hoàn tác cũ: không lùi',
  ['409 LINE_CHANGED', 'READY'],
  [outcome(await undo(kitchen, firstReady)), (await find('Phở bò')).status],
)
const lastReady = await readyAt()
check('Phục vụ bưng ra', '204', outcome(await status(waiter, pho.id, 'SERVED')))
check('Hoàn tác món đã bưng ra', '409 LINE_CHANGED', outcome(await undo(kitchen, lastReady)))
check('Bếp lùi món đã bưng về đang nấu', 409, (await status(kitchen, pho.id, 'PREPARING')).status)

const ask = async (
  who: typeof waiter,
  lineId: string,
  quantity: number,
  reason = 'CUSTOMER_CHANGED',
) => {
  const request = id()
  const reply = await who('PUT', `/order-lines/${lineId}/cancel-requests/${request}`, {
    quantity,
    reason,
  })
  return { request, reply }
}
const decide = (who: typeof waiter, request: string, approve: boolean) =>
  who('PUT', `/cancel-requests/${request}/decision`, { approve })
const beer = await find('Bia')
check(
  'Xin hủy lý do "khác" mà không ghi rõ',
  400,
  (await ask(waiter, beer.id, 1, 'OTHER')).reply.status,
)
const c1 = await ask(waiter, beer.id, 1)
check('Phục vụ xin bớt 1 trong 3 bia', '204', outcome(c1.reply))
check('Chưa ai duyệt: tổng giữ nguyên', 325_000, await total())
check('Phục vụ tự duyệt', '403', outcome(await decide(waiter, c1.request, true)))
check('Thu ngân duyệt', '403', outcome(await decide(cashier, c1.request, true)))
check('Bếp xác nhận chưa nấu', '204', outcome(await decide(kitchen, c1.request, true)))
check(
  'Trừ đúng 1 bia, không tính hao hụt',
  [295_000, false],
  [await total(), (await find('Bia', 'VOIDED')).wasted],
)
check(
  'Bấm duyệt lần hai',
  [204, 295_000],
  [(await decide(kitchen, c1.request, true)).status, await total()],
)

const c2 = await ask(waiter, pho.id, 1, 'QUALITY')
check(
  'Xin bớt 1 phở đã bưng ra: bếp duyệt',
  '409 NEEDS_MANAGER',
  outcome(await decide(kitchen, c2.request, true)),
)
check('Quản lý duyệt', '204', outcome(await decide(manager, c2.request, true)))
check(
  'Trừ 60.000 (giá lúc gọi, không phải 70.000), ghi hao hụt',
  [235_000, true],
  [await total(), (await find('Phở bò', 'VOIDED')).wasted],
)
const tea = await find('Trà sữa')
const c3 = await ask(waiter, tea.id, 1)
await must(decide(manager, c3.request, false))
check('Quản lý từ chối hủy trà sữa: bill giữ nguyên', 235_000, await total())
check('Từ chối rồi đổi ý duyệt', 409, (await decide(manager, c3.request, true)).status)

check(
  'In tạm tính',
  '200',
  outcome(await cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: order })),
)
const c4 = await ask(waiter, (await find('Bia', 'SENT')).id, 1)
check(
  'Sau khi in, bếp hết quyền duyệt bia chưa làm',
  '409 NEEDS_MANAGER',
  outcome(await decide(kitchen, c4.request, true)),
)
await must(decide(manager, c4.request, true))
check('Quản lý duyệt: còn', 205_000, await total())
const c5 = await ask(manager, (await find('Bia', 'SENT')).id, 1)
check('Quản lý tự xin tự duyệt', 409, (await decide(manager, c5.request, true)).status)
await must(decide(boss, c5.request, false))

let bothWon = 0
let neither = 0
await must(cashier('PUT', `/sessions/${id()}`, { tableId: tables[2] })).then(async (s) => {
  for (let i = 0; i < 20; i++) {
    const v = await must(
      waiter('PUT', `/orders/${s.orderId}/rounds/${id()}`, { lines: [line(ids.beer, 1)] }),
    )
    const target = v.lines.at(-1) as Line
    const { request } = await ask(waiter, target.id, 1)
    const [cancel, cook] = await Promise.all([
      decide(kitchen, request, true),
      status(kitchen, target.id, 'PREPARING'),
    ])
    if (cancel.status === 204 && cook.status === 204) bothWon++
    if (cancel.status !== 204 && cook.status !== 204) neither++
  }
})
check(
  '20 lần bếp vừa bấm hủy vừa bấm nấu cùng lúc: cả hai cùng thắng / cùng thua',
  [0, 0],
  [bothWon, neither],
)

const second = await must(waiter('PUT', `/sessions/${id()}`, { tableId: tables[1] }))
const move = (tableId: string) => waiter('PUT', `/sessions/${session}/table`, { tableId })
check('Chuyển sang bàn đang có khách', 409, (await move(tables[1])).status)
check(
  'Bàn mở nhầm, không gọi gì: đóng được, đơn thành đã hủy',
  [200, 'CANCELLED'],
  [
    (await waiter('PUT', `/sessions/${second.id}/closed`)).status,
    (await must(cashier('GET', `/orders/${second.orderId}`))).status,
  ],
)
const before = (await view()).lines.length
check('Chuyển sang Bàn 2 vừa trống', '200', outcome(await move(tables[1])))
check('Món và tiền sau khi chuyển', [before, 205_000], [(await view()).lines.length, await total()])

// Quán này bắt ghi đã mang ra (TEN-12, mức chặt); mặc định thì không.
await must(
  call(owner, tenant, 'PUT', '/settings', {
    storeId: null,
    changes: [{ name: 'SERVE_FIRST', value: 1 }],
  }),
)
const close = () => waiter('PUT', `/sessions/${session}/closed`)
check('Đóng bàn khi còn món chưa bưng', 409, (await close()).status)
for (const l of (await view()).lines as Line[])
  if (l.status === 'SENT') await must(status(waiter, l.id, 'SERVED'))
check('Bưng hết nhưng chưa trả tiền', 409, (await close()).status)
const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 0 }))
await must(
  cashier('PUT', `/orders/${order}/payments/${id()}`, { amount: 205_000, tendered: 205_000 }),
)
check(
  'Thu đủ 205.000: đóng được, đơn hoàn tất',
  [200, 'COMPLETED'],
  [(await close()).status, (await view()).status],
)
check('Gọi thêm vào đơn đã đóng', 409, (await round(waiter, [line(ids.pho, 1)])).status)

const rival = await readyToSell('Quán Khác')
check(
  'Quán khác đọc đơn này',
  '404 NOT_FOUND',
  outcome(await rival.as(rival.owner)('GET', `/orders/${order}`)),
)
const lines = (await view()).lines as Line[]
check(
  'Tổng đơn = cộng tay các dòng chưa hủy',
  205_000,
  lines.filter((l) => l.status !== 'VOIDED').reduce((n, l) => n + l.unitPrice * l.quantity, 0),
)
check('Dòng nhật ký sai chuỗi băm', '0', sql('select count(*) from audit_verify()'))
finish()

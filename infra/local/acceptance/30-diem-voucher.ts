// Phần 34: tích điểm, hạng khách, voucher (CRM-2). Số mong đợi tính tay.
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Cửa hàng Tích Điểm')
const { as, ids, owner, hire, tenant } = shop
const [managerIs, cashierIs, sellerIs] = [
  await hire('MANAGER', 'quan-ly'),
  await hire('CASHIER', 'thu-ngan'),
  await hire('SELLER', 'ban-hang'),
]
const manager = as(managerIs)
const cashier = as(cashierIs)
const all = (who: typeof owner) => (method: string, path: string, body?: unknown) =>
  call(who, tenant, method, path, body)

await must(cashier('PUT', `/shifts/${id()}`, { drawerId: shop.drawer, openingCash: 0 }))

// Mức mặc định của phần giới hạn, không thử ở đây.
const LIMITS = { minBill: 0, maxPoints: null, minUse: 1000, maxUsePercent: 100 }
const law = (enabled: boolean, version: number | null = null) => ({
  enabled,
  months: 12,
  tiers: [
    { name: 'Thành viên', minSpent: 0, permille: 50 },
    { name: 'Vàng', minSpent: 500_000, permille: 100 },
  ],
  rates: [],
  boosts: [],
  limits: LIMITS,
  version,
})
check(
  'Quản lý đổi luật tích điểm',
  '403',
  outcome(await all(managerIs)('PUT', '/loyalty/program', law(true))),
)
await must(all(owner)('PUT', '/loyalty/program', law(true)))

const lan = id()
await must(
  all(cashierIs)('PUT', `/customers/${lan}/enrolment`, { name: 'Chị Lan', phone: '0901 234 567' }),
)
check(
  'Thu ngân thêm khách trùng số',
  '409 PHONE_TAKEN',
  outcome(
    await all(cashierIs)('PUT', `/customers/${id()}/enrolment`, {
      name: 'Người khác',
      phone: '0901234567',
    }),
  ),
)

/** Phở 60.000, bán mang đi. */
const bill = async (pho: number, customer: string | null = lan): Promise<string> => {
  const order = id()
  await must(cashier('PUT', `/takeaways/${order}`, { lines: [line(ids.soap, pho)] }))
  if (customer) {
    await must(cashier('PUT', `/orders/${order}/member`, { customerId: customer }))
  }
  return order
}
const view = (order: string) => must(cashier('GET', `/orders/${order}`))
const close = async (order: string) => {
  const { due } = await view(order)
  if (due > 0) {
    await must(
      cashier('PUT', `/orders/${order}/payments/${id()}`, {
        amount: due,
        roundedOff: 0,
        tendered: due,
      }),
    )
  }
  await must(cashier('PUT', `/takeaways/${order}/handed-over`))
}
const ledger = () => must(all(managerIs)('GET', `/loyalty/members/${lan}`))
const points = async () => (await ledger()).standing.points
const use = (order: string, amount: number, phone = '0901234567', key = id()) =>
  cashier('PUT', `/orders/${order}/points/${key}`, { points: amount, phone })
const apply = (order: string, code: string, key = id(), who = cashier) =>
  who('PUT', `/orders/${order}/vouchers/${key}`, { code })

const one = await bill(5)
check(
  'Nhân viên bán hàng xem khách của bill',
  '403',
  outcome(await as(sellerIs)('GET', `/orders/${one}/member`)),
)
const seen = await must(cashier('GET', `/orders/${one}/member`))
check('Bill 300.000: báo trước sẽ tích 15.000', 15_000, seen.member.earning)
check('Thu ngân chỉ thấy 3 số cuối', '•••567', seen.member.phone)
await close(one)
check('Đóng bill: có 15.000 điểm', 15_000, await points())
await cashier('PUT', `/takeaways/${one}/handed-over`)
check('Bấm giao lần nữa: không tích thêm', 15_000, await points())

const two = await bill(5)
check('Dùng 16.000 khi có 15.000', '409 NOT_ENOUGH_POINTS', outcome(await use(two, 16_000)))
check('Sai số điện thoại', '409 PHONE_MISMATCH', outcome(await use(two, 10_000, '0901234568')))
const key = id()
await must(use(two, 10_000, '0901234567', key))
check('Bấm lại: không trừ hai lần', '200', outcome(await use(two, 10_000, '0901234567', key)))
check('Bill 300.000 trừ 10.000', 290_000, (await view(two)).total)
check(
  'Đang dùng điểm thì không đổi được khách',
  '409 BENEFIT_IN_USE',
  outcome(await cashier('PUT', `/orders/${two}/member`, { customerId: null })),
)
await close(two)
// 15.000 − 10.000 + 5% của 290.000
check('Còn 19.500 điểm', 19_500, await points())
const { standing } = await ledger()
check('Đã mua 590.000: lên hạng Vàng', ['Vàng', 590_000], [standing.tier.name, standing.spent])

const today = sql(`select ((now() at time zone 'Asia/Ho_Chi_Minh') - interval '4 hours')::date`)
const voucher = (over: object) => ({
  code: 'TET10',
  name: 'Tết',
  percent: 10,
  amount: 30_000,
  minSubtotal: 200_000,
  startsOn: today,
  endsOn: today,
  maxUses: 2,
  oncePerCustomer: true,
  ...over,
})
check(
  'Quản lý tạo voucher',
  '403',
  outcome(await all(managerIs)('PUT', `/vouchers/${id()}`, voucher({}))),
)
const tet = id()
await must(all(owner)('PUT', `/vouchers/${tet}`, voucher({})))
check(
  'Trùng mã đang chạy',
  '409 CODE_TAKEN',
  outcome(await all(owner)('PUT', `/vouchers/${id()}`, voucher({}))),
)

const small = await bill(3)
check('Đơn 180.000, cần từ 200.000', '409 VOUCHER_MINIMUM', outcome(await apply(small, 'TET10')))
const nobody = await bill(4, null)
check('Bill chưa có khách', '409 MEMBER_NEEDED', outcome(await apply(nobody, 'TET10')))
check('Mã không có', '409 VOUCHER_UNKNOWN', outcome(await apply(nobody, 'KHONGCO')))

const three = await bill(10)
await must(apply(three, 'TET10'))
check('Bill 600.000 giảm 10%, tối đa 30.000', 570_000, (await view(three)).total)
check('Áp lại voucher trên cùng bill', '409 VOUCHER_USED', outcome(await apply(three, 'TET10')))
check(
  'Giảm tay thêm trên bill có voucher',
  '409 DISCOUNT_EXISTS',
  outcome(
    await cashier('PUT', `/orders/${three}/discounts/${id()}`, {
      percent: 1,
      reason: 'REGULAR_CUSTOMER',
    }),
  ),
)
await must(use(three, 19_000))
check('Dùng thêm 19.000 điểm sau voucher', 551_000, (await view(three)).total)
await close(three)
// 19.500 − 19.000 + 10% của 551.000
check('Hạng Vàng tích 10%: còn 55.600', 55_600, await points())

const four = await bill(4)
check('Khách dùng lại voucher', '409 VOUCHER_USED', outcome(await apply(four, 'TET10')))

// Bill thứ tư trong ngày của cùng một khách.
await must(cashier('PUT', `/prints/${id()}`, { kind: 'BILL', documentId: four }))
const asked = id()
const waiting = await must(use(four, 5_000, '0901234567', asked))
check(
  'Đã in tạm tính: chờ duyệt, tổng chưa đổi',
  [true, 240_000],
  [waiting.waiting, (await view(four)).total],
)
check('Điểm giữ chỗ trong lúc chờ', 50_600, await points())
await must(manager('PUT', `/discounts/${asked}/decision`, { approve: false }))
check('Không duyệt: điểm trở lại', 55_600, await points())
await close(four)

const alerts = await must(as(owner)('GET', '/risk-alerts'))
const often = alerts.find((a: { rule: string }) => a.rule === 'POINTS_OFTEN')
check('Tích từ 3 bill một ngày: có cảnh báo', ['Chị Lan', 4], [often?.customer, often?.hits])

check(
  'Quản lý cộng điểm tay',
  '403',
  outcome(
    await all(managerIs)('PUT', `/loyalty/members/${lan}/adjustments/${id()}`, {
      points: 5_000,
      note: 'Thẻ cũ',
    }),
  ),
)
const [listed] = await must(all(managerIs)('GET', '/vouchers'))
check('Voucher: 1 lượt, đã giảm 30.000', [1, 30_000], [listed.uses, listed.discounted])
await must(all(managerIs)('PUT', `/vouchers/${tet}/stopped`))
check('Đã dừng thì không áp được', '409 VOUCHER_UNKNOWN', outcome(await apply(nobody, 'TET10')))

const total = Number(sql(`select sum(points) from point_entry where tenant_id = '${tenant}'`))
check('Tổng sổ điểm trong database khớp số dư', await points(), total)
finish()

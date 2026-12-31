// Phần 33: hồ sơ khách và khách nợ (CRM-1, PAY-5). Số mong đợi tính tay.
import { call, check, finish, id, line, must, outcome, readyToSell, sql } from './lib.ts'

const shop = await readyToSell('Quán Khách Quen')
const { as, ids, tables, owner, hire, tenant } = shop
const managerIs = await hire('MANAGER', 'quan-ly')
const cashierIs = await hire('CASHIER', 'thu-ngan')
const waiterIs = await hire('WAITER', 'phuc-vu')
const manager = as(managerIs)
const cashier = as(cashierIs)
const all = (who: typeof owner) => (method: string, path: string, body?: unknown) =>
  call(who, tenant, method, `/customers${path}`, body)

const shift = id()
await must(cashier('PUT', `/shifts/${shift}`, { drawerId: shop.drawer, openingCash: 500_000 }))

const hung = id()
const profile = (creditLimit: number, version: number | null = null) => ({
  name: 'Chú Hùng',
  phone: '0901 234 567',
  marketing: false,
  creditLimit,
  creditDays: 30,
  version,
})
check('Thu ngân thêm khách', '403', outcome(await all(cashierIs)('PUT', `/${hung}`, profile(0))))
await must(all(managerIs)('PUT', `/${hung}`, profile(300_000)))
check(
  'Khách khác trùng số điện thoại',
  '409 PHONE_TAKEN',
  outcome(await all(managerIs)('PUT', `/${id()}`, { ...profile(0), name: 'Người khác' })),
)

const find = (who: typeof owner, query: string) => all(who)('POST', '/lookup', { query })
const [seen] = await must(find(cashierIs, 'hung'))
check('Thu ngân tìm "hung": số bị che', ['Chú Hùng', '•••567'], [seen.name, seen.phone])
check('Tìm 2 ký tự', '400 SEARCH_TOO_SHORT', outcome(await find(cashierIs, 'hu')))
check(
  'Thu ngân xem cả danh sách',
  '403',
  outcome(await all(cashierIs)('POST', '/search', { query: '' })),
)
check('Phục vụ tìm khách', '403', outcome(await find(waiterIs, 'hung')))

/** Phở 60.000. */
const bill = async (table: string, pho: number): Promise<string> => {
  const { orderId } = await must(cashier('PUT', `/sessions/${id()}`, { tableId: table }))
  await must(cashier('PUT', `/orders/${orderId}/rounds/${id()}`, { lines: [line(ids.pho, pho)] }))
  return orderId
}
const credit = (order: string, amount: number, key = id(), who = cashier) =>
  who('PUT', `/orders/${order}/credits/${key}`, { customerId: hung, amount })
const collect = (amount: number, key = id()) =>
  cashier('PUT', `/shifts/${shift}/debt-payments/${key}`, { customerId: hung, amount })
const debt = async () => (await must(all(managerIs)('GET', `/${hung}/ledger`))).customer.debt
const due = async (order: string) => (await must(cashier('GET', `/orders/${order}`))).due

// Bill một 180.000: ghi nợ hết.
const one = await bill(tables[0], 3)
const first = id()
await must(credit(one, 180_000, first))
check('Bấm lại: không ghi thêm', '204', outcome(await credit(one, 180_000, first)))
check('Bill đủ tiền, nợ 180.000', [0, 180_000], [await due(one), await debt()])

// Bill hai 240.000: chỉ còn được nợ 120.000.
const two = await bill(tables[1], 4)
check('Ghi nợ 120.001 khi còn 120.000', '409 CREDIT_LIMIT', outcome(await credit(two, 120_001)))
await must(credit(two, 120_000))
await must(
  cashier('PUT', `/orders/${two}/payments/${id()}`, {
    amount: 120_000,
    roundedOff: 0,
    tendered: 150_000,
  }),
)
check('Nửa nợ nửa tiền mặt: bill đủ, nợ 300.000', [0, 300_000], [await due(two), await debt()])

check('Thu nợ quá số đang nợ', '409 DEBT_OVERPAID', outcome(await collect(300_001)))
const paid = id()
await must(collect(200_000, paid))
check('Thu nợ bấm hai lần: một lần', '200', outcome(await collect(200_000, paid)))
check('Trả 200.000: còn nợ 100.000', 100_000, await debt())

// Khoản cũ nhất còn lại là bill hai; lùi sổ 31 ngày thì quá hạn 30 ngày.
sql(`update customer_entry set business_date = business_date - 31 where customer_id = '${hung}'`)
const three = await bill(tables[2], 1)
check('Quá hạn: thu ngân ghi thêm', '409 CREDIT_OVERDUE', outcome(await credit(three, 60_000)))
const owing = await must(all(managerIs)('GET', '/owing'))
check(
  'Danh sách nợ báo quá hạn',
  [['Chú Hùng', 100_000, true]],
  owing.customers.map((c: { name: string; debt: number; overdue: boolean }) => [
    c.name,
    c.debt,
    c.overdue,
  ]),
)

// Hoàn hết bill một (180.000, đều là nợ): còn nợ 100.000 nên trừ 100.000, 80.000 ra tiền mặt.
const refund = id()
await must(
  cashier('PUT', `/payments/${first}/refunds/${refund}`, { amount: 180_000, reason: 'Món hỏng' }),
)
const waiting = await must(manager('GET', '/cash-approvals'))
const asked = waiting.find((w: { id: string }) => w.id === refund)
check('Quản lý thấy phần trừ nợ', 100_000, asked.toDebt)
check('Quản lý thấy tiền mặt sẽ ra két', 80_000, asked.amount)
await must(manager('PUT', `/refunds/${refund}/decision`, { approve: true }))
check('Hoàn xong: hết nợ', 0, await debt())

const adjust = (who: typeof owner, amount: number, key = id()) =>
  all(who)('PUT', `/${hung}/adjustments/${key}`, {
    storeId: shop.store,
    amount,
    note: 'Nợ cũ trong sổ tay',
  })
check('Quản lý điều chỉnh nợ', '403', outcome(await adjust(managerIs, 50_000)))
await must(adjust(owner, 50_000))
check(
  'Còn nợ thì chưa xóa được',
  '409 CUSTOMER_OWES',
  outcome(await all(owner)('PUT', `/${hung}/erasure`)),
)
await must(collect(50_000))
const { entries } = await must(all(managerIs)('GET', `/${hung}/ledger`))
check(
  'Sổ nợ, mới nhất trước',
  [-50_000, 50_000, -100_000, -200_000, 120_000, 180_000],
  entries.map((e: { amount: number }) => e.amount),
)

// 500.000 + tiền mặt 120.000 + thu nợ 250.000 − hoàn 80.000
const closed = await must(cashier('PUT', `/shifts/${shift}/count`, { countedCash: 790_000 }))
const { expected, difference, onCredit, debtPaid } = closed.result
check('Ca phải có 790.000, đếm đúng thì khớp', [790_000, 0], [expected, difference])
check('Ghi nợ trong ca 300.000, thu nợ 250.000', [300_000, 250_000], [onCredit, debtPaid])

check(
  'Quản lý xóa thông tin khách',
  '403',
  outcome(await all(managerIs)('PUT', `/${hung}/erasure`)),
)
await must(all(owner)('PUT', `/${hung}/erasure`))
check('Xóa xong: tìm không ra', [], await must(find(cashierIs, 'hung')))
check(
  'Không còn tên, số ở hồ sơ và nhật ký',
  '0',
  sql(
    `select (select count(*) from customer where tenant_id = '${tenant}' and (phone is not null or name ilike '%Hùng%')) + (select count(*) from audit_log where tenant_id = '${tenant}' and (payload::text ilike '%Hùng%' or payload::text like '%901234567%'))`,
  ),
)
finish()

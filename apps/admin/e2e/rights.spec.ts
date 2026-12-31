import { randomUUID } from 'node:crypto'
import { duties } from '../src/features/people/rights'
import { API, changeRole, expect, hire, openForSale, test, tokenOf } from './support'

const ROLES = ['OWNER', 'MANAGER', 'CASHIER', 'WAITER', 'KITCHEN', 'WAREHOUSE', 'DRIVER'] as const
type Probe = [method: string, path: string, body?: unknown]

/**
 * Bảng phân quyền trên màn hình phải đúng với quyền thật: mỗi việc gọi API bằng cả bảy vai trò.
 * Mã đơn, mã phiếu là mã không có thật, nên người có quyền nhận 404, người không có quyền nhận 403.
 */
test('bảng phân quyền đúng với quyền thật ở máy chủ', async () => {
  test.setTimeout(180_000)
  const shop = await openForSale('Quán Phân Quyền')
  await hire(shop, 'MANAGER')
  const [owner, staff] = await Promise.all([tokenOf('chu.quan'), tokenOf('thu.ngan')])
  const wrong: string[] = []
  const all = Object.values(duties('FOOD')).flat()
  for (const role of ROLES) {
    if (role !== 'OWNER') await changeRole(shop, role)
    const probes = probesFor(shop.at)
    expect(Object.keys(probes).sort()).toEqual(all.map((d) => d.id).sort())
    for (const { id, levels } of all) {
      const [method, path, body] = probes[id] as Probe
      const res = await fetch(API + path, {
        method,
        headers: {
          Authorization: `Bearer ${role === 'OWNER' ? owner : staff}`,
          'Content-Type': 'application/json',
          'X-Tenant-ID': shop.id,
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      })
      // 400, 401, 5xx: câu hỏi sai chứ không phải câu trả lời về quyền.
      const answered = res.ok || [403, 404, 409].includes(res.status)
      if (!answered) wrong.push(`${id} ${role}: ${res.status} ${await res.text()}`)
      else if ((res.status !== 403) !== (levels[role] !== 'no')) {
        wrong.push(`${id} ${role}: bảng ghi ${levels[role]}, máy chủ trả ${res.status}`)
      }
    }
  }
  expect(wrong).toEqual([])
})

function probesFor(at: string): Record<string, Probe> {
  const id = randomUUID

  const today = new Date().toLocaleDateString('sv', { timeZone: 'Asia/Ho_Chi_Minh' })
  const ok = { approve: true }
  const lines = [{ itemId: id(), optionIds: [], quantity: 1 }]
  const stock = [{ stockItemId: id(), quantity: 1 }]
  const cash = { amount: 1000, reason: 'Thử quyền' }
  const why = { reason: 'Thử quyền' }
  return {
    table: ['PUT', `${at}/sessions/${id()}`, { tableId: id() }],
    order: ['PUT', `${at}/orders/${id()}/rounds/${id()}`, { lines }],
    counter: ['PUT', `${at}/counter-sales/${id()}`, { lines }],
    bill: ['PUT', `${at}/prints/${id()}`, { kind: 'BILL', documentId: id() }],
    'buffet-extend': [
      'PUT',
      `${at}/orders/${id()}/buffet-extensions/${id()}`,
      { minutes: 10, ...why },
    ],
    served: ['PUT', `${at}/order-lines/${id()}/status`, { status: 'SERVED' }],
    cook: ['PUT', `${at}/order-lines/${id()}/status`, { status: 'PREPARING' }],
    'guest-round': ['PUT', `${at}/guest-rounds/${id()}/decision`, ok],
    'print-setup': [
      'PUT',
      `${at}/print-templates/SHIFT`,
      { paper: 'MM80', hidden: [], version: 0 },
    ],
    'web-order': ['PUT', `${at}/web-orders/${id()}/accepted`],
    delivered: ['PUT', `${at}/web-orders/${id()}/delivered`],
    seat: ['PUT', `${at}/bookings/${id()}/seated`, { tableId: id() }],
    booking: ['PUT', `${at}/bookings/${id()}/ended`, {}],
    appointment: ['PUT', `${at}/appointments/${id()}/arrived`],
    quote: ['PUT', `${at}/quotes/${id()}/closed`],
    'cancel-ask': [
      'PUT',
      `${at}/order-lines/${id()}/cancel-requests/${id()}`,
      { quantity: 1, reason: 'WRONG_ORDER' },
    ],
    'cancel-decide': ['PUT', `${at}/cancel-requests/${id()}/decision`, ok],
    clock: [
      'PUT',
      `${at}/sessions/${id()}/clocks/${id()}/ended`,
      { endedAt: new Date().toISOString(), ...why },
    ],
    shift: ['PUT', `${at}/shifts/${id()}`, { drawerId: id(), openingCash: 0 }],
    day: ['GET', `${at}/days/${today}`],
    discount: ['PUT', `${at}/orders/${id()}/discounts/${id()}`, { percent: 5, reason: 'APOLOGY' }],
    'discount-decide': ['PUT', `${at}/discounts/${id()}/decision`, ok],
    surcharge: ['PUT', `${at}/orders/${id()}/surcharge-waived`, why],
    refund: ['PUT', `${at}/payments/${id()}/refunds/${id()}`, cash],
    'cash-move': ['PUT', `${at}/shifts/${id()}/movements/${id()}`, { kind: 'PAY_OUT', ...cash }],
    'money-decide': ['PUT', `${at}/refunds/${id()}/decision`, ok],
    credit: ['PUT', `${at}/orders/${id()}/credits/${id()}`, { customerId: id(), amount: 1000 }],
    debt: ['PUT', `${at}/shifts/${id()}/debt-payments/${id()}`, { customerId: id(), amount: 1000 }],
    deposit: ['PUT', `${at}/deposits/${id()}/returns/${id()}`, cash],
    'deposit-keep': ['PUT', `${at}/deposits/${id()}/kept`, cash],
    drawer: ['PUT', `${at}/drawers/${id()}`, { name: `Ngăn ${id().slice(0, 8)}`, active: true }],
    payout: ['GET', `${at}/channel-accounts`],
    'channel-import': [
      'POST',
      `${at}/channel-imports/preview`,
      {
        channel: 'SHOPEE',
        orders: [{ code: 'THU123', orderedAt: new Date().toISOString() }],
        listings: [],
      },
    ],
    'invoice-ask': [
      'PUT',
      `${at}/invoices/${id()}`,
      { orderId: id(), buyer: { kind: 'PERSON', name: 'Thử quyền' }, fromCustomer: false },
    ],
    invoice: ['GET', `${at}/invoice-summary?from=${today}&to=${today}`],
    'discount-policy': ['PUT', `${at}/discount-policy`, { cashierPercent: 5, managerPercent: 20 }],
    'sold-out': ['PUT', `${at}/menu/items/${id()}/sold-out`, { soldOut: true }],
    'shared-menu': [
      'PUT',
      `/menu/categories/${id()}`,
      { name: `Nhóm ${id().slice(0, 8)}`, position: 1, active: true },
    ],
    'store-price': ['PUT', `${at}/menu/items/${id()}/price`, { price: 10_000 }],
    receipt: ['PUT', `${at}/stock-documents/${id()}`, { kind: 'COUNT', lines: stock }],
    issue: [
      'PUT',
      `${at}/stock-documents/${id()}`,
      { kind: 'ISSUE', reason: 'BROKEN', lines: stock },
    ],
    'stock-card': ['GET', `${at}/stock/${id()}/card`],
    'stock-decide': ['PUT', `${at}/stock-documents/${id()}/decision`, ok],
    purchase: ['PUT', `${at}/purchase-orders/${id()}/cancellation`],
    recipe: ['PUT', `/recipes/${id()}`, { target: 'ITEM', lines: stock }],
    'supplier-debt': [
      'PUT',
      `${at}/suppliers/${id()}/adjustments/${id()}`,
      { amount: 1000, note: 'Thử quyền' },
    ],
    lookup: ['POST', '/customers/lookup', { query: '0900000000' }],
    customers: ['POST', '/customers/search', { query: '' }],
    'customer-debt': ['PUT', `/customers/${id()}/erasure`],
    voucher: ['PUT', `/vouchers/${id()}`, voucher(today)],
    reports: ['GET', `${at}/sales-report?from=${today}&to=${today}`],
    alerts: ['GET', `${at}/risk-alerts`],
    staff: ['GET', '/members'],
    'worker-pay': ['PUT', `${at}/worker-payments/${id()}/voided`],
    'table-setup': [
      'PUT',
      `${at}/tables/${id()}`,
      { area: 'Tầng trệt', name: `Bàn ${id().slice(0, 8)}`, position: 2, active: true },
    ],
    'web-shop': ['GET', `${at}/web-shop`],
    audit: ['GET', `/audit-entries?from=${today}&to=${today}`],
    settings: ['PUT', '/day-close', { hour: 4 }],
    'shop-role': [
      'PUT',
      `/shop-roles/${id()}`,
      { name: `Vai ${id().slice(0, 8)}`, roles: ['CASHIER'], denied: [], active: true },
    ],
  } satisfies Record<string, Probe>
  function voucher(day: string) {
    return {
      code: `T${id().slice(0, 7).toUpperCase()}`,
      name: 'Thử quyền',
      amount: 1000,
      minSubtotal: 0,
      startsOn: day,
      endsOn: day,
      maxUses: 1,
      oncePerCustomer: false,
    }
  }
}

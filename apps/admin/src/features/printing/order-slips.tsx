import {
  getBillMember,
  getOrder,
  getOrderWarranties,
  getStoreRules,
  listPayments,
  listWebOrders,
  type MyTenant,
  type OrderView,
  putInvoiceCode,
  type StoreView,
} from '@/api/generated/api'
import { memberLine } from '@/features/selling/bill-member'
import { handlesCash, tracksSerials } from '@/features/selling/labels'
import { isMarketplace } from '@/lib/channels'
import { readConfig } from '@/lib/config'
import { can } from '@/session/rights'
import { BillSlip, DeliverySlip, type InvoiceLink, ReceiptSlip, type SlipMember } from './slips'

type Who = Pick<MyTenant, 'role' | 'roles' | 'denied'>

/** Khách của sàn không tích điểm; phục vụ không xem được khách của bill. */
async function memberOf(
  who: Who,
  store: StoreView,
  order: OrderView,
): Promise<SlipMember | undefined> {
  if (!handlesCash(who.role) || isMarketplace(order.channel)) return undefined
  const loyalty = await getBillMember(store.id, order.id)
  const { enabled, member } = loyalty
  if (!member) return undefined
  return {
    name: member.name,
    line: memberLine(loyalty),
    ...(enabled && {
      points: member.standing.points,
      earned: member.earned ?? member.earning,
    }),
  }
}

/** Không lấy được mã thì phiếu vẫn in, chỉ thiếu mã QR: khách đang chờ trả tiền. */
async function invoiceLink(store: StoreView, orderId: string): Promise<InvoiceLink | undefined> {
  try {
    const { guestInvoiceHours: hours } = await getStoreRules(store.id)
    if (hours === 0) return undefined
    const [{ code }, { orderingUrl }] = await Promise.all([
      putInvoiceCode(store.id, orderId),
      readConfig(),
    ])
    return { url: `${orderingUrl}/#bill=${code}`, hours }
  } catch {
    return undefined
  }
}

export async function billSlip(who: Who, store: StoreView, orderId: string) {
  const [order, invoice] = await Promise.all([
    getOrder(store.id, orderId),
    invoiceLink(store, orderId),
  ])
  return <BillSlip order={order} member={await memberOf(who, store, order)} invoice={invoice} />
}

export async function receiptSlip(who: Who, store: StoreView, orderId: string) {
  const [order, invoice] = await Promise.all([
    getOrder(store.id, orderId),
    invoiceLink(store, orderId),
  ])
  const cashier = handlesCash(who.role)
  const [member, payments, warranties] = await Promise.all([
    memberOf(who, store, order),
    cashier ? listPayments(store.id, orderId) : undefined,
    cashier && tracksSerials(order) ? getOrderWarranties(store.id, orderId) : undefined,
  ])
  return (
    <ReceiptSlip
      order={order}
      member={member}
      invoice={invoice}
      payments={payments}
      machines={warranties?.items.filter((i) => i.serials.length > 0)}
    />
  )
}

export async function deliverySlip(who: Who, store: StoreView, orderId: string) {
  const [order, web] = await Promise.all([
    getOrder(store.id, orderId),
    can(who, 'WEB_ORDER') ? listWebOrders(store.id) : [],
  ])
  return <DeliverySlip order={order} web={web.find((o) => o.id === orderId)} />
}

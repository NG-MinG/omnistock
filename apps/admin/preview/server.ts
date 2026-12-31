/** Đóng thế Keycloak và API ngay trong trình duyệt, để xem giao diện mà không cần bật máy chủ. */
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page, Route } from '@playwright/test'
import type { MyTenantRole, MyTenantTrade } from '../src/api/generated/api'
import * as data from './fixtures'

const LOGO = fileURLToPath(new URL('logo-mau.png', import.meta.url))
const PHOTO = fileURLToPath(new URL('anh-mon.jpg', import.meta.url))
const SAMPLES = fileURLToPath(new URL('../src/assets/anh-mau/', import.meta.url))
const ISSUER = 'http://localhost:8081/realms/omnistock'
const jwt = (claims: object) =>
  ['{"alg":"none"}', JSON.stringify(claims), 'x']
    .map((part) => Buffer.from(part).toString('base64url'))
    .join('.')

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(body),
  })

/** Tiệm bán lẻ không có đơn tại bàn, người phục vụ hay bếp: đổi sang đơn ở quầy, thu ngân. */
const asRetail = (body: unknown): unknown =>
  JSON.parse(JSON.stringify(body), (_, value) => {
    if (value === 'DINE_IN') return 'COUNTER'
    if (value === 'WAITER' || value === 'KITCHEN') return 'CASHIER'
    if (!Array.isArray(value) || value[0]?.kind === undefined || value[0]?.orders === undefined)
      return value
    return value.filter((v, i) => value.findIndex((w) => w.kind === v.kind) === i)
  })

export async function standIn(
  page: Page,
  role: MyTenantRole = 'OWNER',
  empty = false,
  trade: MyTenantTrade = 'FOOD',
) {
  await page.route(`${ISSUER}/**`, (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('openid-configuration')) {
      return json(route, {
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/auth`,
        token_endpoint: `${ISSUER}/token`,
        jwks_uri: `${ISSUER}/certs`,
      })
    }
    if (url.pathname.endsWith('/auth')) {
      const back = new URL(url.searchParams.get('redirect_uri') ?? '')
      back.searchParams.set('state', url.searchParams.get('state') ?? '')
      back.searchParams.set('code', 'x')
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(back.href)})</script>`,
      })
    }
    const now = Math.floor(Date.now() / 1000)
    const claims = {
      roles: ['PLATFORM_OPERATOR'],
      iss: ISSUER,
      sub: 'u1',
      aud: 'omnistock-web',
      iat: now,
      exp: now + 3600,
      acr: '2',
      email: 'chu.quan@gmail.com',
    }
    return json(route, {
      access_token: jwt(claims),
      id_token: jwt(claims),
      token_type: 'Bearer',
      expires_in: 3600,
    })
  })

  const menu = empty ? { categories: [], optionGroups: [], products: [] } : data.menu
  const answers: [RegExp, unknown][] = [
    [/orders\/(q52|q61)\/invoice$/, { suggested: data.invoiceWaiting.buyer }],
    [/orders\/\w+\/invoice$/, { current: empty ? null : data.invoiceWaiting }],
    [/invoice-code$/, { code: 'B'.repeat(43) }],
    [/invoice-summary$/, empty ? data.noInvoices : data.invoiceSummary],
    [/missing-invoices$/, empty ? [] : data.missingInvoices],
    [/public\/invoice$/, data.guestInvoice],
    [/\/invoices\/[\w-]+$/, data.invoiceDetail],
    [/purchase-orders$/, empty ? [] : data.purchaseOrders],
    [/me\/tenants$/, data.tenant(role).map((t) => ({ ...t, trade, dayClosesAt: 4 }))],
    [/partner\/shops$/, empty ? [] : data.partnerShops],
    [/partner\/shops\/\w+\/notes$/, data.partnerNotes],
    [/partner\/templates$/, empty ? [] : data.shopTemplates],
    [/partner\/commissions$/, empty ? data.noCommissions : data.commissions],
    [/partners\/\w+\/commissions$/, data.commissions],
    [/platform\/pilot-requests$/, empty ? [] : data.pilotRequests],
    [/platform\/tenants$/, empty ? [] : data.platformTenants],
    [/plan-terms$/, data.planTerms],
    [/v1\/plan$/, empty ? { ...data.plan, state: 'NONE' } : data.plan],
    [/support-access$/, data.supportAccess],
    [/revenue-years\/\d+$/, empty ? data.revenueUnset : data.revenueYear],
    [/setup-progress$/, { reached: empty ? ['OWNER_JOINED', 'MENU_ADDED'] : ['SOLD'] }],
    [/config-versions$/, empty ? { versions: [], next: null } : data.configVersions],
    [/config-versions\/\w+\/difference$/, data.configDifference],
    [/config-copies\/preview$/, data.configCopyPreview],
    [/v1\/training$/, empty ? {} : { running: data.trainingShop }],
    [/v1\/stores$/, data.stores],
    [
      /v1\/settings$/,
      role === 'OWNER' ? data.settings : data.settings.filter((x) => x.group !== 'ALERT'),
    ],
    [
      /stores\/\w+\/rules$/,
      {
        ...data.storeRules,
        hidden: trade === 'RETAIL' ? [] : ['SHOW_APPOINTMENTS', 'SHOW_QUOTES', 'SHOW_BUFFET'],
      },
    ],
    [/worker-payments$/, empty ? [] : data.workerPayments],
    [/worker-payments\/draft$/, data.workerPaymentDraft],
    [/\/workers$/, empty ? [] : data.workers],
    [/\/appointments$/, empty ? [] : data.appointments],
    [/\/quotes$/, empty ? [] : data.quotes],
    [/\/quotes\/b3$/, data.expiredQuote],
    [/\/quotes\/[\w-]+$/, data.quote],
    [/stores\/\w+\/prints$/, empty ? { prints: [], people: [] } : data.printLog],
    [/print-templates$/, data.printTemplates],
    [/prints\/[\w-]+$/, { ...data.printLog.prints[0], number: 2 }],
    [/v1\/reasons$/, empty ? [] : data.reasons],
    [/service-charge$/, { percent: 5 }],
    [/cash-rounding$/, { unit: 500 }],
    [/v1\/menu$/, data.sharedMenu],
    [/buffet-plans$/, empty ? [] : data.buffetPlans],
    [/tables$/, data.tables],
    [/table-codes$/, data.tableCodes],
    [/v1\/members$/, data.members],
    [/v1\/invitations$/, empty ? [] : data.invitations],
    [/audit-entries$/, empty ? { entries: [] } : data.auditPage],
    [/v1\/shop-roles$/, empty ? [] : data.shopRoles],
    [/stores\/\w+\/bookings$/, empty ? [] : data.bookings],
    [/bookings\/requested$/, empty ? [] : data.requestedBookings],
    [/public\/shop\/bookings$/, empty ? [] : data.myBookings],
    [/web-orders$/, empty ? [] : role === 'DRIVER' ? data.drivenOrders : data.webOrders],
    [/web-orders\/deliverers$/, data.deliverers],
    [/web-shop\/places$/, data.places],
    [/web-shop\/place$/, data.webShopByKm.settings.place],
    [/web-shop\/distance-checks$/, { address: data.deliveryQuote.address, metres: 4312 }],
    [/public\/shop\/places$/, { places: data.places }],
    [/public\/shop\/delivery-quotes$/, data.deliveryQuote],
    [/web-shop$/, empty ? data.webShopUnset : data.webShop],
    [/public\/shop$/, data.shopFront],
    [/public\/shop\/menu$/, data.guestMenu],
    [/public\/shop\/orders$/, empty ? [] : data.myWebOrders],
    [/floor$/, empty ? [] : data.floor],
    [
      /guest-requests$/,
      empty ? { rounds: [], calls: [] } : { rounds: data.waitingRounds, calls: [] },
    ],
    [/stores\/\w+\/menu$/, menu],
    [/sessions\/pgop$/, data.joinedSession],
    [/sessions\/pdong$/, data.partedSession],
    [/sessions\/pgio$/, data.timedSession],
    [/sessions\/pvet$/, data.buffetSession],
    [/sessions\/\w+$/, data.session],
    [/orders\/\w+\/payments$/, data.payments],
    [/counter-sales\/[\w-]+$/, data.counterSale],
    [/counter-sales\/[\w-]+\/handed-over$/, data.counterSale],
    [/payments\/[\w-]+$/, {}],
    [/channel-accounts$/, empty ? [] : data.channelAccounts],
    [/channel-accounts\/c1$/, data.parcelsOwed],
    [/channel-accounts\/\w+$/, data.owedOrders],
    [/\/couriers$/, empty ? [] : data.couriers],
    [/channel-payouts$/, empty ? [] : data.channelPayouts],
    [/stores\/\w+\/menu\/channel-prices$/, empty ? [] : data.storeChannelPrices],
    [/channel-listings$/, empty ? [] : data.channelListings],
    [/channel-prices$/, empty ? [] : data.channelPrices],
    [/orders\/open$/, empty ? [] : data.openOrders],
    [/orders\/search$/, empty ? { orders: [], more: false } : data.foundOrders],
    [/orders\/q52\/returns$/, data.returnHistory],
    [/orders\/e1\/returns$/, data.exchangeReturns],
    [/orders\/\w+\/returns$/, data.returnDesk],
    [/orders\/q52$/, data.returnedOrder],
    [/orders\/q60$/, data.machineOrder],
    [/orders\/q62$/, data.importedOrder],
    [/orders\/q60\/warranties$/, data.machineSerials],
    [/orders\/q61$/, data.serviceOrder],
    [/service-work$/, data.serviceWork],
    [/orders\/e1$/, data.exchangeOrder],
    [/orders\/m44$/, data.takeawayOrder],
    [/orders\/dgop$/, data.joinedOrder],
    [/orders\/dgio$/, data.timedOrder],
    [/orders\/ddong$/, data.partedOrder],
    [/orders\/dvet$/, data.buffetOrder],
    [/orders\/\w+$/, data.order],
    [/orders$/, empty ? [] : data.orders],
    [/kitchen$/, empty ? [] : data.kitchen],
    [
      /days\/[\d-]+$/,
      empty
        ? {
            ...data.day,
            pendingApprovals: 0,
            shifts: [],
            sales: { ...data.day.sales, completedOrders: 0, openOrders: 0 },
          }
        : data.day,
    ],
    [/cancel-requests$/, empty ? [] : data.cancels],
    [/discounts$/, empty ? [] : data.discounts],
    [/discount-policy$/, { cashierPercent: 5, managerPercent: 20 }],
    [/service-charge$/, { percent: 5 }],
    [/cash-rounding$/, { unit: 500 }],
    [
      /stock$/,
      empty ? [] : role === 'WAREHOUSE' || role === 'KITCHEN' ? data.blindStock : data.stock,
    ],
    [
      /stock-batches$/,
      empty
        ? []
        : role === 'WAREHOUSE' || role === 'KITCHEN'
          ? data.blindBatches
          : data.stockBatches,
    ],
    [/stock-lots$/, empty ? [] : data.stockLots],
    [/stock-barcodes$/, empty ? [] : data.stockBarcodes],
    [/stock-documents$/, empty ? [] : data.stockDocuments],
    [/customers\/owing$/, { customers: empty ? [] : data.owingCustomers, more: false }],
    [/customers\/search$/, { customers: empty ? [] : data.customers, more: false }],
    [/customers\/lookup$/, data.customerMatches],
    [/customers\/\w+\/ledger$/, data.customerLedger],
    [/customers\/\w+\/site-debts$/, data.siteDebts],
    [/loyalty\/program$/, empty ? data.programOff : data.program],
    [/loyalty\/program\/trial$/, data.formulaResult],
    [/loyalty\/members\/\w+$/, data.memberLedger],
    [/loyalty\/members\/\w+\/entries\/\w+$/, data.formulaResult],
    [/price-groups$/, empty ? [] : data.priceGroups],
    [/menu\/price-schedules$/, empty ? [] : data.priceSchedules],
    [/vouchers$/, empty ? [] : data.vouchers],
    [/vouchers\/\w+\/uses$/, data.voucherUses],
    [/orders\/d1\/member$/, data.billMember],
    [/orders\/ddong\/member$/, data.billMemberLate],
    [/orders\/m44\/member$/, { enabled: false }],
    [/orders\/\w+\/member$/, { enabled: true }],
    [/suppliers$/, empty ? [] : data.suppliers],
    [/suppliers\/\w+\/entries$/, data.debtLedger],
    [/stock-approvals$/, empty ? [] : data.stockDocuments.filter((d) => d.status === 'PENDING')],
    [/stock-report$/, data.stockReport],
    [
      /stock-transfers$/,
      empty ? { destinations: [], transfers: [] } : data.stockTransfers(role === 'WAREHOUSE'),
    ],
    [
      /stock-losses$/,
      empty
        ? {
            declared: { amount: 0, unpriced: false },
            shortage: { amount: 0, unpriced: false },
            returned: { amount: 0, unpriced: false },
            people: [],
          }
        : data.stockLosses,
    ],
    [/stock-losses\/\w+\/documents$/, data.lossDocuments],
    [/stock\/\w+\/card$/, data.stockCard],
    [/v1\/recipes$/, data.recipes],
    [/deposits$/, empty ? [] : data.deposits],
    [/deposits\/bookings$/, empty ? [] : [data.bookings[3]?.id]],
    [/cash-approvals$/, empty ? [] : data.approvals],
    [/risk-alerts$/, empty ? [] : data.alerts],
    [/risk-alerts\/concluded$/, empty ? [] : data.alerts.filter((a) => a.conclusion)],
    [/shifts$/, empty ? [] : data.closedShifts],
    [/shifts\/mine$/, { shift: data.openShift }],
    [/drawers$/, [{ id: 'dr1', name: 'Quầy chính', active: true, version: 1 }]],
    [/public\/menu$/, data.guestMenu],
    [/public\/table$/, data.guestTable],
  ]
  await page.route('**/api/v1/**', (route) => {
    const { pathname: path, searchParams } = new URL(route.request().url())
    if (path.endsWith('/sales-report')) {
      const report = data.salesReport(searchParams.get('from') ?? '', searchParams.get('to') ?? '')
      const shown = empty ? data.nothingSold(report) : report
      return json(route, trade === 'RETAIL' ? asRetail(shown) : shown)
    }
    if (path.endsWith('/margin-report')) {
      const none = {
        sales: 0,
        refunded: 0,
        unknownSales: 0,
        cost: 0,
        returnedCost: 0,
        profit: 0,
        items: [],
      }
      const [from, to] = [searchParams.get('from') ?? '', searchParams.get('to') ?? '']
      return json(route, empty ? none : data.marginReport(from, to))
    }
    if (path.endsWith('/invoices')) {
      const wanted = searchParams.get('status')
      return json(route, empty ? [] : data.invoices.filter((i) => i.status === wanted))
    }
    if (path.endsWith('/contact'))
      return route.fulfill({ json: { person: 'Bà Lan', phone: '0905 555 666', address: '' } })
    if (path.includes('/logo/')) return route.fulfill({ path: LOGO })
    const sample = /\/public\/photos\/\w+\/([a-z]+)\//.exec(path)?.[1]
    if (sample && existsSync(`${SAMPLES}${sample}.webp`))
      return route.fulfill({ path: `${SAMPLES}${sample}.webp` })
    if (path.includes('/public/photos/') || /\/photo\/(small|large)$/.test(path))
      return route.fulfill({ path: PHOTO })
    if (/days\//.test(path) && !path.endsWith(data.day.date) && !empty)
      return json(route, data.dayBefore)
    const answer = answers.find(([pattern]) => pattern.test(path))
    return answer
      ? json(route, trade === 'RETAIL' ? asRetail(answer[1]) : answer[1])
      : json(route, { detail: `Chưa có mẫu: ${path}` }, 500)
  })
}

import {
  Banknote,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  ChefHat,
  CircleCheckBig,
  Contact,
  FileCheck,
  FileText,
  Globe,
  HandCoins,
  House,
  LayoutGrid,
  LayoutTemplate,
  type LucideIcon,
  MessageSquareWarning,
  Package,
  Printer,
  ReceiptText,
  ScanBarcode,
  ScrollText,
  Settings2,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Tags,
  TicketPercent,
  TriangleAlert,
  Truck,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
  Warehouse,
} from 'lucide-react'
import type { MyTenant, MyTenantRole } from '@/api/generated/api'
import { say } from '@/lib/wording'
import { can, type Right } from './rights'

const MANAGERS: MyTenantRole[] = ['OWNER', 'MANAGER']
const DESK: MyTenantRole[] = [...MANAGERS, 'CASHIER', 'WAITER']
/** Tài xế không nằm trong này: chỉ có đơn mình giao và kênh báo tin. */
const EVERYONE: MyTenantRole[] = [...DESK, 'KITCHEN', 'WAREHOUSE']

/**
 * Mục theo việc, đúng thứ tự hay dùng. Chỉ để gọn màn hình; API tự kiểm quyền.
 * `feature`: cửa hàng tắt được ở Thiết lập.
 */
const PAGES = [
  {
    to: '/shops/$tenantId/today',
    group: 'Hôm nay',
    label: 'Trong ngày',
    icon: CalendarCheck,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/tables',
    feature: 'SHOW_TABLES',
    group: 'Bán hàng',
    label: 'Bàn',
    icon: LayoutGrid,
    roles: DESK,
  },
  {
    to: '/shops/$tenantId/orders',
    group: 'Bán hàng',
    label: 'Đơn hàng',
    icon: ReceiptText,
    roles: DESK,
  },
  {
    to: '/shops/$tenantId/approvals',
    group: 'Hôm nay',
    label: 'Cần duyệt',
    icon: CircleCheckBig,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/counter',
    feature: 'SHOW_COUNTER',
    group: 'Bán hàng',
    label: 'Quầy',
    icon: ScanBarcode,
    roles: [...MANAGERS, 'CASHIER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/shifts',
    group: 'Tiền',
    label: 'Tiền và ca',
    icon: Banknote,
    roles: [...MANAGERS, 'CASHIER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/appointments',
    feature: 'SHOW_APPOINTMENTS',
    group: 'Bán hàng',
    label: 'Lịch hẹn',
    icon: CalendarDays,
    roles: [...MANAGERS, 'CASHIER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/quotes',
    feature: 'SHOW_QUOTES',
    group: 'Bán hàng',
    label: 'Báo giá',
    icon: FileText,
    roles: [...MANAGERS, 'CASHIER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/bookings',
    feature: 'SHOW_BOOKINGS',
    group: 'Bán hàng',
    label: 'Đặt bàn',
    icon: CalendarClock,
    roles: DESK,
  },
  {
    to: '/shops/$tenantId/channels',
    feature: 'SHOW_CHANNELS',
    group: 'Đa kênh',
    label: 'Kênh bán',
    icon: Share2,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/kitchen',
    feature: 'SHOW_KITCHEN',
    group: 'Bán hàng',
    label: 'Bếp',
    icon: ChefHat,
    roles: [...MANAGERS, 'KITCHEN'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/alerts',
    group: 'Hôm nay',
    label: 'Cảnh báo',
    icon: TriangleAlert,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/reports',
    group: 'Tiền',
    label: 'Báo cáo',
    icon: ChartColumn,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/invoices',
    feature: 'SHOW_INVOICES',
    group: 'Tiền',
    label: 'Hóa đơn',
    icon: FileCheck,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/stock',
    feature: 'SHOW_STOCK',
    group: 'Hàng hóa',
    label: 'Kho',
    icon: Warehouse,
    roles: [...MANAGERS, 'KITCHEN', 'WAREHOUSE'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/purchasing',
    feature: 'SHOW_PURCHASING',
    group: 'Hàng hóa',
    label: 'Nhập hàng',
    icon: Truck,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/customers',
    feature: 'SHOW_CUSTOMERS',
    group: 'Khách',
    label: 'Khách hàng',
    icon: UserRound,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/offers',
    feature: 'SHOW_OFFERS',
    group: 'Khách',
    label: 'Ưu đãi',
    icon: TicketPercent,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/menu',
    group: 'Hàng hóa',
    get label() {
      return say('Thực đơn')
    },
    icon: UtensilsCrossed,
    roles: EVERYONE,
  },
  {
    to: '/shops/$tenantId/web-orders',
    feature: 'SHOW_WEB_ORDERS',
    group: 'Đa kênh',
    label: 'Đơn web',
    icon: Globe,
    roles: [...DESK, 'DRIVER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/staff',
    group: 'Quản lý',
    label: 'Nhân viên',
    icon: Users,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/stores',
    group: 'Quản lý',
    get label() {
      return say('Cửa hàng')
    },
    icon: Store,
    roles: EVERYONE,
  },
  {
    to: '/shops/$tenantId/audit',
    group: 'Quản lý',
    label: 'Nhật ký',
    icon: ScrollText,
    roles: ['OWNER'] as MyTenantRole[],
  },
  {
    to: '/shops/$tenantId/prints',
    group: 'Quản lý',
    label: 'Phiếu in',
    icon: Printer,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/settings',
    group: 'Quản lý',
    label: 'Thiết lập',
    icon: SlidersHorizontal,
    roles: MANAGERS,
  },
  {
    to: '/shops/$tenantId/tips',
    group: 'Quản lý',
    label: 'Báo tin',
    icon: MessageSquareWarning,
    roles: [...EVERYONE.filter((r) => r !== 'OWNER'), 'DRIVER'] as MyTenantRole[],
  },
] as const

/** Đại lý chỉ có bấy nhiêu; API không cho đi đâu khác (docs/specs/PAR-1). */
const PARTNER_PAGES = [
  {
    to: '/shops/$tenantId/managed-shops',
    group: 'Đại lý',
    label: 'Cửa hàng',
    icon: Store,
  },
  {
    to: '/shops/$tenantId/shop-templates',
    group: 'Đại lý',
    label: 'Mẫu quán',
    icon: LayoutTemplate,
  },
  {
    to: '/shops/$tenantId/commissions',
    group: 'Đại lý',
    label: 'Hoa hồng',
    icon: HandCoins,
  },
  { to: '/shops/$tenantId/staff', group: 'Đại lý', label: 'Nhân viên', icon: Users },
] as const

export type Page = (typeof PAGES)[number] | (typeof PARTNER_PAGES)[number]

/** Các khu trên thanh bên, đúng thứ tự hay dùng. Khu nào người đó không có trang nào thì không hiện. */
export const AREAS: { name: Page['group']; icon: LucideIcon; counts?: Page['to'] }[] = [
  { name: 'Hôm nay', icon: House, counts: '/shops/$tenantId/approvals' },
  { name: 'Bán hàng', icon: ShoppingBag, counts: '/shops/$tenantId/bookings' },
  { name: 'Đa kênh', icon: Share2, counts: '/shops/$tenantId/web-orders' },
  { name: 'Hàng hóa', icon: Package },
  { name: 'Khách', icon: Contact },
  { name: 'Tiền', icon: Wallet },
  { name: 'Quản lý', icon: Settings2 },
  { name: 'Đại lý', icon: Store },
]
const MENU: Page['to'] = '/shops/$tenantId/menu'
export const inAreas = (pages: Page[]) =>
  AREAS.flatMap((area) => {
    // Khu Hàng hóa mở ra danh sách hàng trước. Thứ tự gốc thì Kho đứng trước để thủ kho vào thẳng Kho.
    const own = pages
      .filter((p) => p.group === area.name)
      .sort((a, b) => Number(b.to === MENU) - Number(a.to === MENU))
    if (own.length === 0) return []
    // Trang đang tắt thì số việc của nó cũng không kéo người ta vào khu.
    const counts = own.some((p) => p.to === area.counts) ? area.counts : undefined
    return [{ ...area, counts, pages: own }]
  })

/** Nhân viên chỉ có vài mục: bày thẳng ra thanh bên, chia khu chỉ thêm một lần bấm. */
export const isLong = (pages: Page[]) => pages.length > 12

type Who = Pick<MyTenant, 'kind' | 'roles' | 'denied' | 'trade' | 'supportUntil'>

/** Việc làm được ở từng trang. Tắt hết thì trang ẩn đi (docs/specs/TEN-11, quy tắc 12). */
const NEEDS: Partial<Record<Page['to'], Right[]>> = {
  '/shops/$tenantId/today': ['DAY'],
  '/shops/$tenantId/approvals': [
    'CANCEL_DECIDE',
    'DISCOUNT_DECIDE',
    'MONEY_DECIDE',
    'STOCK_DECIDE',
  ],
  '/shops/$tenantId/alerts': ['ALERTS'],
  '/shops/$tenantId/tables': [
    'TABLE',
    'ORDER',
    'BILL',
    'SERVED',
    'GUEST_ROUND',
    'CANCEL_ASK',
    'SHIFT',
    'DISCOUNT',
    'TABLE_SETUP',
  ],
  '/shops/$tenantId/orders': [
    'ORDER',
    'BILL',
    'SERVED',
    'CANCEL_ASK',
    'SHIFT',
    'DISCOUNT',
    'RETURN',
  ],
  '/shops/$tenantId/counter': ['COUNTER'],
  '/shops/$tenantId/shifts': ['SHIFT', 'DEPOSIT_KEEP', 'DRAWER'],
  '/shops/$tenantId/appointments': ['APPOINTMENT'],
  '/shops/$tenantId/quotes': ['QUOTE'],
  '/shops/$tenantId/bookings': ['SEAT', 'BOOKING'],
  '/shops/$tenantId/channels': ['PAYOUT', 'WEB_SHOP', 'MENU', 'STORE_PRICE', 'CHANNEL_IMPORT'],
  '/shops/$tenantId/kitchen': ['COOK', 'CANCEL_DECIDE'],
  '/shops/$tenantId/reports': ['REPORTS', 'DAY', 'WORKER_PAY'],
  '/shops/$tenantId/invoices': ['INVOICE'],
  '/shops/$tenantId/stock': ['STOCK_IN', 'STOCK_OUT', 'STOCK_VIEW', 'RECIPE'],
  '/shops/$tenantId/purchasing': ['PURCHASE'],
  '/shops/$tenantId/customers': ['CUSTOMERS'],
  '/shops/$tenantId/offers': ['CUSTOMERS', 'MENU'],
  '/shops/$tenantId/web-orders': ['WEB_ORDER', 'DELIVERED', 'WEB_SHOP'],
  '/shops/$tenantId/staff': ['STAFF'],
  '/shops/$tenantId/prints': ['DAY', 'PRINT_SETUP'],
}
/** Ca đang mở thì người giữ vẫn phải vào đóng được, dù vừa bị tắt quyền thu tiền. */
export const SHIFTS = '/shops/$tenantId/shifts'

/** Đại lý vào xem để hỗ trợ chỉ có hai mục này (docs/specs/PAR-2). */
const SUPPORT_PAGES: string[] = ['/shops/$tenantId/menu', '/shops/$tenantId/stores']

/** Bán lẻ không có bàn, bếp. */
const RETAIL_HIDDEN: string[] = [
  '/shops/$tenantId/tables',
  '/shops/$tenantId/bookings',
  '/shops/$tenantId/kitchen',
]
/** Việc hằng giờ của người bán lẻ, đa kênh; điện thoại chỉ có chỗ cho bốn mục đầu. */
const RETAIL_FIRST: string[] = ['today', 'counter', 'orders', 'channels'].map(
  (key) => `/shops/$tenantId/${key}`,
)
const place = (p: Page) => RETAIL_FIRST.indexOf(p.to) + 1 || RETAIL_FIRST.length + 1
const retailFirst = (pages: Page[]) =>
  pages
    .filter((p) => !RETAIL_HIDDEN.includes(p.to))
    .map(
      (p) =>
        (p.to === '/shops/$tenantId/menu'
          ? Object.assign(Object.create(null), p, { label: p.label, icon: Tags })
          : p) as Page,
    )
    .sort((a, b) => place(a) - place(b))

export const pagesOf = (who: Who, holdsShift = false): Page[] => {
  const { kind, roles, trade, supportUntil } = who
  if (kind === 'PARTNER') return [...PARTNER_PAGES]
  const mine = PAGES.filter(
    (p) =>
      p.roles.some((r) => roles.includes(r)) &&
      (can(who, ...(NEEDS[p.to] ?? [])) || !(p.to in NEEDS) || (holdsShift && p.to === SHIFTS)) &&
      (!supportUntil || SUPPORT_PAGES.includes(p.to)),
  )
  return trade === 'RETAIL' ? retailFirst(mine) : mine
}
/** Gõ thẳng địa chỉ của mục không còn việc nào thì nói không có quyền, không để API trả 403. */
export function canOpen(who: Who, pathname: string) {
  const [, , , key = '', ...deeper] = pathname.split('/')
  const to = `/shops/$tenantId/${key}` as Page['to']
  const needs = deeper.some(Boolean) || to === SHIFTS ? undefined : NEEDS[to]
  return who.kind === 'PARTNER' || !needs || can(who, ...needs)
}
/** Bỏ trống cửa hàng ở hai mục này nghĩa là "chung", nên không mang theo cửa hàng đang mở. */
export const isShared = (to: string) => to.endsWith('/menu') || to.endsWith('/settings')

/** Thanh dưới trên điện thoại chứa được 5 ô; nhiều hơn thì ô cuối là "Thêm". */
export function splitForPhone(pages: Page[]): { shown: Page[]; more: Page[] } {
  return pages.length <= 5
    ? { shown: pages, more: [] }
    : { shown: pages.slice(0, 4), more: pages.slice(4) }
}

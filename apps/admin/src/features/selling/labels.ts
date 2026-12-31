import type {
  CancelItemRequestReason,
  DiscountRequestReason,
  DiscountView,
  DiscountViewKind,
  MyTenantRole,
  OrderLineViewStatus,
  OrderView,
  PaymentView,
} from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { say, sayFor } from '@/lib/wording'

export const LINE_STATUS: Record<OrderLineViewStatus, string> = {
  get SENT() {
    return sayFor('Đã gửi bếp', 'Chờ soạn')
  },
  get PREPARING() {
    return sayFor('Đang nấu', 'Đang soạn')
  },
  get READY() {
    return sayFor('Chờ mang ra', 'Chờ giao')
  },
  get SERVED() {
    return sayFor('Đã phục vụ', 'Đã giao')
  },
  VOIDED: 'Đã hủy',
}

export const CANCEL_REASONS: Record<CancelItemRequestReason, string> = {
  CUSTOMER_CHANGED: 'Khách đổi ý',
  get WRONG_ORDER() {
    return say('Ghi nhầm món')
  },
  get OUT_OF_STOCK() {
    return say('Hết nguyên liệu')
  },
  TOO_SLOW: 'Khách chờ quá lâu',
  get QUALITY() {
    return say('Món không đạt')
  },
  OTHER: 'Lý do khác',
}

export const DISCOUNT_REASONS: Record<DiscountRequestReason, string> = {
  REGULAR_CUSTOMER: 'Khách quen',
  APOLOGY: 'Đền khách',
  PROMOTION: 'Khuyến mãi',
  STAFF: 'Người nhà',
  OTHER: 'Lý do khác',
}

/** Mỗi bill một voucher hoặc một khoản giảm cả đơn; điểm dùng thêm được. */
export const hasWholeDiscount = (order: OrderView) =>
  order.discounts.some((d) => !d.lineId && d.kind !== 'POINTS')

/** Khoản giảm do voucher hay điểm; null nếu là giảm tay. Voucher ghi mã ở `note`. */
export const benefitName = (d: { kind: DiscountViewKind; note?: string | null }) =>
  d.kind === 'VOUCHER' ? `Voucher ${d.note ?? ''}` : d.kind === 'POINTS' ? 'Dùng điểm' : null

/** Màn hình đang mở tự hỏi lại máy chủ, vì nhiều người cùng làm một bàn. */
export const LIVE = { refetchInterval: 5_000 }
/** Món phải tới bếp trong 2 giây (docs/01, mục phi chức năng). */
export const LIVE_KITCHEN = { refetchInterval: 1_500 }

export const handlesCash = (role: MyTenantRole) =>
  role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER'
/** Người chuyển, gộp bàn phải thấy khoản khách sẽ trả thêm. */
export const withSurcharge = (t: { name: string; surcharge: number; hourlyRate: number }) =>
  [
    t.name,
    t.surcharge > 0 && `phụ thu ${formatVnd(t.surcharge)}`,
    t.hourlyRate > 0 && `${formatVnd(t.hourlyRate)}/giờ`,
  ]
    .filter(Boolean)
    .join(', ')

/** Đơn giao thì khoản cộng thêm là phí giao, không phải phụ thu của bàn. */
export const surchargeName = (order: Pick<OrderView, 'kind'>) =>
  order.kind === 'DELIVERY' ? 'Phí giao' : 'Phụ thu bàn'

export const isManager = (role: MyTenantRole) => role === 'OWNER' || role === 'MANAGER'

export function byArea<T extends { area: string }>(tables: T[]): [string, T[]][] {
  const areas = new Map<string, T[]>()
  for (const t of tables) areas.set(t.area, [...(areas.get(t.area) ?? []), t])
  return [...areas]
}

/** Sàn hoặc đơn vị giao hàng đang giữ tiền: hoàn thì trừ vào sổ của họ, không đụng két. */
export const heldByOthers = (method: PaymentView['method']) =>
  method === 'CHANNEL' || method === 'COURIER'

/** Đơn này có hàng cần ghi số máy không. */
export const tracksSerials = (order: OrderView) =>
  (order.status === 'OPEN' || order.status === 'COMPLETED') &&
  order.lines.some((l) => l.status !== 'VOIDED' && typeof l.warrantyMonths === 'number')

/** Tên một khoản giảm trên bill, cả màn hình lẫn giấy. */
export function discountName(order: OrderView, d: DiscountView): string {
  const benefit = benefitName(d)
  if (benefit) return benefit
  if (!d.lineId) return d.percent ? `Giảm ${d.percent}%` : 'Giảm giá'
  const line = order.lines.find((l) => l.id === d.lineId)
  return `Tặng ${line ? `${line.quantity}× ${line.name}` : say('món')}`
}

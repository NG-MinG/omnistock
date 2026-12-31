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

export const LINE_STATUS: Record<OrderLineViewStatus, string> = {
  READY: 'Chờ giao',
  SERVED: 'Đã giao',
  VOIDED: 'Đã hủy',
}

export const CANCEL_REASONS: Record<CancelItemRequestReason, string> = {
  CUSTOMER_CHANGED: 'Khách đổi ý',
  WRONG_ORDER: 'Ghi nhầm hàng',
  OUT_OF_STOCK: 'Hết hàng',
  TOO_SLOW: 'Khách chờ quá lâu',
  QUALITY: 'Hàng không đạt',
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

/** Màn hình đang mở tự hỏi lại máy chủ, vì nhiều người cùng làm một đơn. */
export const LIVE = { refetchInterval: 5_000 }

export const handlesCash = (role: MyTenantRole) =>
  role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER'
export const SURCHARGE = 'Phí giao'

export const isManager = (role: MyTenantRole) => role === 'OWNER' || role === 'MANAGER'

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
  return `Tặng ${line ? `${line.quantity}× ${line.name}` : 'hàng'}`
}

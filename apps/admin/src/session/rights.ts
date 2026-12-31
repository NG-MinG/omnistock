import type { MyTenant, MyTenantDeniedItem, MyTenantRole } from '@/api/generated/api'

export type Right = MyTenantDeniedItem

const M: MyTenantRole[] = ['MANAGER']
const CASH: MyTenantRole[] = [...M, 'CASHIER']
const FLOOR: MyTenantRole[] = [...CASH, 'WAITER']

/** Việc gốc nào có quyền nào, ngoài chủ quán. Cùng nội dung với `Right` ở máy chủ. */
export const HOLDERS: Record<Right, readonly MyTenantRole[]> = {
  TABLE: FLOOR,
  ORDER: FLOOR,
  COUNTER: CASH,
  BILL: FLOOR,
  SERVED: FLOOR,
  COOK: [...M, 'KITCHEN'],
  GUEST_ROUND: FLOOR,
  WEB_ORDER: FLOOR,
  DELIVERED: [...FLOOR, 'DRIVER'],
  SEAT: FLOOR,
  BOOKING: CASH,
  APPOINTMENT: CASH,
  QUOTE: CASH,
  CANCEL_ASK: FLOOR,
  CANCEL_DECIDE: [...M, 'KITCHEN'],
  CLOCK: M,
  BUFFET_EXTEND: M,
  SHIFT: CASH,
  DAY: M,
  DISCOUNT: CASH,
  DISCOUNT_DECIDE: M,
  SURCHARGE: M,
  RETURN: CASH,
  CASH_MOVE: CASH,
  MONEY_DECIDE: M,
  CREDIT: CASH,
  DEBT: CASH,
  DEPOSIT: CASH,
  DEPOSIT_KEEP: M,
  DRAWER: M,
  PAYOUT: M,
  CHANNEL_IMPORT: M,
  INVOICE_ASK: CASH,
  INVOICE: M,
  SOLD_OUT: [...CASH, 'KITCHEN'],
  MENU: M,
  STORE_PRICE: M,
  STOCK_IN: [...M, 'WAREHOUSE'],
  STOCK_OUT: [...M, 'KITCHEN', 'WAREHOUSE'],
  STOCK_VIEW: M,
  STOCK_DECIDE: M,
  PURCHASE: M,
  RECIPE: M,
  LOOKUP: CASH,
  CUSTOMERS: M,
  REPORTS: M,
  ALERTS: M,
  STAFF: M,
  WORKER_PAY: M,
  TABLE_SETUP: M,
  WEB_SHOP: M,
  PRINT_SETUP: M,
}

/** Tắt một việc thì các việc này cũng tắt theo; máy chủ tự thêm, ở đây để màn hình nói trước. */
const DEPENDENTS: Partial<Record<Right, Right[]>> = {
  SHIFT: ['COUNTER', 'RETURN', 'CASH_MOVE', 'CREDIT', 'DEBT', 'DEPOSIT', 'CHANNEL_IMPORT'],
  ORDER: ['COUNTER'],
}

/** Việc đang giữ việc này lại, nếu có: bật nó thì phải bật việc kia trước. */
export const heldBackBy = (right: Right, denied: readonly Right[]) =>
  denied.find((d) => DEPENDENTS[d]?.includes(right))

export const withDependents = (denied: readonly Right[]): Right[] => [
  ...new Set(denied.flatMap((d) => [d, ...(DEPENDENTS[d] ?? [])])),
]

/** Vai trò có ít nhất một trong các quyền này và chủ quán chưa tắt. Chỉ để gọn màn hình. */
export const can = (
  { roles, denied }: Pick<MyTenant, 'roles' | 'denied'>,
  ...any: readonly Right[]
) =>
  roles.includes('OWNER') ||
  any.some((r) => !denied.includes(r) && HOLDERS[r].some((job) => roles.includes(job)))

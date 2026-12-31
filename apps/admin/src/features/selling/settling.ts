import type { OrderView, StoreRules } from '@/api/generated/api'

type Bill = Pick<OrderView, 'status' | 'due' | 'discounts' | 'lines'>
type Rules = Pick<StoreRules, 'serveFirst' | 'hidden'>

/** Số phần bếp chưa báo xong. Cửa hàng không dùng màn hình bếp thì không ai báo, nên không tính. */
export const cookingOf = (bills: Pick<OrderView, 'lines'>[], { hidden }: Pick<Rules, 'hidden'>) =>
  hidden.includes('SHOW_KITCHEN')
    ? 0
    : bills
        .flatMap((b) => b.lines)
        .filter((l) => !l.goods && (l.status === 'SENT' || l.status === 'PREPARING'))
        .reduce((sum, l) => sum + l.quantity, 0)

/** Bill đóng được ngay mà không ai phải làm gì thêm (docs/specs/TEN-12, quy tắc 5). */
export const readyToClose = (bill: Bill, rules: Rules): boolean =>
  bill.status === 'OPEN' &&
  bill.due === 0 &&
  !bill.discounts.some((d) => d.pending) &&
  !bill.lines.some((l) => l.pendingCancel) &&
  (rules.serveFirst
    ? bill.lines.every((l) => l.status === 'SERVED' || l.status === 'VOIDED')
    : cookingOf([bill], rules) === 0)

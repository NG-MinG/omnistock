import {
  useListCancelRequests,
  useListCashApprovals,
  useListDiscountRequests,
  useListStockApprovals,
} from '@/api/generated/api'
import { can, type Right } from '@/session/rights'
import { useTenant } from '@/session/tenant'

/** Số việc ở màn "Cần duyệt". Menu và "Trong ngày" dùng chung để không bao giờ lệch nhau. */
export function usePendingApprovals(storeId: string): number {
  const tenant = useTenant()
  const when = (right: Right) => ({
    query: { refetchInterval: 15_000, enabled: can(tenant, right) },
  })
  const lists = [
    useListCancelRequests(storeId, when('CANCEL_DECIDE')).data,
    useListCashApprovals(storeId, when('MONEY_DECIDE')).data,
    useListDiscountRequests(storeId, when('DISCOUNT_DECIDE')).data,
    useListStockApprovals(storeId, when('STOCK_DECIDE')).data,
  ]
  return lists.reduce((sum, list) => sum + (list?.length ?? 0), 0)
}

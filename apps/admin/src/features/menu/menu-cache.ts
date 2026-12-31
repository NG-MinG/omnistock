import { useQueryClient } from '@tanstack/react-query'
import { getGetMenuQueryKey, getMenu } from '@/api/generated/api'

export function useMenuCache() {
  const queries = useQueryClient()
  return {
    /** Đọc thẳng máy chủ, bỏ qua bản đang giữ. */
    latest: () =>
      queries.fetchQuery({
        queryKey: getGetMenuQueryKey(),
        queryFn: () => getMenu(),
        staleTime: 0,
      }),
    /** Đổi thực đơn chung có thể đổi cả thực đơn từng cửa hàng và lịch sử giá. */
    changed: () => queries.invalidateQueries(),
  }
}

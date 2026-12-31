import { useSearch } from '@tanstack/react-router'

/**
 * Đang xem phần nào của danh sách đơn. Đi theo cả vào trang của đơn, để nút quay lại về đúng chỗ.
 * `date`: đơn của ngày đó. `q`: đang tìm theo mặt hàng, có thể rỗng.
 */
export type ListPlace = { date?: string; q?: string }

export const readListPlace = (search: Record<string, unknown>): ListPlace => ({
  ...(/^\d{4}-\d{2}-\d{2}$/.test(String(search.date)) && { date: String(search.date) }),
  // Mã vạch toàn số nên trình duyệt đọc lại thành số.
  ...(search.q !== undefined && { q: String(search.q).slice(0, 200) }),
})

export const useListPlace = () => readListPlace(useSearch({ strict: false }))

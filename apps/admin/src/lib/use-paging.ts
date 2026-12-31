import { useState } from 'react'

export const PAGE_SIZES = [20, 50, 100] as const
const SIZE_KEY = 'so-dong'

const savedSize = () => {
  const saved = Number(localStorage.getItem(SIZE_KEY))
  return PAGE_SIZES.find((s) => s === saved) ?? PAGE_SIZES[0]
}

/**
 * Chia danh sách thành trang. Lọc bớt hay đổi thứ tự thì về trang đầu (`key` đổi); dữ liệu tự tải
 * lại thì ở nguyên trang đang xem.
 */
export function usePaging(total: number, key = '') {
  const [at, setAt] = useState({ page: 1, key })
  const [size, setSize] = useState<number>(savedSize)
  const pages = Math.max(1, Math.ceil(total / size))
  const page = at.key === key ? Math.min(at.page, pages) : 1
  const from = (page - 1) * size
  return {
    page,
    pages,
    size,
    total,
    from,
    to: Math.min(total, from + size),
    setPage: (next: number) => setAt({ page: Math.min(Math.max(1, next), pages), key }),
    setSize: (next: number) => {
      localStorage.setItem(SIZE_KEY, String(next))
      setSize(next)
      // Giữ dòng đầu đang xem ở lại trên màn hình.
      setAt({ page: Math.floor(from / next) + 1, key })
    },
  }
}

export type Paging = ReturnType<typeof usePaging>

/** Các số trang hiện ra: đầu, cuối, quanh trang đang xem; `null` là chỗ rút gọn. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const near = new Set([1, pages, page - 1, page, page + 1])
  if (page <= 3) for (const p of [2, 3, 4]) near.add(p)
  if (page >= pages - 2) for (const p of [pages - 3, pages - 2, pages - 1]) near.add(p)
  const shown = [...near].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b)
  return shown.flatMap((p, i) => {
    const before = shown[i - 1]
    if (before === undefined || p === before + 1) return [p]
    return p === before + 2 ? [p - 1, p] : [null, p]
  })
}

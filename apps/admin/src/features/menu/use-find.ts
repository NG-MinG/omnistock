import { useState } from 'react'
import { searchKey } from '@/lib/format'
import type { MenuView } from './menu-page'

/** Ô tìm tự giữ chữ đang gõ (bộ gõ tiếng Việt cần vậy); đổi khóa là cách làm nó trống lại. */
export function useFind({ search, onSearch }: MenuView) {
  const [clears, setClears] = useState(0)
  return {
    filter: search.filter ?? 'all',
    onFilter: (filter: string) =>
      void onSearch(
        ({ filter: _, ...rest }) => (filter === 'all' ? rest : { ...rest, filter }),
        true,
      ),
    find: searchKey(search.q ?? ''),
    inputKey: clears,
    clear: async () => {
      await onSearch(({ q: _, filter: __, ...rest }) => rest) // ô mới lấy chữ ban đầu từ URL, nên URL phải đổi trước
      setClears((n) => n + 1)
    },
  }
}

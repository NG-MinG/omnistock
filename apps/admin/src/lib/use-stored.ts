import { useState } from 'react'

/** Lựa chọn cách xem, nhớ trên máy này. Không để dữ liệu của cửa hàng hay của khách ở đây. */
export function useStored<T extends string>(key: string, first: T, fits: (v: string) => v is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const kept = localStorage.getItem(`xem.${key}`)
      return kept !== null && fits(kept) ? kept : first
    } catch {
      return first // trình duyệt chặn lưu
    }
  })
  const keep = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(`xem.${key}`, next)
    } catch {
      // Không nhớ được thì vẫn đổi cho lần này.
    }
  }
  return [value, keep] as const
}

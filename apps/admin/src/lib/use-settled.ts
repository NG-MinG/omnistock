import { useEffect, useState } from 'react'

/** Giá trị sau khi người dùng ngừng gõ một nhịp, để không hỏi máy chủ theo từng chữ. */
export function useSettled<T>(value: T, pause = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), pause)
    return () => clearTimeout(timer)
  }, [value, pause])
  return settled
}

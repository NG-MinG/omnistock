import { useSyncExternalStore } from 'react'

const wide = matchMedia('(min-width: 1024px)')
const subscribe = (changed: () => void) => {
  wide.addEventListener('change', changed)
  return () => wide.removeEventListener('change', changed)
}

/** Đủ chỗ cho giỏ mặt hàng mở sẵn cạnh danh sách hàng. */
export const useWide = () => useSyncExternalStore(subscribe, () => wide.matches)

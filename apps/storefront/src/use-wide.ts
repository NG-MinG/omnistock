import { useSyncExternalStore } from 'react'

const wide = matchMedia('(min-width: 1024px)')
const subscribe = (changed: () => void) => {
  wide.addEventListener('change', changed)
  return () => wide.removeEventListener('change', changed)
}

/** Đủ chỗ cho giỏ món mở sẵn cạnh thực đơn. */
export const useWide = () => useSyncExternalStore(subscribe, () => wide.matches)

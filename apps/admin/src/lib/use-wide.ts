import { useSyncExternalStore } from 'react'

function watch(query: string) {
  const media = matchMedia(query)
  const subscribe = (changed: () => void) => {
    media.addEventListener('change', changed)
    return () => media.removeEventListener('change', changed)
  }
  return () => useSyncExternalStore(subscribe, () => media.matches)
}

/** Đủ rộng để xếp thành bảng. Cùng mốc với `md:`. */
export const useWide = watch('(min-width: 768px)')

/** Thanh trên còn chỗ cho một lời nhắc. Cùng mốc với `xl:`. */
export const useRoomy = watch('(min-width: 1280px)')

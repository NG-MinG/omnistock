import { useEffect, useState } from 'react'

const TICK = 10_000

/**
 * Vẽ lại đều đặn, cho màn hình nói "12 phút" hay mở nút khi tới giờ. Tải lại dữ liệu không thay được
 * việc này: dữ liệu giống hệt lần trước thì React Query không vẽ lại, nên số phút đứng yên.
 */
export function useClock() {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), TICK)
    return () => clearInterval(timer)
  }, [])
}

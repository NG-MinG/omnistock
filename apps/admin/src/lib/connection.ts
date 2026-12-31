import { ApiError } from '@omnistock/shared/request'
import { useSyncExternalStore } from 'react'

/** Máy chủ có trả lời lần gọi gần nhất không. Dải báo ở khung trang đọc từ đây. */
let downSince: number | null = null
const listeners = new Set<() => void>()

function change(next: number | null) {
  if ((next === null) === (downSince === null)) return
  downSince = next
  for (const tell of listeners) tell()
}

/** Cổng vào trả 502, 503, 504 khi máy chủ phía sau tắt: với người dùng cũng là mất kết nối. */
export const isUnreachable = (error: unknown) =>
  error instanceof ApiError && (error.code === 'NETWORK' || [502, 503, 504].includes(error.status))

export async function watched<T>(call: Promise<T>): Promise<T> {
  try {
    const answer = await call
    change(null)
    return answer
  } catch (error) {
    if (isUnreachable(error)) change(downSince ?? Date.now())
    else if (error instanceof ApiError && error.status > 0) change(null)
    throw error
  }
}

addEventListener('offline', () => change(Date.now()))

const subscribe = (tell: () => void) => {
  listeners.add(tell)
  return () => listeners.delete(tell)
}

/** Mất kết nối từ lúc nào; `null` là đang thông. */
export const useDownSince = () => useSyncExternalStore(subscribe, () => downSince)

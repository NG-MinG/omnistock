import { ApiError } from '@omnistock/shared/request'
import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { useDownSince, watched } from './connection'

const fail = (status: number, code: string) => Promise.reject(new ApiError(status, code, 'lỗi'))

test('báo mất kết nối khi máy chủ không trả lời, thông lại khi có bất kỳ câu trả lời nào', async () => {
  const { result } = renderHook(() => useDownSince())
  expect(result.current).toBeNull()

  await act(() => watched(fail(0, 'NETWORK')).catch(() => {}))
  const since = result.current
  expect(since).not.toBeNull()
  await act(() => watched(fail(503, 'HTTP_503')).catch(() => {}))
  expect(result.current).toBe(since) // vẫn là lần mất đầu tiên

  await act(() => watched(fail(403, 'HTTP_403')).catch(() => {}))
  expect(result.current).toBeNull() // bị từ chối cũng là máy chủ có trả lời

  // Ảnh đọc không được là lỗi ở máy, không phải mạng.
  await act(() => watched(fail(0, 'PHOTO_UNREADABLE')).catch(() => {}))
  expect(result.current).toBeNull()

  act(() => void dispatchEvent(new Event('offline')))
  expect(result.current).not.toBeNull()
  await act(() => watched(Promise.resolve('ok')))
  expect(result.current).toBeNull()
})

import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import { pageNumbers, usePaging } from './use-paging'

beforeEach(() => localStorage.clear())

test('số trang: rút gọn ở giữa, không rút gọn khi chỉ thiếu một số', () => {
  expect(pageNumbers(1, 1)).toEqual([1])
  expect(pageNumbers(2, 5)).toEqual([1, 2, 3, 4, 5])
  expect(pageNumbers(1, 20)).toEqual([1, 2, 3, 4, null, 20])
  expect(pageNumbers(10, 20)).toEqual([1, null, 9, 10, 11, null, 20])
  expect(pageNumbers(20, 20)).toEqual([1, null, 17, 18, 19, 20])
})

test('lọc thì về trang đầu, dữ liệu tự tải lại thì ở nguyên trang', () => {
  const { result, rerender } = renderHook(({ total, key }) => usePaging(total, key), {
    initialProps: { total: 95, key: '' },
  })
  act(() => result.current.setPage(3))
  expect(result.current).toMatchObject({ page: 3, pages: 5, from: 40, to: 60 })
  rerender({ total: 96, key: '' })
  expect(result.current.page).toBe(3)
  rerender({ total: 41, key: '' })
  expect(result.current).toMatchObject({ page: 3, from: 40, to: 41 })
  rerender({ total: 41, key: 'pho' })
  expect(result.current.page).toBe(1)
})

test('bớt dòng thì không kẹt ở trang trống; đổi cỡ trang vẫn thấy dòng đang xem', () => {
  const { result, rerender } = renderHook(({ total }) => usePaging(total), {
    initialProps: { total: 95 },
  })
  act(() => result.current.setPage(5))
  rerender({ total: 21 })
  expect(result.current).toMatchObject({ page: 2, from: 20, to: 21 })
  rerender({ total: 95 })
  act(() => result.current.setPage(4))
  act(() => result.current.setSize(50))
  expect(result.current).toMatchObject({ page: 2, from: 50, to: 95 })
})

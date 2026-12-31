import { afterEach, expect, test } from 'vitest'
import { ApiError } from '@/api/http'
import { errorText } from './form'
import { speakAs } from './wording'

afterEach(() => speakAs('FOOD'))

test('câu cố định đổi theo ngành, câu có tên hàng thì giữ nguyên', () => {
  const fixed = new ApiError(409, 'NOTHING_TO_DISCOUNT', 'Đơn chưa có món nào tính tiền')
  const named = new ApiError(409, 'NAME_TAKEN', 'Đã có nguyên liệu tên Khăn quán ăn')
  expect(errorText(fixed)).toBe('Đơn chưa có món nào tính tiền')
  speakAs('RETAIL')
  expect(errorText(fixed)).toBe('Đơn chưa có mặt hàng nào tính tiền')
  expect(errorText(named)).toBe('Đã có nguyên liệu tên Khăn quán ăn')
})

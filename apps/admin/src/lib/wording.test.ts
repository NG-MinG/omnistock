import { afterEach, expect, test } from 'vitest'
import { say, speakAs } from './wording'

afterEach(() => speakAs('FOOD'))

test('quán ăn giữ nguyên câu chữ', () => {
  expect(say('Thêm món vào thực đơn của quán')).toBe('Thêm món vào thực đơn của quán')
})

test.each([
  ['Thêm món', 'Thêm hàng'],
  ['Thêm nhóm món', 'Thêm nhóm hàng'],
  ['Đã thêm 12 món', 'Đã thêm 12 mặt hàng'],
  ['Không có món nào khớp.', 'Không có mặt hàng nào khớp.'],
  ['Thực đơn còn trống.', 'Hàng hóa còn trống.'],
  ['Món bán chạy', 'Hàng bán chạy'],
  ['Chủ quán', 'Chủ cửa hàng'],
  ['Áp dụng ở mọi cửa hàng của quán', 'Áp dụng ở mọi chi nhánh của cửa hàng'],
  ['Tiền và ca', 'Tiền và ca'],
])('bán lẻ: %s → %s', (food, retail) => {
  speakAs('RETAIL')
  expect(say(food)).toBe(retail)
})

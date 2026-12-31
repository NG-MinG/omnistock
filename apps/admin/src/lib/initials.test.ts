import { expect, test } from 'vitest'
import { initials } from './initials'

test.each([
  ['Nguyễn Thị Lan', 'NL'],
  ['lan', 'l'],
  ['Đỗ Ánh', 'ĐÁ'],
  ['  Trần   Văn  Ổn ', 'TỔ'],
  ['chu.quan@gmail.com', 'c'],
  ['Phương Anh (chi nhánh 2)', 'PA'],
  ['', ''],
])('%s viết tắt là %s', (name, short) => {
  expect(initials(name)).toBe(short)
})

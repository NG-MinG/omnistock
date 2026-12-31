import { beforeEach, expect, test, vi } from 'vitest'
import { readVisit } from './visit'

const a = 'a'.repeat(43)
const b = 'b'.repeat(43)
beforeEach(() => localStorage.clear())

test('mở lại cùng mã thì giữ khóa, quét mã khác thì đổi', () => {
  const first = readVisit(`#${a}`, localStorage)
  expect(readVisit(`#${a}`, localStorage)).toEqual(first)
  expect(readVisit(`#${b}`, localStorage)?.key).not.toBe(first?.key)
  expect(readVisit(`#${a}`, localStorage)?.key).not.toBe(first?.key)
})

test('đường dẫn không có mã đúng dạng thì không gọi máy chủ', () => {
  for (const hash of ['', '#', '#ngan', `#${a}x`, '#<script>']) {
    expect(readVisit(hash, localStorage)).toBeNull()
  }
})

test('chỗ lưu hỏng hoặc bị chặn vẫn gọi món được', () => {
  localStorage.setItem('omnistock.ban', '{hỏng')
  expect(readVisit(`#${a}`, localStorage)?.code).toBe(a)
  const blocked = {
    getItem: vi.fn(() => {
      throw new Error('chặn')
    }),
    setItem: vi.fn(() => {
      throw new Error('chặn')
    }),
  } as unknown as Storage
  expect(readVisit(`#${a}`, blocked)?.code).toBe(a)
  expect(readVisit(`#${a}`, undefined)?.code).toBe(a)
})

test('trang đặt hàng: mỗi cửa hàng giữ một khóa riêng, không lẫn với bàn', () => {
  const table = readVisit(`#${a}`, localStorage)
  const shop = readVisit(`#shop=${a}`, localStorage)
  expect(shop).toMatchObject({ place: 'shop', code: a })
  expect(shop?.key).not.toBe(table?.key)
  expect(readVisit(`#shop=${b}`, localStorage)?.key).not.toBe(shop?.key)
  expect(readVisit(`#shop=${a}`, localStorage)).toEqual(shop)
  expect(readVisit(`#${a}`, localStorage)).toEqual(table)
  expect(readVisit('#shop=ngan', localStorage)).toBeNull()
  const bill = readVisit(`#bill=${a}`, localStorage)
  expect(bill).toMatchObject({ place: 'bill', code: a })
  expect(bill?.key).not.toBe(shop?.key)
  expect(readVisit(`#bill=${a}`, localStorage)).toEqual(bill)
})

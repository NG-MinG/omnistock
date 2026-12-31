import { beforeEach, expect, test, vi } from 'vitest'
import { readShopLink, readVisit } from './visit'

const a = 'a'.repeat(43)
const b = 'b'.repeat(43)
beforeEach(() => localStorage.clear())

test('mở lại cùng mã thì giữ khóa, mã khác thì khóa khác', () => {
  const first = readVisit(`#shop=${a}`, localStorage)
  expect(readVisit(`#shop=${a}`, localStorage)).toEqual(first)
  expect(readVisit(`#shop=${b}`, localStorage)?.key).not.toBe(first?.key)
})

test('đường dẫn không có mã đúng dạng thì không gọi máy chủ', () => {
  for (const hash of ['', '#', '#ngan', `#${a}`, `#shop=${a}x`, '#<script>']) {
    expect(readVisit(hash, localStorage)).toBeNull()
  }
})

test('chỗ lưu hỏng hoặc bị chặn vẫn đặt hàng được', () => {
  localStorage.setItem(`omnistock.shop.${a}`, '{hỏng')
  expect(readVisit(`#shop=${a}`, localStorage)?.code).toBe(a)
  const blocked = {
    getItem: vi.fn(() => {
      throw new Error('chặn')
    }),
    setItem: vi.fn(() => {
      throw new Error('chặn')
    }),
  } as unknown as Storage
  expect(readVisit(`#shop=${a}`, blocked)?.code).toBe(a)
  expect(readVisit(`#shop=${a}`, undefined)?.code).toBe(a)
})

test('trang đặt hàng và phiếu cùng mã vẫn hai khóa riêng', () => {
  const shop = readVisit(`#shop=${a}`, localStorage)
  expect(shop).toMatchObject({ place: 'shop', code: a })
  const bill = readVisit(`#bill=${a}`, localStorage)
  expect(bill).toMatchObject({ place: 'bill', code: a })
  expect(bill?.key).not.toBe(shop?.key)
  expect(readVisit(`#bill=${a}`, localStorage)).toEqual(bill)
})

test('đường dẫn trong bài đăng nói kênh và mặt hàng, cùng một khóa với đường dẫn thường', () => {
  const item = '0191d8a0-7a3b-7c11-9b55-3f1c2d4e5f60'
  const hash = `#shop=${a}&from=facebook&item=${item}`
  expect(readVisit(hash, localStorage)).toEqual(readVisit(`#shop=${a}`, localStorage))
  expect(readShopLink(hash)).toEqual({ channel: 'FACEBOOK', item })
  expect(readShopLink(`#shop=${a}`)).toEqual({})
  for (const extra of ['from=shopee&item=1', 'from=toString', 'x=<script>', '']) {
    expect(readVisit(`#shop=${a}&${extra}`, localStorage)?.code).toBe(a)
    expect(readShopLink(`#shop=${a}&${extra}`)).toEqual({})
  }
  expect(readVisit(`#${a}&from=zalo`, localStorage)).toBeNull()
  expect(readVisit(`#bill=${a}&from=zalo`, localStorage)).toBeNull()
})

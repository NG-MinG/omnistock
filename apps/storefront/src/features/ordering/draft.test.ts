import { addToCart } from '@omnistock/shared/cart'
import { beforeEach, expect, test, vi } from 'vitest'
import type { GuestMenu } from '@/api/generated/api'
import { loadDraft, saveDraft } from './draft'

const menuWith = (soldOut: boolean, price = 50_000, serving = true) =>
  ({
    categories: [
      {
        id: 'c',
        name: 'Hàng',
        serving,
        items: [{ id: 'pho', name: 'Phở', price, soldOut, optionGroupIds: [] }],
      },
    ],
    optionGroups: [],
  }) as unknown as GuestMenu
const pho = { id: 'pho', name: 'Phở', price: 50_000, optionGroupIds: [] }
const cart = addToCart([], { item: pho, options: [], quantity: 2, note: 'không hành' })

beforeEach(() => {
  sessionStorage.clear()
  vi.useRealTimers()
})

test('tải lại trang: còn hàng đã chọn, còn mã lượt, giá theo danh sách mới', () => {
  saveDraft(sessionStorage, 'ban-1', 'luot-1', cart)
  const back = loadDraft(sessionStorage, 'ban-1', menuWith(false, 55_000))
  expect(back?.round).toBe('luot-1')
  expect(back?.cart).toMatchObject([{ quantity: 2, note: 'không hành', item: { price: 55_000 } }])
  expect(back?.dropped).toBe(false)
})

test('hàng vừa hết hoặc hết giờ bán thì bỏ ra và báo', () => {
  saveDraft(sessionStorage, 'ban-1', 'luot-1', cart)
  expect(loadDraft(sessionStorage, 'ban-1', menuWith(true))).toMatchObject({
    cart: [],
    dropped: true,
  })
  expect(loadDraft(sessionStorage, 'ban-1', menuWith(false, 50_000, false))).toMatchObject({
    cart: [],
    dropped: true,
  })
})

test('cửa hàng khác, để quá lâu, đã gửi hoặc dữ liệu hỏng thì không lấy lại', () => {
  saveDraft(sessionStorage, 'ban-1', 'luot-1', cart)
  expect(loadDraft(sessionStorage, 'ban-2', menuWith(false))).toBeNull()
  vi.useFakeTimers({ now: Date.now() + 3 * 60 * 60 * 1000 })
  expect(loadDraft(sessionStorage, 'ban-1', menuWith(false))).toBeNull()
  vi.useRealTimers()
  saveDraft(sessionStorage, 'ban-1', 'luot-1', [])
  expect(sessionStorage.length).toBe(0)
  sessionStorage.setItem('omnistock.gio', '{hỏng')
  expect(loadDraft(sessionStorage, 'ban-1', menuWith(false))).toBeNull()
})

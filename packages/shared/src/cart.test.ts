import { expect, test } from 'vitest'
import { addToCart, changeQuantity, lineAmount, optionProblem, toRound } from './cart'

const option = (id: string, price: number) => ({ id, name: id, price, soldOut: false })
const small = option('nho', 0)
const large = option('lon', 5000)
const tea = {
  id: 'tra',
  name: 'Trà',
  price: 20000,
  optionGroupIds: ['co'],
}
const menu = {
  optionGroups: [{ id: 'co', name: 'Cỡ', minSelect: 1, maxSelect: 1, options: [small, large] }],
}

test('cùng món cùng tùy chọn thì cộng dồn, khác ghi chú thì tách dòng', () => {
  let cart = addToCart([], { item: tea, options: [large], quantity: 1, note: '' })
  cart = addToCart(cart, { item: tea, options: [large], quantity: 2, note: ' ' })
  cart = addToCart(cart, { item: tea, options: [large], quantity: 1, note: 'ít đá' })
  expect(cart.map((l) => l.quantity)).toEqual([3, 1])
  expect(cart[0] && lineAmount(cart[0])).toBe(75000)
  expect(toRound(cart)[1]).toEqual({
    itemId: 'tra',
    optionIds: ['lon'],
    quantity: 1,
    note: 'ít đá',
  })
  expect(changeQuantity(cart, cart[1]?.key ?? '', -1)).toHaveLength(1)
})

test('báo đúng nhóm chưa chọn đủ', () => {
  expect(optionProblem(menu, tea, new Set())).toBe('Cỡ: chọn ít nhất 1')
  expect(optionProblem(menu, tea, new Set(['nho', 'lon']))).toBe('Cỡ: chọn nhiều nhất 1')
  expect(optionProblem(menu, tea, new Set(['lon']))).toBeUndefined()
})

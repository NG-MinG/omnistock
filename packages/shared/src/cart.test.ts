import { expect, test } from 'vitest'
import { addToCart, changeQuantity, lineAmount, optionProblem, toRound, workedBy } from './cart'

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

test('mỗi người làm một dòng, đổi về cùng người thì dồn lại', () => {
  const wash = { ...tea, id: 'goi', service: true }
  const line = { item: wash, options: [], quantity: 1, note: '' }
  let cart = addToCart([], line)
  cart = workedBy(cart, cart[0]?.key ?? '', 'hoa')
  cart = addToCart(cart, line)
  expect(cart.map((l) => l.workerId)).toEqual(['hoa', undefined])
  expect(toRound(cart)[0]).toMatchObject({ itemId: 'goi', workerId: 'hoa' })
  expect(toRound(cart)[1]).not.toHaveProperty('workerId')

  const merged = workedBy(cart, cart[1]?.key ?? '', 'hoa')
  expect(merged).toHaveLength(1)
  expect(merged[0]).toMatchObject({ workerId: 'hoa', quantity: 2 })

  const cleared = workedBy(merged, merged[0]?.key ?? '', '')
  expect(cleared[0]).not.toHaveProperty('workerId')
  expect(cleared[0]?.quantity).toBe(2)
})

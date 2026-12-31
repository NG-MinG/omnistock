import { expect, it } from 'vitest'
import { contentOf, dishesOf, levelsOf, numbersOf, pasted, presetOf } from './template'

const dish = (group: string, name: string, price = 10_000, unit = '') => ({
  group,
  name,
  price,
  unit,
})

it('gom món về nhóm rồi đọc lại vẫn đủ', () => {
  const content = contentOf(
    [dish('Cà phê', 'Đen'), dish('Đồ uống', 'Suối', 8_000, 'chai'), dish('cà phê', 'Sữa')],
    [],
    [],
  )
  expect(content.groups.map((g) => [g.name, g.dishes.length])).toEqual([
    ['Cà phê', 2],
    ['Đồ uống', 1],
  ])
  expect(content.groups[1]?.dishes[0]).toEqual({ name: 'Suối', price: 8_000, unit: 'chai' })
  expect(dishesOf(content).map((d) => d.name)).toEqual(['Đen', 'Sữa', 'Suối'])
})

it('dán lại món đã có thì thay giá, không thêm dòng', () => {
  const row = { line: 2, group: 'Cà phê', description: '', goods: null }
  const next = pasted(
    [dish('Cà phê', 'Đen')],
    [
      { ...row, name: 'ĐEN', price: 12_000 },
      { ...row, name: 'Sữa', price: 15_000 },
    ],
  )
  expect(next.map((d) => [d.name, d.price])).toEqual([
    ['ĐEN', 12_000],
    ['Sữa', 15_000],
  ])
})

it('số bàn chạy tiếp giữa các khu cùng cách gọi', () => {
  expect(
    numbersOf([
      { name: 'Trệt', called: 'Bàn', count: 10 },
      { name: 'VIP', called: 'Phòng', count: 1 },
      { name: 'Lầu', called: 'bàn', count: 5 },
    ]),
  ).toEqual(['Bàn 1–10', 'Phòng 1', 'bàn 11–15'])
})

it('nhận ra kiểu làm việc từ các mức, mức lạ thì để trống', () => {
  expect(presetOf(levelsOf('lean'))).toBe('lean')
  expect(presetOf(levelsOf('strict'))).toBe('strict')
  expect(presetOf([])).toBe('standard')
  expect(presetOf([{ name: 'PETTY_CASH', value: 7 }])).toBe('')
})

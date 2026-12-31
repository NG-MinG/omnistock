import { expect, it } from 'vitest'
import { contentOf, itemsOf, levelsOf, pasted, presetOf } from './template'

const item = (group: string, name: string, price = 10_000, unit = 'cái') => ({
  group,
  name,
  price,
  unit,
})

it('gom hàng về nhóm rồi đọc lại vẫn đủ', () => {
  const content = contentOf(
    [item('Cà phê hạt', 'Đen'), item('Đồ uống', 'Suối', 8_000, 'chai'), item('cà phê hạt', 'Sữa')],
    [],
  )
  expect(content.groups.map((g) => [g.name, g.items.length])).toEqual([
    ['Cà phê hạt', 2],
    ['Đồ uống', 1],
  ])
  expect(content.groups[1]?.items[0]).toEqual({ name: 'Suối', price: 8_000, unit: 'chai' })
  expect(itemsOf(content).map((d) => d.name)).toEqual(['Đen', 'Sữa', 'Suối'])
})

it('dán lại hàng đã có thì thay giá, không thêm dòng', () => {
  const row = {
    line: 2,
    group: 'Cà phê hạt',
    description: '',
    goods: { unit: 'gói', barcodes: [] },
  }
  const next = pasted(
    [item('Cà phê hạt', 'Đen')],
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

it('nhận ra kiểu làm việc từ các mức, mức lạ thì để trống', () => {
  expect(presetOf(levelsOf('lean'))).toBe('lean')
  expect(presetOf(levelsOf('strict'))).toBe('strict')
  expect(presetOf([])).toBe('standard')
  expect(presetOf([{ name: 'PETTY_CASH', value: 7 }])).toBe('')
})

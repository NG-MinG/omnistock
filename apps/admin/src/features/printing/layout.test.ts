import { describe, expect, it } from 'vitest'
import type { BlockType } from './layout'
import { fill, move, PRESETS, readable, tokens, variableOf } from './layout'

const blocks = (...types: BlockType[]) => types.map((type) => ({ type }))

describe('dòng chữ có biến', () => {
  it('thay biến đúng chỗ', () => {
    expect(
      fill('Cảm ơn {{customer.name}}, đơn {{order.number}}!', {
        'customer.name': 'Chị Hạnh',
        'order.number': '128',
      }),
    ).toBe('Cảm ơn Chị Hạnh, đơn 128!')
  })
  it('thiếu một giá trị thì bỏ cả dòng', () => {
    for (const missing of [undefined, null, '', '  ']) {
      expect(fill('Cảm ơn {{customer.name}}!', { 'customer.name': missing })).toBeNull()
    }
    expect(fill('Đơn {{khong.co}}', {})).toBeNull()
  })
  it('giá trị có dạng biến hay mã thì in nguyên, không thay lần nữa', () => {
    const name = '{{order.total}} <img onerror=x>'
    expect(fill('{{customer.name}}', { 'customer.name': name, 'order.total': '1' })).toBe(name)
  })
  it('đọc được trong danh sách khối', () => {
    expect(readable('Đơn {{order.number}}')).toBe('Đơn [Số đơn]')
    expect(tokens('{{a}}{{b}}')).toEqual([{ variable: 'a' }, { variable: 'b' }])
    expect(variableOf('moi.toanh').label).toBe('moi.toanh')
  })
})

describe('dời khối', () => {
  const bill = blocks('SHOP', 'GOODS', 'SUMS', 'PAID', 'FOOTER')
  it('dời khối thường tới bất cứ đâu', () => {
    expect(move(bill, 4, 0).map((b) => b.type)).toEqual(['FOOTER', 'SHOP', 'GOODS', 'SUMS', 'PAID'])
  })
  it('không cho phần tiền đổi thứ tự, không ra ngoài danh sách', () => {
    expect(move(bill, 1, 2)).toBe(bill)
    expect(move(bill, 3, 0)).toBe(bill)
    expect(move(bill, 0, -1)).toBe(bill)
    expect(move(bill, 4, 5)).toBe(bill)
  })
})

it('mẫu có sẵn giữ đủ khối bắt buộc, chỉ dùng biến có ở mọi loại phiếu', () => {
  const standard = ['LOGO', 'SHOP', 'PHONE', 'TITLE', 'GOODS', 'SUMS', 'PAID', 'FOOTER'] as const
  const required = ['SHOP', 'TITLE', 'GOODS', 'SUMS', 'PAID'] as const
  for (const preset of PRESETS) {
    const built = preset.build({ standard: [...standard], required: [...required] })
    expect(built.map((b) => b.type)).toEqual(expect.arrayContaining([...required]))
    for (const token of built.flatMap((b) => tokens(b.text ?? ''))) {
      if ('variable' in token) expect(token.variable).toMatch(/^(shop|store|print)\./)
    }
  }
})

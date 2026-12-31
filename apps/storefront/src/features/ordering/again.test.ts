import { expect, test } from 'vitest'
import type { GuestMenu } from '@/api/generated/api'
import { orderAgain } from './again'

const item = (name: string, over = {}) => ({
  id: name,
  name,
  price: 20_000,
  soldOut: false,
  optionGroupIds: [],
  goods: false,
  parts: [],
  ...over,
})
const menu: GuestMenu = {
  tenantId: 'q',
  categories: [
    {
      id: 'c1',
      name: 'Đồ uống',
      serving: true,
      ticketOnly: false,
      items: [
        item('Bia'),
        item('Cam', { soldOut: true }),
        item('Trà sữa', { optionGroupIds: ['ly'] }),
        item('Trùng'),
      ],
    },
    {
      id: 'c2',
      name: 'Tối',
      serving: false,
      ticketOnly: false,
      items: [item('Lẩu'), item('Trùng')],
    },
  ],
  buffets: [],
  optionGroups: [
    {
      id: 'ly',
      name: 'Cỡ ly',
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: 'nho', name: 'Nhỏ', price: 0, soldOut: false },
        { id: 'lon', name: 'Lớn', price: 5_000, soldOut: true },
      ],
    },
  ],
}
const again = (name: string, options: string[] = []) => orderAgain(menu, { name, options })

test('gọi thêm lấy đúng món, đúng tùy chọn, một phần, không chép ghi chú cũ', () => {
  expect(again('Bia')).toMatchObject({ item: { id: 'Bia' }, quantity: 1, note: '' })
  expect(again('Trà sữa', ['Nhỏ'])?.options.map((o) => o.id)).toEqual(['nho'])
})

test('không chắc là đúng món thì không cho gọi thêm', () => {
  expect(again('Cam')).toBeNull() // hết
  expect(again('Lẩu')).toBeNull() // ngoài giờ
  expect(again('Trùng')).toBeNull() // hai món cùng tên
  expect(again('Đã bỏ khỏi thực đơn')).toBeNull()
  expect(again('Trà sữa', ['Lớn'])).toBeNull() // tùy chọn đã hết
  expect(again('Trà sữa')).toBeNull() // thiếu tùy chọn bắt buộc
})

import { expect, test } from 'vitest'
import type { MyTenant } from '@/api/generated/api'
import { findShops } from './find-shops'

const shop = (id: string, name: string): MyTenant => ({
  id,
  name,
  kind: 'SHOP',
  role: 'OWNER',
  roles: ['OWNER'],
  denied: [],
  suspended: false,
  planState: 'NONE',
  trade: 'FOOD',
  dayClosesAt: 4,
})
const all = [
  shop('aaaa-1', 'Bún chả Hương'),
  shop('bbbb-2', 'Quán Phở Demo'),
  shop('cccc-3', 'Bún chả Hương'),
  shop('dddd-4', 'Phở Thìn'),
]

test('tìm không cần dấu, khớp đầu tên đứng trước', () => {
  expect(findShops(all, ' pho ').map((s) => s.name)).toEqual(['Phở Thìn', 'Quán Phở Demo'])
})

test('chỉ quán trùng tên mới có mã, và tìm được bằng mã', () => {
  expect(findShops(all, '').map((s) => s.code)).toEqual(['AAAA', undefined, 'CCCC', undefined])
  expect(findShops(all, 'CCCC').map((s) => s.id)).toEqual(['cccc-3'])
})

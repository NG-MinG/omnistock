import { expect, test } from 'vitest'
import type { MyTenant } from '@/api/generated/api'
import { fieldsOf, sortShops } from './shop-order'

const shop = (id: string, name: string, more: Partial<MyTenant> = {}): MyTenant => ({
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
  ...more,
})
const all = [
  shop('1', 'Điện Máy Bà Tư', { trade: 'RETAIL', line: 'ELECTRONICS' }),
  shop('2', 'Cà Phê Góc Phố', { line: 'CAFE' }),
  shop('3', 'Ẩm Thực Quê', { line: 'EATERY' }),
  shop('4', 'Đại lý An', { kind: 'PARTNER' }),
  shop('5', 'Quán Cũ'),
  shop('6', 'Cà Phê Ấm', { line: 'CAFE' }),
]
const names = (list: MyTenant[]) => list.map((t) => t.name)

test('lĩnh vực: chỉ cái đang có, đếm đúng, đại lý đứng cuối', () => {
  expect(fieldsOf(all).map((f) => [f.label, f.count])).toEqual([
    ['Mọi lĩnh vực', 6],
    ['Điện thoại, điện máy', 1],
    ['Quán ăn, nhà hàng', 1],
    ['Cà phê, trà sữa', 2],
    ['Ăn uống', 1],
    ['Đại lý', 1],
  ])
})

test('sắp theo tên đúng bảng chữ cái tiếng Việt, đảo được', () => {
  const up = names(sortShops(all, 'name', []))
  expect(up).toEqual([
    'Ẩm Thực Quê',
    'Cà Phê Ấm',
    'Cà Phê Góc Phố',
    'Đại lý An',
    'Điện Máy Bà Tư',
    'Quán Cũ',
  ])
  expect(names(sortShops(all, 'name-down', []))).toEqual([...up].reverse())
})

test('mở gần đây lên trước, chưa mở lần nào thì theo tên', () => {
  const visits = ['5', '1']
  expect(names(sortShops(all, 'recent', visits)).slice(0, 3)).toEqual([
    'Quán Cũ',
    'Điện Máy Bà Tư',
    'Ẩm Thực Quê',
  ])
})

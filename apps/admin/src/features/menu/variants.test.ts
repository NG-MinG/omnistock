import { expect, test } from 'vitest'
import type { ProductView } from '@/api/generated/api'
import { type AxisDraft, readProduct, rowsOf, toVariants, withDrafts } from './variants'

const axis = (name: string, ...texts: string[]): AxisDraft => ({
  name,
  id: name,
  values: texts.map((text) => ({ id: text, text })),
})
const product: ProductView = {
  id: 'p',
  categoryId: 'c',
  name: 'Áo',
  position: 0,
  active: true,
  unit: 'cái',
  axes: ['Màu', 'Cỡ'],
  variants: [
    { id: 'dm', values: ['Đỏ', 'M'], price: 100, barcodes: ['111'], active: true },
    { id: 'dl', values: ['Đỏ', 'L'], price: 120, barcodes: [], active: false },
    { id: 'xm', values: ['Xanh', 'M'], price: 100, barcodes: [], active: true },
  ],
}

test('hai thuộc tính ra mọi tổ hợp, bỏ giá trị trống', () => {
  const axes = [axis('Màu', 'Đỏ', 'Xanh', ' '), axis('Cỡ', 'M', 'L')]
  const rows = rowsOf(axes, withDrafts(axes, {}))
  expect(rows.map((r) => r.values.join(' '))).toEqual(['Đỏ M', 'Đỏ L', 'Xanh M', 'Xanh L'])
})

test('thêm giá trị giữ nguyên mã của loại đã có', () => {
  const first = [axis('Cỡ', 'M')]
  const drafts = withDrafts(first, {})
  const next = withDrafts([axis('Cỡ', 'M', 'L')], drafts)
  expect(next.M?.id).toBe(drafts.M?.id)
  expect(Object.keys(next)).toHaveLength(2)
})

test('đọc rồi ghi lại ra đúng bản cũ; tổ hợp chưa từng có thì không tự tạo', () => {
  const { axes, drafts, price } = readProduct(product)
  expect(price).toBe(100)
  const rows = rowsOf(axes, drafts)
  expect(rows).toHaveLength(4)
  expect(toVariants(rows, price)).toEqual(product.variants)
})

test('đổi giá chung chỉ kéo theo loại đang theo giá chung', () => {
  const { axes, drafts } = readProduct(product)
  expect(toVariants(rowsOf(axes, drafts), 150).map((v) => v.price)).toEqual([150, 120, 150])
})

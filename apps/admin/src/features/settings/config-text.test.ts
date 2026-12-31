import { expect, it } from 'vitest'
import type { SettingView } from '@/api/generated/api'
import { hasLongNumber, lineText } from './config-text'
import { isEdited } from './parts'

const waits = {
  name: 'WEB_ORDER_WAITS',
  group: 'WEB_ORDER',
  unit: 'MINUTES',
  standard: 30,
  min: 5,
  max: 120,
  shopWide: false,
  shop: 45,
  stores: [{ storeId: 'a', value: 30 }],
} as SettingView

it('viết chỗ khác nhau thành lời', () => {
  expect(
    lineText('LEVELS', { field: 'WEB_ORDER_WAITS', from: '20', to: null }, [waits], true),
  ).toMatchObject({ from: '20 phút', to: 'Theo mức chung' })
  expect(lineText('WEB_SHOP', { field: 'OPENS_AT', from: '450', to: '1320' }, [], true)).toEqual({
    label: 'Mở nhận đơn lúc',
    from: '07:30',
    to: '22:00',
  })
  // Tên khu do quán đặt, có chữ "món" cũng giữ nguyên.
  expect(lineText('WEB_SHOP', { field: 'ZONE', of: 'Chợ Món', to: '15000' }, [], true).label).toBe(
    'Phí giao, Chợ Món',
  )
})

it('bỏ trống ở mức chung là mặc định, và mục trên menu được gọi rõ', () => {
  const line = { field: 'SHOW_TABLES', from: null, to: '0' }
  const tables = { ...waits, name: 'SHOW_TABLES', unit: 'SWITCH' } as SettingView
  expect(lineText('LEVELS', line, [tables], false)).toEqual({
    label: 'Mục Bàn',
    from: 'Mặc định',
    to: 'Tắt',
  })
})

it('mức phần mềm không còn dùng vẫn đọc được', () => {
  expect(lineText('LEVELS', { field: 'GONE_LEVEL', from: '1', to: '2' }, [], true).label).toBe(
    'Mức đã bỏ',
  )
})

it('nhắc khi mẫu in có dãy số dài như số tài khoản', () => {
  const text = (to: string) => [{ field: 'TEXT', to }]
  expect(hasLongNumber('PRINT_BILL', text('STK 0123 456 789'))).toBe(true)
  expect(hasLongNumber('PRINT_BILL', text('Bàn 12, giảm 50.000'))).toBe(false)
  expect(hasLongNumber('LEVELS', text('0123456789'))).toBe(false)
})

it('mức riêng bằng mặc định thì không tính là đã chỉnh', () => {
  expect(isEdited(waits, '')).toBe(true)
  expect(isEdited(waits, 'a')).toBe(false)
  expect(isEdited({ ...waits, shop: null }, '')).toBe(false)
})

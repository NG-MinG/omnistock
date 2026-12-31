import { afterEach, describe, expect, it } from 'vitest'
import { AuditEntryAction, type Change, ChangeField } from '@/api/generated/api'
import { speakAs } from '@/lib/wording'
import { briefOf, changesOf, titleOf } from './audit-text'

const entry = (action: AuditEntryAction, ...changes: Change[]) => ({
  seq: 1,
  at: '2026-12-29T01:00:00Z',
  action,
  changes,
})
const brief = (action: AuditEntryAction, ...changes: Change[]) =>
  briefOf(entry(action, ...changes), []).replaceAll('\u00a0', ' ')

afterEach(() => speakAs('FOOD'))

describe('lời của nhật ký', () => {
  it('việc nào cũng có tên, bán lẻ không nói lời quán ăn', () => {
    for (const trade of ['FOOD', 'RETAIL'] as const) {
      speakAs(trade)
      for (const action of Object.values(AuditEntryAction)) {
        expect(titleOf({ action }), action).not.toBe('')
        if (trade === 'RETAIL')
          expect(titleOf({ action }), action).not.toMatch(/món|quán|thực đơn/i)
      }
    }
  })

  it('nêu giá trước và sau', () => {
    expect(brief('MENU_ITEM_CHANGED', { field: 'PRICE', from: '45000', to: '50000' })).toBe(
      'Giá: 45.000 ₫ → 50.000 ₫',
    )
    expect(brief('STORE_PRICE_CHANGED', { field: 'PRICE', from: '45000' })).toBe(
      'Giá: 45.000 ₫ → bỏ trống',
    )
  })

  it('mã của máy chủ thành lời, chữ người viết giữ nguyên', () => {
    expect(brief('DISCOUNT_APPROVED', { field: 'REASON', to: 'REGULAR_CUSTOMER' })).toBe(
      'Lý do: Khách quen',
    )
    expect(brief('REFUND_APPROVED', { field: 'REASON', to: 'Thu nhầm' })).toBe('Lý do: Thu nhầm')
    expect(brief('MEMBER_ACCESS_CHANGED', { field: 'ROLE', from: 'WAITER', to: 'MANAGER' })).toBe(
      'Vai trò: Phục vụ → Quản lý',
    )
    expect(brief('SHOP_ROLE_CHANGED', { field: 'DENIED', to: 'DISCOUNT, RETURN' })).not.toMatch(
      /DISCOUNT|RETURN/,
    )
  })

  it('trả nợ không hiện số âm, lệch ca thì có', () => {
    expect(brief('SUPPLIER_PAID', { field: 'AMOUNT', to: '-1000' })).toBe('Số tiền: 1.000 ₫')
    expect(brief('SHIFT_CLOSED', { field: 'DIFFERENCE', to: '-1000' })).toBe('Lệch: −1.000 ₫')
  })

  it('kỳ là khoảng ngày, không phải đổi ngày', () => {
    expect(brief('WORKER_PAID', { field: 'PERIOD', from: '2026-12-01', to: '2026-12-15' })).toBe(
      'Kỳ: 01/12/2026 – 15/12/2026',
    )
  })

  it('giá trị lạ không làm hỏng trang', () => {
    for (const field of Object.values(ChangeField)) {
      const [change] = changesOf(entry('OTHER', { field, to: 'lạ' }), [])
      expect(change?.label, field).toBeTruthy()
    }
  })
})

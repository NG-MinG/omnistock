import { describe, expect, it } from 'vitest'
import type { OrderLineView, OrderView } from '@/api/generated/api'
import { cookingOf, readyToClose } from './settling'

const line = (over: Partial<OrderLineView>) =>
  ({ status: 'READY', quantity: 1, goods: false, pendingCancel: null, ...over }) as OrderLineView
const bill = (lines: OrderLineView[], over: Partial<OrderView> = {}) =>
  ({ status: 'OPEN', due: 0, discounts: [], lines, ...over }) as unknown as OrderView
const loose = { serveFirst: false, hidden: [] }

describe('đóng bàn sau khi thu', () => {
  it('bếp xong hết thì đóng được, chưa ghi mang ra cũng được', () => {
    expect(readyToClose(bill([line({}), line({ status: 'VOIDED' })]), loose)).toBe(true)
    expect(readyToClose(bill([line({})]), { ...loose, serveFirst: true })).toBe(false)
    expect(readyToClose(bill([line({ status: 'SERVED' })]), { ...loose, serveFirst: true })).toBe(
      true,
    )
  })

  it('còn món đang nấu thì không, trừ khi cửa hàng không dùng màn hình bếp', () => {
    const cooking = bill([line({ status: 'SENT', quantity: 2 }), line({ status: 'PREPARING' })])
    expect(cookingOf([cooking, cooking], loose)).toBe(6)
    expect(readyToClose(cooking, loose)).toBe(false)
    expect(readyToClose(cooking, { ...loose, hidden: ['SHOW_KITCHEN'] })).toBe(true)
  })

  it('còn thiếu, thu dư hoặc còn việc chờ duyệt thì không', () => {
    expect(readyToClose(bill([], { due: 1 }), loose)).toBe(false)
    expect(readyToClose(bill([], { due: -1 }), loose)).toBe(false)
    expect(readyToClose(bill([line({ pendingCancel: {} as never })]), loose)).toBe(false)
    expect(readyToClose(bill([], { discounts: [{ pending: true } as never] }), loose)).toBe(false)
  })
})

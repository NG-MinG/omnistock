import { describe, expect, it } from 'vitest'
import type { MyTenantRole } from '@/api/generated/api'
import { canOpen, pagesOf, SHIFTS } from './pages'
import { can, HOLDERS, heldBackBy, type Right, withDependents } from './rights'

const ALL = Object.keys(HOLDERS) as Right[]
const who = (role: MyTenantRole, denied: Right[] = []) => ({
  kind: 'SHOP' as const,
  roles: [role],
  denied,
  trade: 'FOOD' as const,
  supportUntil: null,
})
const only = (role: MyTenantRole, ...kept: Right[]) =>
  who(
    role,
    ALL.filter((r) => !kept.includes(r)),
  )
const paths = (person: ReturnType<typeof who>, holdsShift = false) =>
  pagesOf(person, holdsShift).map((p) => p.to.split('/').at(-1))

describe('quyền của người đang dùng', () => {
  it('có đúng 52 quyền', () => expect(ALL).toHaveLength(52))

  it('chủ quán không bị tắt việc nào', () => {
    expect(can(who('OWNER', ALL), 'REPORTS')).toBe(true)
  })

  it('tắt thì mất, việc gốc không có thì cũng không có', () => {
    expect(can(who('CASHIER'), 'SHIFT')).toBe(true)
    expect(can(who('CASHIER', ['SHIFT']), 'SHIFT')).toBe(false)
    expect(can(who('WAITER'), 'SHIFT')).toBe(false)
    expect(can(who('CASHIER', ['SHIFT']), 'SHIFT', 'ORDER')).toBe(true)
  })

  it('tắt thu tiền thì kéo theo bảy việc', () => {
    expect(withDependents(['SHIFT'])).toHaveLength(8)
    expect(heldBackBy('COUNTER', ['ORDER'])).toBe('ORDER')
    expect(heldBackBy('REPORTS', ['SHIFT', 'ORDER'])).toBeUndefined()
  })
})

describe('mục trên menu theo quyền', () => {
  it('còn một việc thì còn mục của việc đó', () => {
    expect(paths(only('MANAGER', 'PURCHASE'))).toContain('purchasing')
    expect(paths(only('MANAGER', 'PURCHASE'))).not.toContain('customers')
    expect(paths(only('MANAGER', 'DAY'))).toContain('reports')
  })

  it('vừa bị tắt thu tiền mà ca còn mở thì vẫn vào đóng được', () => {
    const person = who('CASHIER', withDependents(['SHIFT']))
    expect(paths(person)).not.toContain('shifts')
    expect(paths(person, true)).toContain('shifts')
    expect(canOpen(person, SHIFTS.replace('$tenantId', 'q1'))).toBe(true)
  })

  it('gõ thẳng địa chỉ của mục đã tắt thì không vào được', () => {
    expect(canOpen(who('MANAGER', ['CUSTOMERS']), '/shops/q1/customers')).toBe(false)
    expect(canOpen(who('MANAGER'), '/shops/q1/customers')).toBe(true)
    expect(canOpen(who('WAITER'), '/shops/q1/settings')).toBe(true)
  })
})

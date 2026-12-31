import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MyTenantRole } from '@/api/generated/api'
import { HOLDERS, type Right } from '@/session/rights'
import { AREA_NAMES, AREAS, DUTIES, type Level, levelOf } from './rights'

const find = (id: string) => {
  const found = Object.values(DUTIES)
    .flat()
    .find((d) => d.id === id)
  if (!found) throw new Error(id)
  return found
}

describe('ma trận phân quyền', () => {
  it('gộp việc thì lấy mức cao nhất', () => {
    const both = { roles: ['CASHIER', 'WAREHOUSE'] as MyTenantRole[], denied: [] }
    expect(levelOf(find('receipt'), both)).toBe('yes')
    expect(levelOf(find('discount'), both)).toBe('limited')
    expect(levelOf(find('stock-card'), both)).toBe('no')
  })

  it('quyền đã bớt thì không còn', () => {
    const who = { roles: ['CASHIER'] as MyTenantRole[], denied: ['DISCOUNT' as const] }
    expect(levelOf(find('discount'), who)).toBe('no')
    expect(levelOf(find('refund'), who)).toBe('yes')
  })

  it('mỗi quyền đúng một việc, và cùng người làm như máy chủ', () => {
    const switchable = Object.values(DUTIES)
      .flat()
      .filter((d) => d.right)
    expect(switchable.map((d) => d.right).toSorted()).toEqual(Object.keys(HOLDERS).toSorted())
    for (const d of switchable) {
      const jobs = Object.entries(d.levels).filter(([job, l]) => job !== 'OWNER' && l !== 'no')
      expect(jobs.map(([job]) => job).toSorted(), d.id).toEqual(
        [...HOLDERS[d.right as Right]].toSorted(),
      )
    }
  })

  it('việc không có công tắc thì chỉ chủ cửa hàng làm', () => {
    const fixed = Object.values(DUTIES)
      .flat()
      .filter((d) => !d.right)
    expect(fixed).toHaveLength(7)
    for (const d of fixed) {
      expect(
        Object.values(d.levels).filter((l) => l !== 'no'),
        d.id,
      ).toHaveLength(1)
    }
  })

  it('tài liệu nghiệp vụ mục 9 ghi đúng như bảng này', () => {
    const doc = readFileSync('../../docs/08-nghiep-vu-chuan.md', 'utf8')
    expect(doc).toContain(asMarkdown())
  })
})

const SIGNS: Record<Level, string> = { yes: '✓', limited: 'có mức', own: 'của mình', no: '' }

/** Đỏ ở test trên thì chép phần này vào docs/08-nghiep-vu-chuan.md, giữa hai dòng đánh dấu. */
function asMarkdown() {
  const all = DUTIES
  return AREAS.map((area) =>
    [
      `| ${AREA_NAMES[area]} | Chủ cửa hàng | Quản lý | Thu ngân | Bán hàng | Kho | Tài xế |`,
      '|---|:-:|:-:|:-:|:-:|:-:|:-:|',
      ...all[area].map(
        (d) =>
          `| ${d.label}${d.note ? `. *${d.note}*` : ''} | ${Object.values(d.levels)
            .map((l) => SIGNS[l])
            .join(' | ')} |`,
      ),
    ].join('\n'),
  ).join('\n\n')
}

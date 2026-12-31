import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import type { MyTenantRole } from '@/api/generated/api'
import { speakAs } from '@/lib/wording'
import { HOLDERS, type Right } from '@/session/rights'
import { AREA_NAMES, AREAS, duties, type Level, levelOf } from './rights'

const find = (id: string) => {
  const found = Object.values(duties('FOOD'))
    .flat()
    .find((d) => d.id === id)
  if (!found) throw new Error(id)
  return found
}

afterEach(() => speakAs('FOOD'))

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
    const switchable = Object.values(duties('FOOD'))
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

  it('việc không có công tắc thì chỉ chủ quán làm', () => {
    const fixed = Object.values(duties('FOOD'))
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

  it('bán lẻ không có việc của bàn và bếp', () => {
    speakAs('RETAIL')
    const sell = duties('RETAIL').sell
    expect(sell.map((d) => d.id)).not.toContain('table')
    expect(sell.map((d) => d.label).join()).not.toMatch(/món|bàn/)
  })

  it('tài liệu nghiệp vụ mục 9 ghi đúng như bảng này', () => {
    const doc = readFileSync('../../docs/08-nghiep-vu-chuan.md', 'utf8')
    expect(doc).toContain(asMarkdown())
  })
})

const SIGNS: Record<Level, string> = { yes: '✓', limited: 'có mức', own: 'của mình', no: '' }

/** Đỏ ở test trên thì chép phần này vào docs/08-nghiep-vu-chuan.md, giữa hai dòng đánh dấu. */
function asMarkdown() {
  const all = duties('FOOD')
  return AREAS.map((area) =>
    [
      `| ${AREA_NAMES[area]} | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |`,
      '|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|',
      ...all[area].map(
        (d) =>
          `| ${d.label}${d.note ? `. *${d.note}*` : ''} | ${Object.values(d.levels)
            .map((l) => SIGNS[l])
            .join(' | ')} |`,
      ),
    ].join('\n'),
  ).join('\n\n')
}

import type { TemplateContent } from '@/api/generated/api'
import type { NewItem } from '@/lib/menu-table'
import { PRESETS, type PresetKey } from '@/lib/presets'
import { sameKey } from '@/lib/table'

/** Giới hạn của máy chủ (docs/specs/PAR-4, quy tắc 7). */
export const MOST = { items: 300, groups: 40 }

export type TemplateRow = { group: string; name: string; price: number | null; unit: string }
type Levels = TemplateContent['levels']

export const itemsOf = (content: TemplateContent): TemplateRow[] =>
  content.groups.flatMap((g) =>
    g.items.map((d) => ({ group: g.name, name: d.name, price: d.price, unit: d.unit })),
  )

/** Gom hàng về nhóm, giữ thứ tự nhóm xuất hiện. */
export function groupsOf(items: TemplateRow[]) {
  const groups = new Map<string, { name: string; items: TemplateRow[] }>()
  for (const item of items) {
    const key = sameKey(item.group)
    const group = groups.get(key) ?? { name: item.group, items: [] }
    group.items.push(item)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export const contentOf = (items: TemplateRow[], levels: Levels): TemplateContent => ({
  groups: groupsOf(items).map((g) => ({
    name: g.name,
    items: g.items.map((d) => ({ name: d.name, price: d.price ?? 0, unit: d.unit || 'cái' })),
  })),
  levels,
})

/** Dán thêm bảng: tên đã có thì thay bằng dòng mới, tên mới thì nối vào cuối. */
export function pasted(items: TemplateRow[], rows: NewItem[]): TemplateRow[] {
  const next = new Map(items.map((d) => [sameKey(d.name), d]))
  for (const { group, name, price, goods } of rows) {
    next.set(sameKey(name), { group, name, price, unit: goods?.unit ?? '' })
  }
  return [...next.values()]
}

const PRESET_NAMES = Object.keys(PRESETS) as PresetKey[]

export const levelsOf = (key: PresetKey): Levels =>
  (Object.entries(PRESETS[key].levels) as [Levels[number]['name'], number][]).map(
    ([name, value]) => ({ name, value }),
  )

/** Mẫu lưu các mức, không lưu tên kiểu; mức lạ thì không đoán. */
export const presetOf = (levels: Levels): PresetKey | '' =>
  PRESET_NAMES.find((key) => {
    const wanted = PRESETS[key].levels
    return (
      Object.keys(wanted).length === levels.length &&
      levels.every((l) => wanted[l.name] === l.value)
    )
  }) ?? ''

export const countOf = ({ groups }: TemplateContent) =>
  groups.reduce((sum, g) => sum + g.items.length, 0)

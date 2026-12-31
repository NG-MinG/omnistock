import type { TemplateContent } from '@/api/generated/api'
import type { NewItem } from '@/lib/menu-table'
import { PRESETS, type PresetKey } from '@/lib/presets'
import { sameKey } from '@/lib/table'

/** Giới hạn của máy chủ (docs/specs/PAR-4, quy tắc 7). */
export const MOST = { dishes: 300, groups: 40, areas: 20, tables: 200 }

export type Dish = { group: string; name: string; price: number | null; unit: string }
type Area = TemplateContent['areas'][number]
type Levels = TemplateContent['levels']

export const dishesOf = (content: TemplateContent): Dish[] =>
  content.groups.flatMap((g) =>
    g.dishes.map((d) => ({ group: g.name, name: d.name, price: d.price, unit: d.unit ?? '' })),
  )

/** Gom món về nhóm, giữ thứ tự nhóm xuất hiện. */
export function groupsOf(dishes: Dish[]) {
  const groups = new Map<string, { name: string; dishes: Dish[] }>()
  for (const dish of dishes) {
    const key = sameKey(dish.group)
    const group = groups.get(key) ?? { name: dish.group, dishes: [] }
    group.dishes.push(dish)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export const contentOf = (dishes: Dish[], areas: Area[], levels: Levels): TemplateContent => ({
  groups: groupsOf(dishes).map((g) => ({
    name: g.name,
    dishes: g.dishes.map((d) => ({ name: d.name, price: d.price ?? 0, unit: d.unit || null })),
  })),
  areas,
  levels,
})

/** Dán thêm bảng: tên đã có thì thay bằng dòng mới, tên mới thì nối vào cuối. */
export function pasted(dishes: Dish[], rows: NewItem[]): Dish[] {
  const next = new Map(dishes.map((d) => [sameKey(d.name), d]))
  for (const { group, name, price, goods } of rows) {
    next.set(sameKey(name), { group, name, price, unit: goods?.unit ?? '' })
  }
  return [...next.values()]
}

/** "Bàn 1–10", "Bàn 11–15": số chạy tiếp giữa các khu cùng cách gọi, đúng như máy chủ sẽ đánh. */
export function numbersOf(areas: Area[]): string[] {
  const used = new Map<string, number>()
  return areas.map(({ called, count }) => {
    const key = sameKey(called)
    const from = (used.get(key) ?? 0) + 1
    used.set(key, from + count - 1)
    return count === 1 ? `${called} ${from}` : `${called} ${from}–${from + count - 1}`
  })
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

export const countOf = ({ groups, areas }: TemplateContent) => ({
  dishes: groups.reduce((sum, g) => sum + g.dishes.length, 0),
  tables: areas.reduce((sum, a) => sum + a.count, 0),
})

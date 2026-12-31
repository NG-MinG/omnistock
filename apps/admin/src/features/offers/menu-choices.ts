import type { Menu } from '@/api/generated/api'
import type { Choice } from '@/components/pick-one'
import { formatDigits, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

const GROUP = 'group:'

/** Món đang bán, chia theo nhóm; `groups` thì chọn được cả nhóm. `used` là mã đã chọn rồi. */
export function menuChoices(menu: Menu, used: ReadonlySet<string>, groups: boolean) {
  return menu.categories.flatMap((g): Choice<string>[] => {
    const items = menu.items.filter((i) => i.active && i.categoryId === g.id)
    const all = groups &&
      !used.has(g.id) && {
        value: GROUP + g.id,
        label: `Cả nhóm ${g.name}`,
        detail: `${formatDigits(items.length)} ${say('món')}`,
        group: g.name,
      }
    return [
      ...(all ? [all] : []),
      ...items
        .filter((i) => !used.has(i.id))
        .map((i) => ({ value: i.id, label: i.name, detail: formatVnd(i.price), group: g.name })),
    ]
  })
}

export function targetOf(menu: Menu, picked: string) {
  const categoryId = picked.startsWith(GROUP) ? picked.slice(GROUP.length) : null
  const from = categoryId ? menu.categories : menu.items
  const id = categoryId ?? picked
  return {
    itemId: categoryId ? null : picked,
    categoryId,
    name: from.find((x) => x.id === id)?.name ?? '',
  }
}

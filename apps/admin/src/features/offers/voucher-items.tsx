import { FolderOpen, X } from 'lucide-react'
import type { Menu } from '@/api/generated/api'
import { FoodTile, tileKind } from '@/components/food-tile'
import { IconTile } from '@/components/icon-tile'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { Paged } from '@/components/pager'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { formatDigits, formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

export const MOST_ITEMS = 500
const GROUP = 'group:'

/** Từng món, và cả nhóm: món thêm vào nhóm sau này cũng được giảm. */
export type Covered = { itemIds: string[]; categoryIds: string[] }
type Props = { menu: Menu; value: Covered; onChange: (value: Covered) => void }

/** Món được giảm: thêm từng món hoặc cả nhóm. Muốn bớt vài món của nhóm thì tách nhóm ra. */
export function VoucherItems({ menu, value, onChange }: Props) {
  const { itemIds, categoryIds } = value
  const chosen = new Set(itemIds)
  const groups = menu.categories.filter((g) => categoryIds.includes(g.id))
  const inGroup = (categoryId: string) =>
    menu.items.filter((i) => i.active && i.categoryId === categoryId)
  const byId = new Map(menu.items.map((i) => [i.id, i]))
  const waiting = (categoryId: string) =>
    categoryIds.includes(categoryId) ? [] : inGroup(categoryId).filter((i) => !chosen.has(i.id))
  function add(picked: string) {
    if (!picked.startsWith(GROUP)) return onChange({ ...value, itemIds: [...itemIds, picked] })
    const id = picked.slice(GROUP.length)
    const inside = new Set(inGroup(id).map((i) => i.id))
    onChange({
      itemIds: itemIds.filter((i) => !inside.has(i)),
      categoryIds: [...categoryIds, id],
    })
  }
  const dropGroup = (id: string, keep: string[] = []) =>
    onChange({
      itemIds: [...itemIds, ...keep],
      categoryIds: categoryIds.filter((g) => g !== id),
    })
  return (
    <>
      <LabeledField label={say('Thêm món được giảm')}>
        {(c) => (
          <PickOne
            {...c}
            value=""
            placeholder={say('Chọn món hoặc cả nhóm')}
            onChange={add}
            options={menu.categories.flatMap((g) => {
              const items = waiting(g.id)
              if (items.length === 0) return []
              return [
                {
                  value: GROUP + g.id,
                  label: `Cả nhóm ${g.name}`,
                  detail: `${formatDigits(items.length)} ${say('món')}`,
                  group: g.name,
                },
                ...items.map((i) => ({
                  value: i.id,
                  label: i.name,
                  detail: formatVnd(i.price),
                  group: g.name,
                })),
              ]
            })}
          />
        )}
      </LabeledField>
      {groups.length > 0 && (
        <ul aria-label={say('Nhóm được giảm')} className="divide-y">
          {groups.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2">
              <IconTile icon={FolderOpen} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-words font-normal">{`Cả nhóm ${g.name}`}</span>
                <span className="block text-muted-foreground text-xs">
                  {say('Gồm món thêm sau này')}
                </span>
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label={`Chọn lẻ trong nhóm ${g.name}`}
                onClick={() =>
                  dropGroup(
                    g.id,
                    inGroup(g.id).map((i) => i.id),
                  )
                }
              >
                Chọn lẻ
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Bỏ nhóm ${g.name}`}
                onClick={() => dropGroup(g.id)}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {itemIds.length > 0 && (
        <Paged rows={itemIds} label={say('món được giảm')} inset>
          {(rows) => (
            <ul aria-label={say('Món được giảm')} className="divide-y">
              {rows.map((id) => {
                const item = byId.get(id)
                const name = item?.name ?? '?'
                return (
                  <li key={id} className="flex items-center gap-3 py-2">
                    <FoodTile
                      kind={tileKind(item?.goods)}
                      size="sm"
                      name={name}
                      photoId={item?.photoId}
                    />
                    <ItemName className="min-w-0 flex-1" name={name} />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Bỏ ${name}`}
                      onClick={() =>
                        onChange({ ...value, itemIds: itemIds.filter((v) => v !== id) })
                      }
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </Paged>
      )}
    </>
  )
}

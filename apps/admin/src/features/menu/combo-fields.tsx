import { X } from 'lucide-react'
import type { ItemView, Menu, Part } from '@/api/generated/api'
import { FoodTile, tileKind } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Stepper } from '@/components/stepper'
import { Button } from '@/components/ui/button'
import { formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

const MAX_PARTS = 10
const MAX_QUANTITY = 20

/** Món nào cho vào combo được: docs/specs/CAT-6, quy tắc 2. */
export function partsFor(menu: Menu, comboId: string): ItemView[] {
  const asking = new Set(menu.optionGroups.filter((g) => g.minSelect > 0).map((g) => g.id))
  return menu.items.filter(
    (i) =>
      i.active &&
      i.id !== comboId &&
      !i.parts?.length &&
      !i.goods?.pack &&
      !i.measure &&
      !i.optionGroupIds.some((g) => asking.has(g)),
  )
}

type Props = {
  menu: Menu
  comboId: string
  parts: Part[]
  price: number
  error?: string | undefined
  onChange: (parts: Part[]) => void
}

export function ComboFields({ menu, comboId, parts, price, error, onChange }: Props) {
  const byId = new Map(menu.items.map((i) => [i.id, i]))
  const chosen = new Set(parts.map((p) => p.itemId))
  const apart = parts.reduce((sum, p) => sum + (byId.get(p.itemId)?.price ?? 0) * p.quantity, 0)
  const resize = (itemId: string, quantity: number) =>
    onChange(parts.map((p) => (p.itemId === itemId ? { ...p, quantity } : p)))
  return (
    <>
      {parts.length > 0 && (
        <ul className="divide-y">
          {parts.map(({ itemId, quantity }) => {
            const item = byId.get(itemId)
            const name = item?.name ?? '?'
            return (
              <li key={itemId} className="flex items-center gap-3 py-2">
                <FoodTile
                  kind={tileKind(item?.goods)}
                  size="sm"
                  name={name}
                  photoId={item?.photoId}
                />
                <span className="min-w-0 flex-1">
                  <ItemName className="font-normal" name={name} />
                  <span className="block text-muted-foreground text-xs tabular-nums">
                    {item?.active ? formatVnd(item.price) : 'Đã ngừng bán, combo đang hết'}
                  </span>
                </span>
                <Stepper
                  name={name}
                  value={quantity}
                  max={MAX_QUANTITY}
                  onChange={(next) => resize(itemId, next)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Bỏ ${name}`}
                  onClick={() => onChange(parts.filter((p) => p.itemId !== itemId))}
                >
                  <X aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      {parts.length < MAX_PARTS && (
        <LabeledField label={say('Thêm món vào combo')} error={error}>
          {(c) => (
            <PickOne
              {...c}
              value=""
              placeholder={say('Chọn món')}
              onChange={(itemId) => onChange([...parts, { itemId, quantity: 1 }])}
              options={menu.categories.flatMap((g) =>
                partsFor(menu, comboId)
                  .filter((i) => i.categoryId === g.id && !chosen.has(i.id))
                  .map((i) => ({
                    value: i.id,
                    label: i.name,
                    detail: formatVnd(i.price),
                    group: g.name,
                  })),
              )}
            />
          )}
        </LabeledField>
      )}
      {apart > 0 && (
        <p className="text-muted-foreground tabular-nums">
          Mua lẻ {formatVnd(apart)}
          {price > 0 && price < apart && `, combo rẻ hơn ${formatVnd(apart - price)}`}
          {price > apart && ', combo đang đắt hơn'}
        </p>
      )}
    </>
  )
}

import { Search } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { FoodTile } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { Paged } from '@/components/pager'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select'
import { UnitInput } from '@/components/unit-input'
import { searchKey } from '@/lib/format'
import { entryUnits, formatQuantity, type Pack, parseQuantity } from '@/lib/quantity'
import { say } from '@/lib/wording'

export type Item = {
  id: string
  name: string
  unit: string
  photoId?: string | null
  /** Hộp, vỉ: gõ "2 hộp" thay vì tự nhân ra viên. */
  packs?: Pack[]
}
/** `loose`: phần lẻ theo đơn vị nhỏ nhất, chỉ có khi đang đếm theo hộp, vỉ. */
type Typed = { text: string; factor: number; loose?: string }
export type Line = { stockItemId: string; quantity: number }

const isBlank = ({ text, loose }: Typed) => !text.trim() && !loose?.trim()
/** "2 hộp lẻ 4" → 204; `null` khi một trong hai ô gõ sai. */
export function amountOf(typed: Typed): number | null {
  const whole = typed.text.trim() ? parseQuantity(typed.text, typed.factor) : 0
  const loose = typed.loose?.trim() ? parseQuantity(typed.loose, 1) : 0
  return isBlank(typed) || whole === null || loose === null ? null : whole + loose
}

type Options = { items: Item[]; initial?: Line[]; small?: boolean }

/** Danh sách mọi nguyên liệu kèm ô số lượng; ô để trống là không tính. */
export function useQuantityList({ items, initial = [], small = false }: Options) {
  const [typed, setTyped] = useState<Record<string, Typed>>(() =>
    Object.fromEntries(
      initial.map((l) => [l.stockItemId, { text: String(l.quantity), factor: 1 }]),
    ),
  )
  const [dirty, setDirty] = useState(false)
  const unitsOf = (item: Item) =>
    small
      ? entryUnits(item.unit).toReversed()
      : [
          ...entryUnits(item.unit),
          ...(item.packs ?? []).map((p) => ({ name: p.unit, factor: p.size })),
        ]
  const current = (item: Item, from = typed): Typed =>
    from[item.id] ?? { text: '', factor: unitsOf(item)[0]?.factor ?? 1 }

  /** Dòng đã nhập, hoặc tên các mục nhập sai. */
  function read(allowZero = false): { lines: Line[]; wrong: string[] } {
    const lines: Line[] = []
    const wrong: string[] = []
    for (const item of items) {
      const typed = current(item)
      if (isBlank(typed)) continue
      const quantity = amountOf(typed)
      if (quantity === null || (quantity === 0 && !allowZero)) wrong.push(item.name)
      else lines.push({ stockItemId: item.id, quantity })
    }
    return { lines, wrong }
  }

  const change = (id: string, value: Typed) => {
    setDirty(true)
    setTyped((now) => ({ ...now, [id]: value }))
  }
  /** Quét một lần là thêm `quantity` đơn vị. Cộng trên số mới nhất vì các lượt quét có thể sát nhau. */
  const add = (item: Item, quantity: number) => {
    setDirty(true)
    setTyped((now) => {
      const total = (amountOf(current(item, now)) ?? 0) + quantity
      return { ...now, [item.id]: { text: String(total), factor: 1 } }
    })
  }
  const shown = (item: Item) => formatQuantity(amountOf(current(item)) ?? 0, item.unit)
  return { items, unitsOf, current, change, add, shown, read, dirty }
}

type Props = {
  list: ReturnType<typeof useQuantityList>
  /** Chữ nhỏ dưới tên, ví dụ số đã đặt. */
  hint?: (item: Item) => string | undefined
  /** Ô hỏi thêm, chỉ hiện ở dòng đã nhập số lượng. */
  below?: (item: Item) => ReactNode
}

export function QuantityList({ list, ...extra }: Props) {
  const [find, setFind] = useState('')
  const shown = list.items.filter((i) => searchKey(i.name).includes(searchKey(find)))
  return (
    <div>
      {list.items.length > 8 && (
        <InputGroup className="mb-3">
          <InputGroupAddon aria-hidden>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={say('Tìm nguyên liệu')}
            placeholder={say('Tìm nguyên liệu')}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </InputGroup>
      )}
      <Paged rows={shown} label={say('nguyên liệu')} filter={find} inset>
        {(rows) => (
          <ul className="divide-y">
            {rows.map((item) => (
              <Row key={item.id} item={item} list={list} {...extra} />
            ))}
          </ul>
        )}
      </Paged>
      {shown.length === 0 && <p className="py-4 text-muted-foreground">Không có tên nào khớp.</p>}
    </div>
  )
}

function Row({ item, list, hint, below }: { item: Item } & Props) {
  const value = list.current(item)
  const units = list.unitsOf(item)
  const quantity = amountOf(value)
  const wrong = !isBlank(value) && quantity === null
  const inPacks = value.factor > 1 && !!item.packs?.some((p) => p.size === value.factor)
  // Nhắc lại bằng đơn vị nhỏ để thấy ngay khi gõ nhầm kg với g.
  const echo = quantity !== null && value.factor > 1 && (quantity < 1000 || !!item.packs?.length)
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2">
      <FoodTile kind="stock" size="sm" name={item.name} photoId={item.photoId} />
      <span className="min-w-0 break-words font-normal">
        <ItemName name={item.name} />
        {hint?.(item) && (
          <span className="block font-normal text-muted-foreground text-xs tabular-nums">
            {hint(item)}
          </span>
        )}
        {echo && (
          <span className="block font-normal text-muted-foreground text-xs tabular-nums">
            = {formatQuantity(quantity, item.unit)}
          </span>
        )}
        {wrong && (
          <span role="alert" className="block font-normal text-destructive text-xs">
            Số chưa đúng
          </span>
        )}
      </span>
      <UnitInput
        aria-label={`Số lượng ${item.name}`}
        aria-invalid={wrong}
        placeholder="0"
        width="w-full sm:w-52 max-sm:col-span-2 max-sm:col-start-2"
        inputMode="decimal"
        value={value.text}
        onChange={(e) => list.change(item.id, { ...value, text: e.target.value })}
        unit={
          units.length > 1 ? (
            <Select
              value={value.factor}
              onValueChange={(factor) =>
                factor !== null && list.change(item.id, { text: value.text, factor })
              }
            >
              <SelectTrigger
                aria-label={`Đơn vị ${item.name}`}
                className="h-full! w-16 shrink-0 rounded-l-none border-0 border-border border-l bg-muted pl-2.5 font-normal"
              >
                {units.find((u) => u.factor === value.factor)?.name}
              </SelectTrigger>
              <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-24">
                <SelectGroup>
                  {units.map((u) => (
                    <SelectItem
                      key={u.factor}
                      value={u.factor}
                      className="min-h-9 pl-2.5 pointer-coarse:min-h-11"
                    >
                      {u.name}
                      {item.packs?.some((p) => p.size === u.factor) && (
                        <span className="text-muted-foreground tabular-nums">
                          {formatQuantity(u.factor, item.unit)}
                        </span>
                      )}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : (
            item.unit
          )
        }
      />
      {inPacks && !isBlank(value) && (
        <div className="col-span-2 col-start-2 flex items-center justify-end gap-3">
          <span aria-hidden className="text-muted-foreground">
            Lẻ
          </span>
          <UnitInput
            aria-label={`Số lẻ ${item.name}`}
            aria-invalid={wrong}
            width="w-40 sm:w-52"
            inputMode="decimal"
            unit={item.unit}
            value={value.loose ?? ''}
            onChange={(e) => list.change(item.id, { ...value, loose: e.target.value })}
          />
        </div>
      )}
      {below && !isBlank(value) && <div className="col-span-2 col-start-2">{below(item)}</div>}
    </li>
  )
}

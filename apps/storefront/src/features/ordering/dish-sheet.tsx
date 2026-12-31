import { type CartLine, groupsOf, lineAmount, optionProblem } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import type { GuestMenu } from '@/api/generated/api'
import { Button } from '@/components/button'
import { Photo } from '@/components/photo'
import { Price } from '@/components/price'
import { Sheet } from '@/components/sheet'
import { Stepper } from '@/components/stepper'
import { MAX_QUANTITY } from './limits'
import type { TableItem } from './table-menu'

type Props = {
  menu: GuestMenu
  item: TableItem
  /** Trống: chỉ xem. */
  onAdd: ((line: Omit<CartLine, 'key'>) => void) | undefined
  onClose: () => void
}

/** Xem kỹ một món: ảnh lớn, tùy chọn, ghi chú, số phần. */
export function DishSheet({ menu, item, onAdd, onClose }: Props) {
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string>()
  const groups = groupsOf(menu, item)
  const options = groups.flatMap((g) => g.options.filter((o) => chosen.has(o.id)))
  const line = { item, options, quantity, note }

  function submit() {
    const invalid = optionProblem(menu, item, chosen)
    setProblem(invalid)
    if (invalid) {
      const wrong = groups.find((g) => {
        const count = g.options.filter((o) => chosen.has(o.id)).length
        return count < g.minSelect || count > g.maxSelect
      })
      if (wrong) document.getElementById(wrong.id)?.scrollIntoView({ block: 'center' })
      return
    }
    onAdd?.(line)
    onClose()
  }

  return (
    <Sheet
      title={item.name}
      onClose={onClose}
      hero={
        item.photoId && (
          <Photo
            tenantId={menu.tenantId}
            photoId={item.photoId}
            size="large"
            name={item.name}
            className="aspect-[4/3] max-h-[38dvh] w-full"
          />
        )
      }
      footer={
        onAdd && (
          <>
            {problem && (
              <p role="alert" className="text-destructive">
                {problem}
              </p>
            )}
            <div className="flex items-center gap-3">
              <Stepper
                name={item.name}
                quantity={quantity}
                min={1}
                max={MAX_QUANTITY}
                onChange={setQuantity}
              />
              <Button className="min-w-0 flex-1 px-3" onClick={submit}>
                Thêm {item.goods ? 'vào giỏ' : 'món'}
                {(!item.inTicket || lineAmount(line) > 0) && `, ${formatVnd(lineAmount(line))}`}
              </Button>
            </div>
          </>
        )
      }
    >
      <p className="pt-0.5 font-medium text-lg text-primary tabular-nums">
        <Price item={item} />
      </p>
      {item.schedule && (
        <p className="flex items-start gap-1.5 pt-1 text-primary text-sm">
          <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
          {item.schedule}
        </p>
      )}
      {item.parts.length > 0 && <p className="pt-2 font-normal">Gồm {item.parts.join(', ')}</p>}
      {item.description && <p className="pt-2 text-muted-foreground">{item.description}</p>}
      {(onAdd ? groups : []).map((g) => {
        const one = g.maxSelect === 1
        // Tên ngắn thì xếp hai cột cho đỡ phải cuộn.
        const short = g.options.every((o) => o.name.length + (o.price > 0 ? 9 : 0) <= 13)
        return (
          <fieldset key={g.id} id={g.id} className="pt-5">
            <legend className="float-left mb-2 flex w-full items-center gap-2 font-medium">
              {g.name}
              {g.minSelect > 0 && <span className={`${TAG} bg-tint text-tint-ink`}>Bắt buộc</span>}
              {g.maxSelect > 1 && (
                <span className={`${TAG} bg-secondary`}>Tối đa {g.maxSelect}</span>
              )}
            </legend>
            <div className={`clear-both grid gap-2 ${short ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {g.options.map((o) => (
                <label
                  key={o.id}
                  className="flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-line-strong px-3 py-2 transition-colors has-checked:border-primary has-checked:bg-tint has-disabled:cursor-default has-disabled:bg-secondary has-disabled:text-muted-foreground"
                >
                  <input
                    type={one && g.minSelect === 1 ? 'radio' : 'checkbox'}
                    name={g.id}
                    className="size-5 shrink-0 accent-primary"
                    disabled={o.soldOut}
                    checked={chosen.has(o.id)}
                    onChange={(e) => {
                      const next = new Set(chosen)
                      if (one) for (const other of g.options) next.delete(other.id)
                      if (e.target.checked) next.add(o.id)
                      else next.delete(o.id)
                      setChosen(next)
                      setProblem(undefined)
                    }}
                  />
                  <span className="min-w-0 flex-1">{o.name}</span>
                  {(o.soldOut || o.price > 0) && (
                    <span className="shrink-0 text-sm tabular-nums">
                      {o.soldOut ? 'Hết' : `+${formatVnd(o.price)}`}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
      {onAdd && (
        <label className="block pt-5 font-medium">
          Ghi chú
          <input
            aria-label={`Ghi chú cho ${item.name}`}
            placeholder={item.goods ? 'Ví dụ: gói quà' : 'Ví dụ: không hành'}
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            className="mt-2 block min-h-12 w-full rounded-lg border border-input bg-card px-3 font-normal"
          />
        </label>
      )}
    </Sheet>
  )
}

const TAG = 'rounded-paper px-2 py-0.5 font-normal text-sm'

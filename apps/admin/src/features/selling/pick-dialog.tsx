import { type CartLine, groupsOf, lineAmount, optionProblem } from '@omnistock/shared/cart'
import { useState } from 'react'
import type { Item, StoreMenu } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { MEASURES, parseMeasured } from '@/lib/measure'

type Props = {
  menu: StoreMenu
  item: Item
  /** Đang sửa lần cân này. */
  line?: CartLine
  /** Hàng đưa ngay thì không có ai đọc ghi chú. */
  plain?: boolean
  onAdd: (line: Omit<CartLine, 'key'>) => void
  onClose: () => void
}

/** Hỏi những gì còn thiếu trước khi vào giỏ: số cân, tùy chọn, ghi chú. */
export function PickDialog(props: Props) {
  const { menu, item, line: old, plain, onAdd, onClose } = props
  const [chosen, setChosen] = useState(new Set(old?.options.map((o) => o.id)))
  const [note, setNote] = useState(old?.note ?? '')
  const [typed, setTyped] = useState(
    old?.measured ? String(old.measured / 1000).replace('.', ',') : '',
  )
  const measure = item.measure ? MEASURES[item.measure] : undefined
  const measured = parseMeasured(typed)
  const groups = groupsOf(menu, item)
  const options = groups.flatMap((g) => g.options.filter((o) => chosen.has(o.id)))
  const line = { item, options, quantity: 1, note, ...(measured && { measured }) }
  const ready = !measure || measured !== null

  return (
    <ActionDialog
      title={item.name}
      submitLabel={`${old ? 'Đổi thành' : 'Thêm'}${ready ? ` ${formatVnd(lineAmount(line))}` : ''}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!ready) return `Nhập ${measure?.ask.toLowerCase()} từ 0,001 tới 1.000 ${measure?.unit}`
        const problem = optionProblem(menu, item, chosen)
        if (!problem) onAdd(line)
        return problem
      }}
    >
      {measure && (
        <LabeledField
          label={measure.ask}
          required
          hint={`${formatVnd(item.price)} một ${measure.unit}`}
        >
          {(c) => (
            <UnitInput
              {...c}
              autoFocus
              unit={measure.unit}
              inputMode="decimal"
              step={0.1}
              max={1000}
              placeholder="1,25"
              value={typed}
              onChange={(e) => setTyped(e.target.value.replace('.', ','))}
            />
          )}
        </LabeledField>
      )}
      {groups.map((g) => (
        <fieldset key={g.id} className="grid min-w-0 gap-2">
          <legend className="pb-2 font-normal">
            {g.name}
            <span className="font-normal text-muted-foreground">
              {g.minSelect > 0 ? ', bắt buộc' : ''}
              {g.maxSelect > 1 ? `, tối đa ${g.maxSelect}` : ''}
            </span>
          </legend>
          {g.options.map((o) => (
            <label
              key={o.id}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-line-strong px-3 py-1.5 transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-accent has-disabled:cursor-default has-disabled:text-muted-foreground has-disabled:hover:bg-transparent"
            >
              <input
                type={g.maxSelect === 1 && g.minSelect === 1 ? 'radio' : 'checkbox'}
                name={g.id}
                className="size-5 shrink-0 accent-primary"
                disabled={o.soldOut}
                checked={chosen.has(o.id)}
                onChange={(e) => {
                  const next = new Set(chosen)
                  if (g.maxSelect === 1) for (const other of g.options) next.delete(other.id)
                  if (e.target.checked) next.add(o.id)
                  else next.delete(o.id)
                  setChosen(next)
                }}
              />
              <span className="min-w-0 flex-1 break-words">{o.name}</span>
              {o.shortOfStock && !o.soldOut && (
                <span className="rounded-paper bg-warn px-1.5 font-normal text-warn-ink text-xs">
                  Kho báo hết
                </span>
              )}
              <span className="tabular-nums">
                {o.soldOut ? 'Hết' : o.price > 0 ? `+${formatVnd(o.price)}` : ''}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      {!plain && (
        <LabeledField label="Ghi chú cho bếp" hint="Ví dụ: ít đá, không hành">
          {(c) => (
            <Input
              placeholder="Ví dụ: ít cay, không hành"
              {...c}
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </LabeledField>
      )}
    </ActionDialog>
  )
}

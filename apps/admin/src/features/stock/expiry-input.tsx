import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { LabeledField } from '@/components/labeled-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { daysUntil, parseDay, timeLeft, typeDay } from '@/lib/expiry'
import { formatQuantity, parseQuantity } from '@/lib/quantity'
import { amountOf, type Item, type Line, type useQuantityList } from './quantity-list'

/** Lô thứ hai trở đi. Giữ đơn vị lúc thêm: quét mã có thể đổi đơn vị của dòng chính. */
type ExtraLot = {
  key: string
  text: string
  unit: string
  factor: number
  expiry: string
  lot: string
}
const lotKey = (day: string | null, lot: string) =>
  `${day} ${lot.trim().replace(/\s+/g, ' ').toUpperCase()}`

/**
 * Ngày hết hạn và số lô của từng dòng trong phiếu; chỉ hỏi ở hàng có theo dõi hạn.
 * Truyền `split` thì một hàng ghi được nhiều lô, lô thêm có số lượng riêng.
 */
export function useExpiries(
  items: { id: string; name: string; tracksExpiry: boolean }[],
  split?: ReturnType<typeof useQuantityList>,
) {
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [lots, setLots] = useState<Record<string, string>>({})
  const [extras, setExtras] = useState<Record<string, ExtraLot[]>>({})
  const edit = (id: string, change: (now: ExtraLot[]) => ExtraLot[]) =>
    setExtras((now) => ({ ...now, [id]: change(now[id] ?? []) }))
  const addLot = (item: Item, list: NonNullable<typeof split>) => {
    const { factor } = list.current(item)
    const unit = list.unitsOf(item).find((u) => u.factor === factor)?.name ?? item.unit
    edit(item.id, (now) => [
      ...now,
      { key: crypto.randomUUID(), text: '', unit, factor, expiry: '', lot: '' },
    ])
  }
  const tracked = new Set(items.filter((i) => i.tracksExpiry).map((i) => i.id))
  return {
    dirty: Object.values(typed).some(Boolean),
    /** Dòng kèm hạn, mã các hàng ghi ngày sai, và lỗi ở lô thêm nếu có. */
    read(lines: Line[]) {
      const wrong: string[] = []
      let fault: string | undefined
      const dated = lines.map((line) => {
        const text = typed[line.stockItemId]?.trim()
        if (!text) return { ...line, expiresOn: null, lot: null }
        const expiresOn = parseDay(text)
        if (!expiresOn) wrong.push(line.stockItemId)
        return { ...line, expiresOn, lot: lots[line.stockItemId]?.trim() || null }
      })
      const all = dated.flatMap((line) => {
        const seen = new Set([lotKey(line.expiresOn, line.lot ?? '')])
        const name = items.find((i) => i.id === line.stockItemId)?.name
        const more = (extras[line.stockItemId] ?? []).map((extra, i) => {
          const quantity = parseQuantity(extra.text, extra.factor)
          const expiresOn = parseDay(extra.expiry)
          const key = lotKey(expiresOn, extra.lot)
          if (!quantity) fault ??= `Xem lại số lượng lô ${i + 2}: ${name}`
          else if (!expiresOn) fault ??= `Xem lại hạn dùng lô ${i + 2}: ${name}`
          else if (seen.has(key)) fault ??= `Hai lô trùng hạn và số lô: ${name}`
          seen.add(key)
          return { ...line, quantity: quantity ?? 0, expiresOn, lot: extra.lot.trim() || null }
        })
        return [line, ...more]
      })
      return { dated: all, wrong, fault }
    },
    field: (item: Item) =>
      tracked.has(item.id) && (
        <div className="flex flex-col gap-3">
          <ExpiryInput
            name={item.name}
            value={typed[item.id] ?? ''}
            onChange={(text) => setTyped((now) => ({ ...now, [item.id]: text }))}
            lot={lots[item.id] ?? ''}
            onLot={(text) => setLots((now) => ({ ...now, [item.id]: text }))}
          />
          {split && (
            <ExtraLots
              item={item}
              extras={extras[item.id] ?? []}
              first={amountOf(split.current(item)) ?? 0}
              canAdd={!!parseDay(typed[item.id] ?? '')}
              onAdd={() => addLot(item, split)}
              onEdit={(change) => edit(item.id, change)}
            />
          )}
        </div>
      ),
  }
}

function ExtraLots(props: {
  item: Item
  extras: ExtraLot[]
  first: number
  canAdd: boolean
  onAdd: () => void
  onEdit: (change: (now: ExtraLot[]) => ExtraLot[]) => void
}) {
  const { item, extras, first, onEdit } = props
  const total = extras.reduce((sum, e) => sum + (parseQuantity(e.text, e.factor) ?? 0), first)
  return (
    <>
      {extras.map((extra, i) => {
        const name = `${item.name} lô ${i + 2}`
        const set = (part: Partial<ExtraLot>) =>
          onEdit((now) => now.map((e) => (e.key === extra.key ? { ...e, ...part } : e)))
        return (
          <fieldset key={extra.key} className="flex min-w-0 flex-col gap-3 border-t pt-3">
            <legend className="sr-only">{name}</legend>
            <div className="flex items-end justify-between gap-3">
              <LabeledField label={`Số lượng lô ${i + 2}`}>
                {(c) => (
                  <UnitInput
                    {...c}
                    aria-label={`Số lượng lô ${i + 2} ${item.name}`}
                    inputMode="decimal"
                    unit={extra.unit}
                    value={extra.text}
                    onChange={(e) => set({ text: e.target.value })}
                  />
                )}
              </LabeledField>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Bỏ ${name}`}
                onClick={() => onEdit((now) => now.filter((e) => e.key !== extra.key))}
              >
                <Trash2 />
              </Button>
            </div>
            <ExpiryInput
              name={name}
              value={extra.expiry}
              onChange={(expiry) => set({ expiry })}
              lot={extra.lot}
              onLot={(lot) => set({ lot })}
            />
          </fieldset>
        )
      })}
      {(props.canAdd || extras.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={`Thêm lô ${item.name}`}
            onClick={props.onAdd}
          >
            <Plus data-icon="inline-start" />
            Thêm lô
          </Button>
          {extras.length > 0 && (
            <span role="status" className="font-normal tabular-nums">
              Tổng {formatQuantity(total, item.unit)}
            </span>
          )}
        </div>
      )}
    </>
  )
}

function ExpiryInput(props: {
  name: string
  value: string
  onChange: (text: string) => void
  lot: string
  onLot: (text: string) => void
}) {
  const day = parseDay(props.value)
  const finished = props.value.replace(/\D/g, '').length >= 8
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-36">
        <LabeledField label="Hạn dùng" error={finished && !day ? 'Ngày này không có' : undefined}>
          {(c) => (
            <Input
              {...c}
              aria-label={`Hạn dùng ${props.name}`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="ngày/tháng/năm"
              maxLength={10}
              className="tabular-nums"
              value={props.value}
              onChange={(e) => props.onChange(typeDay(e.target.value))}
            />
          )}
        </LabeledField>
      </div>
      {/* Có hạn mới ghi được lô, nên chưa có ngày thì chưa hỏi. */}
      {day && (
        <div className="w-36">
          <LabeledField label="Số lô">
            {(c) => (
              <Input
                {...c}
                aria-label={`Số lô ${props.name}`}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="In trên vỏ"
                maxLength={40}
                value={props.lot}
                onChange={(e) => props.onLot(e.target.value)}
              />
            )}
          </LabeledField>
        </div>
      )}
      {day && (
        <span
          role="status"
          className={`pb-2.5 text-xs ${daysUntil(day) < 0 ? 'font-normal text-warn-ink' : 'text-muted-foreground'}`}
        >
          {timeLeft(day)}
        </span>
      )}
    </div>
  )
}

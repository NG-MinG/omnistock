import { Plus, X } from 'lucide-react'
import type { StoreView } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { CheckGrid } from '@/components/check-grid'
import { ChoiceGrid } from '@/components/choice-grid'
import { DayField } from '@/components/day-field'
import { DayPicker } from '@/components/day-picker'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { shiftDay } from '@/lib/format'
import { say } from '@/lib/wording'
import { type BoostRow, FACTORS, factorText, LONGEST_BOOST, MOST_BOOSTS, newBoost } from './formula'

type Props = {
  today: string
  stores: StoreView[]
  rows: BoostRow[]
  onChange: (rows: BoostRow[]) => void
}

export function BoostFields({ today, stores, rows, onChange }: Props) {
  return (
    <>
      {rows.map((b, i) => (
        <OneBoost
          key={b.key}
          title={b.name.trim() || `Đợt ${i + 1}`}
          stores={stores}
          row={b}
          onChange={(next) => onChange(rows.map((x) => (x.key === b.key ? { ...x, ...next } : x)))}
          onDrop={() => onChange(rows.filter((x) => x.key !== b.key))}
        />
      ))}
      {rows.length < MOST_BOOSTS && (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => onChange([...rows, newBoost(today)])}
        >
          <Plus aria-hidden />
          Thêm đợt nhân điểm
        </Button>
      )}
    </>
  )
}

function OneBoost(props: {
  title: string
  stores: StoreView[]
  row: BoostRow
  onChange: (next: Partial<BoostRow>) => void
  onDrop: () => void
}) {
  const { title, stores, row: b, onChange } = props
  return (
    <FormSection
      title={title}
      action={
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Bỏ đợt ${title}`}
          onClick={props.onDrop}
        >
          <X aria-hidden />
        </Button>
      }
    >
      <LabeledField label="Tên đợt" required>
        {(c) => (
          <Input
            placeholder="Thứ Ba nhân đôi"
            {...c}
            autoComplete="off"
            maxLength={60}
            value={b.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        )}
      </LabeledField>
      <ChoiceGrid
        columns={4}
        legend="Nhân điểm lên"
        options={FACTORS.map((f) => ({ value: String(f), label: factorText(f) }))}
        value={String(b.tenths)}
        onChange={(f) => onChange({ tenths: Number(f) })}
      />
      <div className="grid grid-cols-2 items-start gap-3">
        <LabeledField label="Từ ngày">
          {(c) => (
            <DayField
              id={c.id}
              label="Từ ngày"
              value={b.startsOn}
              onChange={(startsOn) =>
                onChange({ startsOn, ...(startsOn > b.endsOn && { endsOn: startsOn }) })
              }
            />
          )}
        </LabeledField>
        <LabeledField label="Tới hết ngày">
          {(c) => (
            <DayField
              id={c.id}
              label="Tới hết ngày"
              value={b.endsOn}
              first={b.startsOn}
              last={shiftDay(b.startsOn, LONGEST_BOOST - 1)}
              onChange={(endsOn) => onChange({ endsOn })}
            />
          )}
        </LabeledField>
      </div>
      <DayPicker days={b.days} onChange={(days) => onChange({ days })} />
      <ActiveField
        label="Theo khung giờ"
        hint="Tắt là cả ngày. Xét lúc bill đóng."
        checked={!!b.clock}
        onChange={(on) => onChange({ clock: on ? { from: '14:00', to: '17:00' } : null })}
      />
      {b.clock && <Clock clock={b.clock} onChange={(clock) => onChange({ clock })} />}
      {stores.length > 1 && (
        <ActiveField
          label={say('Chỉ ở một số cửa hàng')}
          hint={say('Tắt là mọi cửa hàng.')}
          checked={!!b.storeIds}
          onChange={(on) => onChange({ storeIds: on ? [] : null })}
        />
      )}
      {b.storeIds && (
        <CheckGrid
          legend={say('Cửa hàng')}
          legendHidden
          options={stores.map((s) => ({ value: s.id, label: s.name }))}
          values={b.storeIds}
          onChange={(storeIds) => onChange({ storeIds })}
        />
      )}
    </FormSection>
  )
}

type Hours = { from: string; to: string }
function Clock({ clock, onChange }: { clock: Hours; onChange: (clock: Hours) => void }) {
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      <LabeledField label="Từ">
        {(c) => (
          <Input
            {...c}
            type="time"
            value={clock.from}
            onChange={(e) => onChange({ ...clock, from: e.target.value })}
          />
        )}
      </LabeledField>
      <LabeledField
        label="Đến"
        hint={clock.to && clock.to < clock.from ? 'Sáng hôm sau' : undefined}
      >
        {(c) => (
          <Input
            {...c}
            type="time"
            value={clock.to}
            onChange={(e) => onChange({ ...clock, to: e.target.value })}
          />
        )}
      </LabeledField>
    </div>
  )
}

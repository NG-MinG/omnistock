import { ChoiceGrid } from '@/components/choice-grid'
import { MEASURES, type Measure } from '@/lib/measure'
import { sayFor } from '@/lib/wording'

type Props = {
  value: Measure | null
  locked: boolean
  onChange: (value: Measure | null) => void
}

const EACH = 'EACH'

/** Bán theo cái, hay cân, đo rồi mới ra tiền. */
export function MeasureField({ value, locked, onChange }: Props) {
  if (locked) {
    return value && <p className="text-muted-foreground">Bán theo {MEASURES[value].unit}.</p>
  }
  return (
    <ChoiceGrid
      legend="Bán theo"
      columns={4}
      options={[
        { value: EACH, label: sayFor('Phần, cái', 'Cái') },
        { value: 'KILOGRAM', label: 'Kg' },
        { value: 'METER', label: 'Mét' },
        { value: 'LITER', label: 'Lít' },
      ]}
      value={value ?? EACH}
      onChange={(next) => onChange(next === EACH ? null : next)}
    />
  )
}

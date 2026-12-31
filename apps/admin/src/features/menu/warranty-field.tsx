import type { MyTenantTrade } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { UnitInput } from '@/components/unit-input'

const LONGEST = 120

type Props = {
  /** Trống là không ghi serial, 0 là ghi nhưng không bảo hành. */
  months: number | null
  trade: MyTenantTrade
  onChange: (months: number | null) => void
}

/** Điện thoại, máy móc: bán xong thì ghi số máy vào đơn. Quán ăn không cần nên không hiện. */
export function WarrantyField({ months, trade, onChange }: Props) {
  if (trade === 'FOOD' && months === null) return null
  return (
    <FormSection title="Bảo hành">
      <ActiveField
        label="Ghi số serial"
        hint="Bán xong ghi số máy vào đơn, sau này tra lại được."
        checked={months !== null}
        onChange={(on) => onChange(on ? 12 : null)}
      />
      {months !== null && (
        <LabeledField label="Thời hạn bảo hành" hint="0 là không bảo hành.">
          {(c) => (
            <UnitInput
              {...c}
              unit="tháng"
              placeholder="12"
              min={0}
              max={LONGEST}
              value={months}
              onChange={(e) => {
                const typed = Number(e.target.value.replace(/\D/g, ''))
                onChange(Math.min(typed, LONGEST))
              }}
            />
          )}
        </LabeledField>
      )}
    </FormSection>
  )
}

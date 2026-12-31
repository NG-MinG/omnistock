import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { UnitInput } from '@/components/unit-input'
import { say } from '@/lib/wording'
import type { Draft } from './formula'

type Props = { draft: Draft; onChange: (next: Partial<Draft>) => void }

export function LimitFields({ draft, onChange }: Props) {
  return (
    <>
      <FormSection title="Khi tích điểm">
        <LabeledField
          label={say('Bill có tiền món từ')}
          hint="Trống là bill nào cũng tích. Bill nhỏ vẫn tính vào tiền xét hạng."
        >
          {(c) => (
            <MoneyInput
              {...c}
              placeholder="50.000"
              step={10000}
              value={draft.minBill}
              onChange={(minBill) => onChange({ minBill })}
            />
          )}
        </LabeledField>
        <LabeledField label="Mỗi bill nhiều nhất" hint="Trống là không có trần">
          {(c) => (
            <MoneyInput
              {...c}
              placeholder="50.000"
              step={10000}
              unit="điểm"
              value={draft.maxPoints}
              onChange={(maxPoints) => onChange({ maxPoints })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Khi dùng điểm">
        <LabeledField label="Mỗi lần dùng ít nhất" required hint="Theo nghìn">
          {(c) => (
            <MoneyInput
              {...c}
              placeholder="1.000"
              step={1000}
              unit="điểm"
              value={draft.minUse}
              onChange={(minUse) => onChange({ minUse })}
            />
          )}
        </LabeledField>
        <LabeledField
          label="Điểm trả được nhiều nhất"
          required
          hint={say('Trên tiền món của bill')}
        >
          {(c) => (
            <UnitInput
              {...c}
              placeholder="50"
              unit="%"
              maxLength={3}
              value={draft.maxUsePercent}
              onChange={(e) => onChange({ maxUsePercent: e.target.value.replace(/\D/g, '') })}
            />
          )}
        </LabeledField>
      </FormSection>
    </>
  )
}

import { Plus, X } from 'lucide-react'
import { ActiveField } from '@/components/active-field'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatDigits } from '@/lib/format'
import {
  cleanPercent,
  type Draft,
  exampleText,
  MOST_TIERS,
  newTier,
  permilleOf,
  type TierRow,
} from './formula'

type Props = { draft: Draft; windowDays: number; onChange: (next: Partial<Draft>) => void }

export function TierFields({ draft, windowDays, onChange }: Props) {
  const rows = draft.tiers
  const change = (key: string, next: Partial<TierRow>) =>
    onChange({ tiers: rows.map((r) => (r.key === key ? { ...r, ...next } : r)) })
  return (
    <>
      <FormSection>
        <ActiveField
          label="Tích điểm cho khách"
          hint="Tắt thì không tích thêm; điểm cũ vẫn dùng được."
          checked={draft.enabled}
          onChange={(enabled) => onChange({ enabled })}
        />
        <LabeledField label="Điểm dùng được trong" hint="Đổi thì chỉ áp cho điểm tích sau này">
          {(c) => (
            <UnitInput
              placeholder="12"
              {...c}
              unit="tháng"
              maxLength={2}
              value={draft.months}
              onChange={(e) => onChange({ months: e.target.value.replace(/\D/g, '') })}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection
        title="Hạng khách"
        action={
          rows.length < MOST_TIERS && (
            <Button
              type="button"
              variant="ghost"
              className="-my-2 text-primary"
              onClick={() => onChange({ tiers: [...rows, newTier()] })}
            >
              <Plus aria-hidden />
              Thêm hạng
            </Button>
          )
        }
      >
        {rows.map((r, i) => {
          const permille = permilleOf(r.percent)
          return (
            <fieldset
              key={r.key}
              aria-label={`Hạng ${i + 1}`}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_10rem] items-start gap-3 border-t pt-4 first:border-t-0 first:pt-0"
            >
              <LabeledField
                label="Tên hạng"
                required
                hint={i === 0 ? 'Mọi khách bắt đầu ở hạng này' : undefined}
              >
                {(c) => (
                  <Input
                    placeholder="Hạng Vàng"
                    {...c}
                    autoComplete="off"
                    maxLength={30}
                    value={r.name}
                    onChange={(e) => change(r.key, { name: e.target.value })}
                  />
                )}
              </LabeledField>
              <LabeledField
                label="Tích"
                required
                hint={permille === null ? undefined : exampleText(permille)}
              >
                {(c) => (
                  <UnitInput
                    placeholder="1,5"
                    {...c}
                    inputMode="decimal"
                    unit="%"
                    width="w-full!"
                    max={20}
                    maxLength={4}
                    value={r.percent}
                    onChange={(e) => change(r.key, { percent: cleanPercent(e.target.value) })}
                  />
                )}
              </LabeledField>
              {i > 0 && (
                <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <LabeledField label={`Đã mua trong ${formatDigits(windowDays)} ngày từ`} required>
                    {(c) => (
                      <MoneyInput
                        placeholder="5.000.000"
                        step={500000}
                        {...c}
                        value={r.minSpent}
                        onChange={(minSpent) => change(r.key, { minSpent })}
                      />
                    )}
                  </LabeledField>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Bỏ hạng"
                    className="mt-7 justify-self-end text-muted-foreground"
                    onClick={() => onChange({ tiers: rows.filter((x) => x.key !== r.key) })}
                  >
                    <X aria-hidden />
                    <span className="sr-only">Bỏ {r.name.trim() || `hạng ${i + 1}`}</span>
                  </Button>
                </div>
              )}
            </fieldset>
          )
        })}
      </FormSection>
    </>
  )
}

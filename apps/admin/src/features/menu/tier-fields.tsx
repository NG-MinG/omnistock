import { Plus, X } from 'lucide-react'
import { FormSection } from '@/components/form-section'
import { MoneyInput } from '@/components/money-input'
import { Button } from '@/components/ui/button'
import { UnitInput } from '@/components/unit-input'
import { MAX_TIERS, type TierDraft } from './tiers'

type Props = {
  tiers: TierDraft[]
  unit: string
  error?: string | undefined
  onChange: (tiers: TierDraft[]) => void
}

const ROW = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_2.5rem] items-center gap-2'

/** Mua từ bao nhiêu thì giá bao nhiêu. Chưa có mức nào thì chỉ là một nút. */
export function TierFields({ tiers, unit, error, onChange }: Props) {
  const change = (id: string, next: Partial<TierDraft>) =>
    onChange(tiers.map((t) => (t.id === id ? { ...t, ...next } : t)))
  return (
    <FormSection
      title="Giá sỉ theo số lượng"
      action={
        tiers.length < MAX_TIERS && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-mr-2.5 text-primary"
            onClick={() =>
              onChange([...tiers, { id: crypto.randomUUID(), from: null, price: null }])
            }
          >
            <Plus aria-hidden />
            Thêm mức
          </Button>
        )
      }
    >
      {tiers.length === 0 ? (
        <p className="text-muted-foreground text-sm">Mua từ một số lượng thì tự ra giá thấp hơn.</p>
      ) : (
        <ul className="grid gap-2">
          <li aria-hidden className={`${ROW} text-muted-foreground text-xs`}>
            <span>Mua từ</span>
            <span>Giá mỗi {unit || 'cái'}</span>
          </li>
          {tiers.map((t, i) => (
            <li key={t.id} className={ROW}>
              <UnitInput
                aria-label={`Mức ${i + 1}: mua từ`}
                placeholder="10"
                width="w-full"
                unit={unit}
                min={2}
                max={99_999}
                value={t.from ?? ''}
                onChange={(e) =>
                  change(t.id, { from: e.target.value === '' ? null : Number(e.target.value) })
                }
              />
              <MoneyInput
                aria-label={`Mức ${i + 1}: giá mỗi ${unit || 'cái'}`}
                placeholder="45.000"
                step={1000}
                value={t.price}
                onChange={(price) => change(t.id, { price: price ?? null })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Bỏ mức ${i + 1}`}
                onClick={() => onChange(tiers.filter((other) => other.id !== t.id))}
              >
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </FormSection>
  )
}

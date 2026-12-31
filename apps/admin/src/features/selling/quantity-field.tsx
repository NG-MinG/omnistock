import { Minus, Plus } from 'lucide-react'
import { LabeledField } from '@/components/labeled-field'
import { Stepper } from '@/components/stepper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { say, sayFor } from '@/lib/wording'

type Props = {
  label: string
  /** Số phần bàn đang gọi. */
  max: number
  value: string
  onChange: (value: string) => void
}

export function QuantityField({ label, max, value, onChange }: Props) {
  const amount = Number(value)
  return (
    <LabeledField label={label} hint={sayFor(`Bàn đang gọi ${max} phần`, `Đơn đang có ${max} cái`)}>
      {(c) => (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            aria-label={say('Bớt một phần')}
            disabled={amount <= 1}
            onClick={() => onChange(String(amount - 1))}
          >
            <Minus aria-hidden />
          </Button>
          <Input
            {...c}
            inputMode="numeric"
            className="h-12 flex-1 text-center font-medium text-lg tabular-nums"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <Button
            type="button"
            variant="secondary"
            size="icon-lg"
            aria-label={say('Thêm một phần')}
            disabled={amount >= max}
            onClick={() => onChange(String((amount || 0) + 1))}
          >
            <Plus aria-hidden />
          </Button>
        </div>
      )}
    </LabeledField>
  )
}

type PortionsProps = {
  label: string
  value: number
  max: number
  onChange: (value: number) => void
}

/** Bớt, thêm ngay tại dòng; dùng trong danh sách nhiều món. */
export const Portions = ({ label, value, max, onChange }: PortionsProps) => (
  <fieldset aria-label={label} className="shrink-0">
    <Stepper
      name={say('một phần')}
      label={say('Số phần')}
      value={value}
      max={max}
      onChange={onChange}
      showMax
    />
  </fieldset>
)

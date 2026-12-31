import { useTypedCount } from '@omnistock/shared/typed-count'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Props = {
  /** Tên hàng, để trình đọc màn hình biết đang bớt, thêm thứ gì. */
  name: string
  /** Tên của ô số, mặc định là "Số lượng" kèm tên hàng. */
  label?: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  /** Bớt ở mức thấp nhất là bỏ hẳn dòng đó: báo 0. */
  removable?: boolean
  /** Hiện "/8" cạnh số khi người bấm cần biết mức cao nhất. */
  showMax?: boolean
}

/** Bớt, số lượng, thêm: ba phần chung một khung. Con số luôn gõ được. */
export function Stepper(props: Props) {
  const { name, value, onChange, min = 1, max = 999, removable, showMax } = props
  const typed = useTypedCount({ value, min, max, onChange })
  return (
    <span className="flex shrink-0 items-center rounded-lg border border-line-strong bg-card">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Bớt ${name}`}
        disabled={value <= min && !removable}
        onClick={() => onChange(value - 1)}
      >
        <Minus aria-hidden />
      </Button>
      <Input
        {...typed}
        aria-label={props.label ?? `Số lượng ${name}`}
        className={`h-8 ${max > 999 ? 'w-16' : 'w-11'} bg-muted px-1 text-center font-medium tabular-nums hover:border-primary`}
      />
      {showMax && <span className="pl-1.5 text-muted-foreground tabular-nums">/{max}</span>}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Thêm ${name}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus aria-hidden />
      </Button>
    </span>
  )
}

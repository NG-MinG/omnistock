import { useTypedCount } from '@omnistock/shared/typed-count'
import { Minus, Plus } from 'lucide-react'

type Props = {
  name: string
  quantity: number
  onChange: (quantity: number) => void
  /** Bấm bớt không xuống quá mức này. 0 là bỏ mặt hàng. */
  min?: number
  max: number
  /** Đợi gõ xong mới đổi giỏ. */
  lazy?: boolean
  /** Nổi trên ảnh mặt hàng. */
  raised?: boolean
}

/** Bớt, số, thêm trong một viên; mỗi phần đủ 44 px cho ngón tay, số gõ được. */
export function Stepper({ name, quantity, onChange, min = 0, max, lazy, raised }: Props) {
  // Đang gõ "05" thì số 0 chưa có nghĩa là bỏ mặt hàng, trừ khi đã gõ xong.
  const typed = useTypedCount({ value: quantity, min: lazy ? min : 1, max, onChange, lazy })
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full font-medium ${raised ? 'bg-card lift-2' : 'bg-secondary'}`}
    >
      <button
        type="button"
        aria-label={`Bớt ${name}`}
        disabled={quantity <= min}
        onClick={() => onChange(quantity - 1)}
        className={ROUND}
      >
        <Minus aria-hidden className="size-5" />
      </button>
      <input
        {...typed}
        aria-label={`Số lượng ${name}`}
        className={`h-9 w-11 rounded-lg border border-input text-center text-base tabular-nums ${raised ? 'bg-secondary' : 'bg-card'}`}
      />
      <button
        type="button"
        aria-label={`Thêm ${name}`}
        disabled={quantity >= max}
        onClick={() => onChange(quantity + 1)}
        className={ROUND}
      >
        <Plus aria-hidden className="size-5" />
      </button>
    </span>
  )
}

const ROUND =
  'grid size-11 place-items-center rounded-full text-primary disabled:text-muted-foreground disabled:opacity-50'

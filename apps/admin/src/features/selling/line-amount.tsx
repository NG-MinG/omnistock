import type { CartLine } from '@omnistock/shared/cart'
import { Pencil, X } from 'lucide-react'
import { Stepper } from '@/components/stepper'
import { Button } from '@/components/ui/button'
import { measuredText } from '@/lib/measure'

/** "1,25 kg", hoặc "3×" với mặt hàng thường. */
export const amountText = (line: CartLine) =>
  line.measured ? measuredText(line.measured, line.item.measure) : `${line.quantity}×`

type Props = {
  line: CartLine
  onQuantity: (quantity: number) => void
  most?: number
  /** Cân lại. */
  onWeigh: () => void
}

/** Phần bớt thêm của một dòng trong giỏ. Mặt hàng cân thì sửa số cân hoặc bỏ cả lần cân. */
export function LineQuantity({ line, onQuantity, most = 999, onWeigh }: Props) {
  const { name } = line.item
  if (!line.measured) {
    return <Stepper name={name} value={line.quantity} max={most} onChange={onQuantity} removable />
  }
  return (
    <span className="flex shrink-0 items-center gap-1">
      <Button type="button" variant="outline" size="sm" className="tabular-nums" onClick={onWeigh}>
        {amountText(line)}
        <span className="sr-only"> {name}, sửa</span>
        <Pencil aria-hidden className="text-muted-foreground" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Bỏ ${name} ${amountText(line)}`}
        onClick={() => onQuantity(0)}
      >
        <X aria-hidden />
      </Button>
    </span>
  )
}

import { type CartLine, lineAmount } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { ShoppingBasket, X } from 'lucide-react'
import { Button } from '@/components/button'

type Props = {
  cart: CartLine[]
  /** Màn rộng đã có giỏ bên phải, chỉ còn câu báo. */
  wide: boolean
  problem: string | undefined
  onDismiss: () => void
  onReview: () => void
}

/** Nổi trên đáy trang: câu báo và nút mở giỏ. */
export function BasketBar({ cart, wide, problem, onDismiss, onReview }: Props) {
  const chosen = cart.reduce((sum, l) => sum + l.quantity, 0)
  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 mx-auto grid max-w-2xl gap-2 px-3 pb-2 empty:hidden lg:bottom-2">
      {problem && (
        <div className="rise flex items-start gap-2 rounded-tile bg-card py-1.5 pr-1.5 pl-4 lift-3">
          <p role="alert" className="flex-1 py-2.5 text-destructive">
            {problem}
          </p>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={onDismiss}
            className="grid size-11 shrink-0 place-items-center rounded-full"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
      )}
      {!wide && chosen > 0 && (
        <Button
          className="slide-up min-h-14 w-full justify-between! px-4! lift-3"
          onClick={onReview}
        >
          <span className="flex items-center gap-2.5">
            <ShoppingBasket aria-hidden className="size-5.5" />
            <span key={chosen} className="tick">
              Xem {chosen} hàng đã chọn<span className="opacity-0">,</span>
            </span>
          </span>
          <span className="text-lg tabular-nums">
            {formatVnd(cart.reduce((all, l) => all + lineAmount(l), 0))}
          </span>
        </Button>
      )}
    </div>
  )
}

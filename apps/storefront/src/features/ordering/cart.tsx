import { type CartLine, lineAmount } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import { ShoppingBasket } from 'lucide-react'
import type { ReactNode } from 'react'
import { Photo } from '@/components/photo'
import { Sheet } from '@/components/sheet'
import { Stepper } from '@/components/stepper'
import { MAX_QUANTITY } from './limits'
import type { TableMenu } from './table-menu'
import type { Basket } from './use-basket'
import { nounOf } from './words'

type Props = {
  title: string
  menu: TableMenu
  basket: Pick<Basket, 'cart' | 'change' | 'annotate'>
  /** Tổng tiền và nút chốt. */
  footer: ReactNode
}

/** Điện thoại: giỏ mở lên từ thanh dưới. */
export const CartSheet = ({ onClose, ...props }: Props & { onClose: () => void }) => (
  <Sheet title={props.title} onClose={onClose} footer={props.footer}>
    <Lines {...props} />
  </Sheet>
)

/** Màn rộng: giỏ luôn mở bên phải thực đơn. */
export function CartAside(props: Props) {
  return (
    <aside
      aria-label={props.title}
      className="sheet sticky top-4 flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden"
    >
      <h2 className="display px-4 pt-4 text-lg">{props.title}</h2>
      {props.basket.cart.length === 0 ? (
        <div className="grid justify-items-center gap-3 px-4 pt-10 pb-14 text-center text-muted-foreground">
          <ShoppingBasket aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
          <p>Chưa chọn {nounOf(props.menu)} nào.</p>
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            <Lines {...props} />
          </div>
          <div className="grid gap-3 border-t p-4">{props.footer}</div>
        </>
      )}
    </aside>
  )
}

function Lines({ menu, basket: { cart, change, annotate } }: Props) {
  const photoOf = new Map(
    menu.categories.flatMap((c) => c.items.map((i) => [i.id, i.photoId] as const)),
  )
  const inTicket = new Set(
    menu.categories.flatMap((c) => c.items.flatMap((i) => (i.inTicket ? [i.id] : []))),
  )
  return (
    <ul className="divide-y">
      {cart.map((l) => (
        <li key={l.key} className="rise grid grid-cols-1 gap-2.5 py-3.5">
          <div className="flex gap-3">
            <Photo
              tenantId={menu.tenantId}
              photoId={photoOf.get(l.item.id)}
              size="small"
              name={l.item.name}
              className="size-12 shrink-0 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="font-normal leading-snug">{l.item.name}</p>
              {l.options.length > 0 && (
                <p className="text-muted-foreground text-sm">
                  {l.options.map((o) => o.name).join(', ')}
                </p>
              )}
            </div>
            <p className="shrink-0 whitespace-nowrap font-medium tabular-nums">
              {inTicket.has(l.item.id) && lineAmount(l) === 0
                ? 'Trong vé'
                : formatVnd(lineAmount(l))}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              aria-label={`Ghi chú cho ${l.item.name}`}
              placeholder="Ghi chú"
              defaultValue={l.note}
              maxLength={200}
              onBlur={(e) => {
                const note = e.target.value.trim()
                if (note !== l.note) annotate(l, note)
              }}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3"
            />
            <Stepper
              name={l.item.name}
              quantity={l.quantity}
              max={MAX_QUANTITY}
              onChange={(next) => change(l.key, next - l.quantity)}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

type FootProps = {
  cart: CartLine[]
  /** Khoản sẽ cộng thêm ngoài tiền món, ví dụ "phí dịch vụ 5%". */
  extras: string
  warning: string | undefined
  problem: string | undefined
  /** Nút chốt. */
  children: ReactNode
}

export function CartFoot({ cart, extras, warning, problem, children }: FootProps) {
  const total = cart.reduce((sum, l) => sum + lineAmount(l), 0)
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium">
          Tạm tính
          {extras && (
            <span className="block font-normal text-muted-foreground text-sm">
              Chưa gồm {extras}
            </span>
          )}
        </p>
        <p className="display shrink-0 whitespace-nowrap text-2xl tabular-nums">
          <span key={total} className="tick">
            {formatVnd(total)}
          </span>
        </p>
      </div>
      {warning && <p className="rounded-lg bg-warn px-3 py-2.5 text-sm">{warning}</p>}
      {problem && (
        <p role="alert" className="rounded-lg bg-gone px-3 py-2.5 text-sm">
          {problem}
        </p>
      )}
      {children}
    </>
  )
}

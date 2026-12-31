import {
  addToCart,
  type CartLine,
  changeQuantity,
  countsOf,
  lineAmount,
  replaceLine,
  toRound,
} from '@omnistock/shared/cart'
import { useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { ChevronUp, PencilLine, ShoppingBasket } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import {
  type Buffet,
  type Item,
  type RoundRequest,
  type StoreView,
  useGetStoreMenu,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { confirmFirst } from '@/components/confirm-dialog'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import type { SalesChannel } from '@/lib/channels'
import { errorText } from '@/lib/form'
import { formatVnd } from '@/lib/format'
import { perUnit } from '@/lib/measure'
import { say } from '@/lib/wording'
import { DishGrid } from './dish-grid'
import { LineQuantity } from './line-amount'
import { PickDialog } from './pick-dialog'
import { menuOn } from './source'
import { repriced } from './wholesale'

type Props = {
  store: StoreView
  /** `id` giữ nguyên khi gửi lại, để máy chủ nhận ra. */
  send: (id: string, round: RoundRequest) => Promise<unknown>
  onPicked?: (any: boolean) => void
  onSent: (id: string) => void
  title?: string
  /** Đơn ở quầy không nhận món phải nấu. */
  goodsOnly?: boolean
  /** Giá theo kênh này. */
  channel?: SalesChannel
  /** Vé buffet của bàn đang gọi. */
  buffet?: Buffet | null
  /** Câu báo khi ô nhập thêm chưa đúng. */
  check?: () => string | undefined
  /** Ô nhập thêm, nằm cùng các món đã chọn. */
  children?: ReactNode
}

export function OrderTaking(props: Props) {
  const { store, onPicked, onSent, goodsOnly, channel = 'DIRECT', buffet } = props
  const queries = useQueryClient()
  // Giá có thể tự đổi theo lịch trong lúc màn này đang mở.
  const menu = useGetStoreMenu(store.id, { query: { refetchInterval: 60_000 } })
  const [picked, setCart] = useState<CartLine[]>([])
  const [choosing, setChoosing] = useState<{ item: Item; line?: CartLine } | null>(null)
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  // Điện thoại: giỏ thu thành một thanh, bấm mới mở, để không che lưới món.
  const [open, setOpen] = useState(false)
  const sending = useRef(false)
  // Một mã cho một lượt gọi: gửi lại sau khi đứt mạng thì bếp không nhận hai lần.
  const round = useRef(crypto.randomUUID())
  const sent = useRef(false)
  const listId = useId()
  const shown = menu.data && menuOn(menu.data, channel, buffet)
  const cart = shown ? repriced(picked, shown, channel) : picked
  useBlocker({
    shouldBlockFn: async () =>
      cart.length > 0 &&
      !sent.current &&
      !(await confirmFirst({
        title: say('Bỏ các món này?'),
        detail: say('Món đã chọn chưa gửi bếp.'),
        stay: 'Ở lại',
        go: say('Bỏ món'),
      })),
    enableBeforeUnload: cart.length > 0,
  })

  const any = cart.length > 0
  useEffect(() => onPicked?.(any), [any, onPicked])

  if (menu.isPending) return <LoadingPage shape="tiles" />
  if (!shown) return <LoadError error={menu.error} retry={() => void menu.refetch()} />

  function pick(item: Item) {
    if (item.optionGroupIds.length > 0 || item.measure) setChoosing({ item })
    else setCart((now) => addToCart(now, { item, options: [], quantity: 1, note: '' }))
  }

  async function send() {
    if (sending.current) return
    const invalid = props.check?.()
    if (invalid) {
      setProblem(invalid)
      setOpen(true)
      return
    }
    sending.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await props.send(round.current, { lines: toRound(cart) })
      sent.current = true
      toast.add({
        type: 'success',
        title: say(`${verb === 'Gọi' ? 'Đã gọi' : 'Đã gửi bếp'} ${count} món`),
      })
      onSent(round.current)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ROUND_REUSED') {
        round.current = crypto.randomUUID()
        setProblem(
          say(
            'Lần gửi trước đã tới bếp. Xem lại phần đã gọi của bàn, bỏ món trùng ở đây rồi gửi phần còn thiếu.',
          ),
        )
      } else {
        setProblem(errorText(error))
      }
    } finally {
      sending.current = false
      setBusy(false)
      void queries.invalidateQueries()
    }
  }

  const count = cart.reduce((sum, l) => sum + l.quantity, 0)
  const total = formatVnd(cart.reduce((sum, l) => sum + lineAmount(l), 0))
  // Chỉ có hàng bán nguyên món thì không có gì gửi bếp.
  const goods = new Set(
    shown.categories.flatMap((c) => c.items.filter((i) => !i.needsKitchen).map((i) => i.id)),
  )
  const inTicket = new Set(
    shown.categories
      .filter((c) => buffet?.categoryIds.includes(c.id))
      .flatMap((c) => c.items.map((i) => i.id)),
  )
  const verb = cart.every((l) => goods.has(l.item.id)) ? 'Gọi' : 'Gửi bếp'
  return (
    <div className="split lg:grid lg:grid-cols-[minmax(0,1fr)_23rem]">
      <DishGrid
        menu={shown}
        inCart={countsOf(cart)}
        onPick={pick}
        {...(goodsOnly && { goodsOnly })}
        {...(buffet && { buffet })}
      />
      <section
        aria-label={say('Món chờ gửi bếp')}
        className={`sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 lg:self-start border-t bg-card py-2.5 lift-dock md:bottom-0 lg:top-(--bar) lg:bottom-auto lg:border-0 lg:py-5 lg:shadow-none ${cart.length === 0 ? 'hidden lg:block' : ''}`}
      >
        <h2 className="display hidden pb-2 text-lg lg:block">{props.title ?? 'Lượt gọi này'}</h2>
        {cart.length === 0 ? (
          <p className="grid justify-items-center gap-3 text-balance py-10 text-center text-muted-foreground">
            <ShoppingBasket aria-hidden className="size-8 text-primary/60" />
            {say('Bấm món ở bên trái để thêm. Bấm lần nữa là thêm một phần.')}
          </p>
        ) : (
          <>
            <ul
              id={listId}
              className={`max-h-[45dvh] divide-y overflow-y-auto lg:block lg:max-h-[55dvh] ${open ? 'mb-2' : 'hidden'}`}
            >
              {cart.map((l) => (
                <li key={l.key} className="rise grid gap-0.5 py-2.5">
                  <span className="flex items-start justify-between gap-3 font-normal">
                    <span className="min-w-0 break-words">
                      {l.item.name}
                      <Extras options={l.options.map((o) => o.name)} />
                      {l.measured && (
                        <span className="block font-normal text-muted-foreground text-xs tabular-nums">
                          {formatVnd(l.item.price)}
                          {perUnit(l.item.measure)}
                        </span>
                      )}
                      {l.wholesale && (
                        <span className="block font-normal text-muted-foreground text-xs tabular-nums">
                          Giá sỉ {formatVnd(l.item.price)}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {inTicket.has(l.item.id) && lineAmount(l) === 0
                        ? 'Trong vé'
                        : formatVnd(lineAmount(l))}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-3">
                    <CartNote
                      line={l}
                      onChange={(note) =>
                        // Đổi ghi chú là đổi dòng: có thể nhập vào dòng khác cùng ghi chú.
                        setCart((now) =>
                          l.measured
                            ? replaceLine(now, l.key, { ...l, note })
                            : addToCart(
                                now.filter((other) => other.key !== l.key),
                                { ...l, note },
                              ),
                        )
                      }
                    />
                    <LineQuantity
                      line={l}
                      onQuantity={(next) =>
                        setCart((now) => changeQuantity(now, l.key, next - l.quantity))
                      }
                      onWeigh={() => {
                        const item = shown.categories
                          .flatMap((c) => c.items)
                          .find((i) => i.id === l.item.id)
                        if (item) setChoosing({ item, line: l })
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
            {props.children && (
              <div className={`border-t py-3 lg:block ${open ? '' : 'hidden'}`}>
                {props.children}
              </div>
            )}
            <p className="hidden items-baseline justify-between border-t pt-3 lg:flex">
              <span>Tạm tính</span>
              <span className="display text-lg tabular-nums">{total}</span>
            </p>
            {problem && <Problem className="mb-2 lg:mt-2 lg:mb-0">{problem}</Problem>}
            <div className="flex items-center gap-2 lg:mt-3">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => setOpen(!open)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring lg:hidden"
              >
                <ShoppingBasket aria-hidden className="size-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="sr-only">{say('Món đã chọn: ')}</span>
                  <span key={count} className="tick font-medium tabular-nums">
                    {total}
                  </span>
                </span>
                <ChevronUp
                  aria-hidden
                  className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
                />
              </button>
              <Button
                size="lg"
                className="lg:w-full"
                disabled={busy}
                focusableWhenDisabled
                onClick={send}
              >
                {verb} {count}
                {say(' món')}
              </Button>
            </div>
          </>
        )}
      </section>
      {choosing && (
        <PickDialog
          menu={shown}
          {...choosing}
          onAdd={(line) =>
            setCart((now) =>
              choosing.line ? replaceLine(now, choosing.line.key, line) : addToCart(now, line),
            )
          }
          onClose={() => setChoosing(null)}
        />
      )}
    </div>
  )
}

/** Nút và ô nhập cao bằng nhau, để đang gõ mà bấm "Gửi bếp" thì nút không chạy khỏi ngón tay. */
function CartNote({ line, onChange }: { line: CartLine; onChange: (note: string) => void }) {
  const [editing, setEditing] = useState(false)
  if (editing) {
    return (
      <Input
        autoFocus
        aria-label={`Ghi chú cho ${line.item.name}`}
        placeholder="Ví dụ: không hành"
        defaultValue={line.note}
        maxLength={200}
        className="h-9 pointer-coarse:h-11"
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const note = e.target.value.trim()
          setEditing(false)
          if (note !== line.note) onChange(note)
        }}
      />
    )
  }
  return (
    <button
      type="button"
      title={line.note || undefined}
      onClick={() => setEditing(true)}
      className="flex h-9 min-w-0 items-center gap-1.5 rounded-paper font-normal text-primary text-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:h-11"
    >
      <PencilLine aria-hidden className="size-4 shrink-0" />
      <span className="truncate">{line.note || 'Ghi chú'}</span>
      <span className="sr-only"> cho {line.item.name}</span>
    </button>
  )
}

export function Extras({ options, note }: { options: string[]; note?: string | null | undefined }) {
  if (options.length === 0 && !note) return null
  return (
    <span className="block break-words font-normal text-foreground/80 text-xs">
      {options.join(', ')}
      {note && (
        <>
          {options.length > 0 && <span className="sr-only">, </span>}
          <span className={options.length > 0 ? 'block' : ''}>
            <PencilLine aria-hidden className="-mt-0.5 mr-1 inline size-[1em] text-primary" />
            <span className="sr-only">Ghi chú: </span>
            {note}
          </span>
        </>
      )}
    </span>
  )
}

import { type CartLine, countsOf, lineAmount, MOST_GOODS } from '@omnistock/shared/cart'
import { Link, useBlocker, useNavigate } from '@tanstack/react-router'
import {
  Banknote,
  ChevronDown,
  CircleCheck,
  ClockArrowDown,
  FileText,
  HandCoins,
  Package,
  Percent,
  ScanBarcode,
  ShieldCheck,
  Truck,
  Undo2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  type Item,
  type StoreView,
  useGetMyShift,
  useGetQuote,
  useGetStoreMenu,
  useListCouriers,
  useListWorkers,
} from '@/api/generated/api'
import { confirmFirst } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { MoreMenu } from '@/components/more-menu'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Button, buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { withTickets } from '@/features/selling/buffet'
import { DishGrid } from '@/features/selling/dish-grid'
import { amountText, LineQuantity } from '@/features/selling/line-amount'
import { likelyCash } from '@/features/selling/order-dialogs'
import { PickDialog } from '@/features/selling/pick-dialog'
import { QuoteSheet } from '@/features/selling/quote-sheet'
import { menuOn, SourceFields } from '@/features/selling/source'
import { channelOf } from '@/lib/channels'
import { formatVnd } from '@/lib/format'
import { findScanned, perUnit } from '@/lib/measure'
import { useScanner } from '@/lib/use-scanner'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { Buyer } from './buyer'
import { type Finished, useSale } from './use-sale'

type Props = {
  store: StoreView
  /** Mã các hàng điền sẵn, cách nhau bằng dấu phẩy. */
  add?: string
  /** Người làm các dịch vụ điền sẵn, theo lịch hẹn. */
  worker?: string
  /** Giao một chuyến của báo giá này: điền sẵn phần còn lại. */
  quoteId?: string
  /** Đơn sắp lập là của lịch hẹn này. */
  appointmentId?: string
  /** Bỏ `add` khỏi địa chỉ, để tải lại trang không thêm lần nữa. */
  onAdded: () => Promise<void>
}

/** Quét, thu tiền mặt, đưa hàng. Quét hàng kế tiếp là bắt đầu khách mới. */
export function CounterPage({ store, add, worker, quoteId, appointmentId, onAdded }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  // Giá có thể tự đổi theo lịch trong lúc màn này đang mở.
  const menu = useGetStoreMenu(store.id, { query: { refetchInterval: 60_000 } })
  const shift = useGetMyShift(store.id)
  const quote = useGetQuote(store.id, quoteId ?? '', { query: { enabled: !!quoteId } })
  const quotes = !useRules(store.id).hidden.includes('SHOW_QUOTES')
  const sale = useSale(store, menu.data)
  const [quoting, setQuoting] = useState(false)
  const [given, setGiven] = useState<number | null>(null)
  const [missed, setMissed] = useState<string>()
  // Điện thoại: chỉ hiện hàng vừa thêm và tổng, bấm "Tính tiền" mới mở, để không che lưới hàng.
  const [open, setOpen] = useState(false)
  /** Đang hỏi số cân, của hàng mới hoặc của dòng đã có. */
  const [weighing, setWeighing] = useState<{ item: Item; line?: CartLine } | null>(null)
  const shown = menu.data && menuOn(menu.data, sale.source.channel)
  const goods = (shown?.categories ?? []).flatMap((c) => c.items.filter((i) => !i.needsKitchen))
  // Chỉ bán qua mạng thì lưới tại quán trống, nhưng vẫn phải tới được ô chọn kênh.
  const all = menu.data ? withTickets(menu.data).categories : []
  const stocked = all.some((c) => c.items.some((i) => !i.needsKitchen))
  const search = { store: store.id }
  const params = { tenantId: tenant.id }

  function pick(item: Item, measured?: number, workerId?: string) {
    if (item.measure && !measured) return setWeighing({ item })
    if (sale.finished) {
      setGiven(null)
      setOpen(false)
    }
    setMissed(sale.add(item, measured, workerId))
  }
  useScanner((code) => {
    const found = findScanned(goods, code)
    const item = found?.item
    // Quét mã vận đơn dán trên gói hàng thay cho gõ mã.
    if (!item && sale.market && !sale.source.code && !sale.locked) {
      sale.setSource({ ...sale.source, code })
    } else if (item && !item.soldOut) pick(item, found?.measured)
    else if (item) setMissed(`${item.name} đang báo hết`)
    else {
      const everything = all.flatMap((c) => c.items)
      const elsewhere = findScanned(everything, code)?.item
      setMissed(
        elsewhere
          ? `${elsewhere.name} không bán ở kênh ${channelOf(sale.source.channel).label}`
          : `Không có hàng nào mang mã ${code}`,
      )
    }
  }, !menu.isPending)
  const leaving = useRef(false)
  const unfinished = sale.cart.length > 0 && !sale.finished
  const added = useRef(false)
  function forget() {
    leaving.current = true
    void onAdded().finally(() => {
      leaving.current = false
    })
  }
  useEffect(() => {
    if (!quote.data || added.current || !menu.data) return
    added.current = true
    const left = quote.data.lines.filter((l) => l.quantity > l.delivered)
    const lines = left.flatMap((l) =>
      goods
        .filter((i) => i.id === l.itemId && !i.soldOut)
        .map((item) => ({
          item,
          options: [],
          note: '',
          quantity: l.quantity - l.delivered,
        })),
    )
    sale.deliver(quote.data, lines)
    const absent = left.filter((l) => !lines.some((found) => found.item.id === l.itemId))
    if (absent.length > 0) {
      setMissed(`Đang hết hoặc ngừng bán: ${absent.map((l) => l.name).join(', ')}`)
    }
    forget()
  })
  useEffect(() => {
    if (!(add || appointmentId) || added.current || !menu.data) return
    added.current = true
    if (appointmentId) sale.serve(appointmentId)
    const wanted = add?.split(',') ?? []
    const found = wanted.flatMap((id) => goods.filter((i) => i.id === id && !i.soldOut))
    for (const item of found) pick(item, undefined, worker)
    if (found.length < wanted.length) setMissed('Có dịch vụ không còn bán, hãy chọn lại.')
    forget()
  })
  useBlocker({
    shouldBlockFn: async () =>
      unfinished &&
      !leaving.current &&
      !(await confirmFirst({
        title: 'Rời màn này?',
        detail: 'Hàng đã quét chưa thu tiền.',
        stay: 'Ở lại',
        go: 'Rời màn',
      })),
    enableBeforeUnload: unfinished,
  })

  if (menu.isPending || (quoteId && quote.isPending)) return <LoadingPage shape="tiles" />
  if (!shown) return <LoadError error={menu.error} retry={() => void menu.refetch()} />
  if (quoteId && quote.isError && !quote.data) {
    return <LoadError error={quote.error} retry={() => void quote.refetch()} />
  }
  const closed = shift.data && !shift.data.shift
  const next = () => {
    sale.reset()
    setGiven(null)
    setMissed(undefined)
    setOpen(false)
  }
  const inCart = countsOf(sale.finished ? [] : sale.cart)

  return (
    <>
      <PageHeader
        title="Quầy"
        hint={say(
          'Máy quét dùng được ngay, con trỏ ở đâu cũng nhận. Món phải nấu thì bán ở Bàn hoặc Mang đi.',
        )}
        action={
          can(tenant, 'RETURN') && (
            <Link
              to="/shops/$tenantId/orders"
              params={params}
              search={{ ...search, q: '' }}
              className={buttonVariants({ variant: 'secondary' })}
            >
              <Undo2 aria-hidden />
              Khách trả hàng
            </Link>
          )
        }
      />
      {closed && (
        <Notice
          action={
            <Link
              to="/shops/$tenantId/shifts"
              params={params}
              search={search}
              className={NOTICE_LINK}
            >
              Mở ca
            </Link>
          }
        >
          Bạn chưa mở ca nên chưa thu tiền được.
        </Notice>
      )}
      {!stocked ? (
        <EmptyState
          icon={Package}
          title="Chưa có hàng hóa nào."
          detail="Màn này bán áo, nước lon, bánh gói: thứ đưa ngay cho khách, không qua bếp."
          action={
            can(tenant, 'MENU') && (
              <Link to="/shops/$tenantId/menu" params={params} className={buttonVariants()}>
                Thêm hàng hóa
              </Link>
            )
          }
        />
      ) : (
        <div className="split max-lg:flex max-lg:min-h-[calc(100dvh-10.75rem)] max-lg:flex-col md:max-lg:min-h-[calc(100dvh-9.5rem)] lg:grid lg:grid-cols-[minmax(0,1fr)_25rem]">
          <DishGrid
            menu={shown}
            inCart={inCart}
            onPick={pick}
            goodsOnly
            searchLabel="Tìm hàng, mã vạch"
          />
          <section
            aria-label="Hàng khách mua"
            className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 mt-auto border-t bg-card py-3 lift-dock md:bottom-0 lg:top-(--bar) lg:bottom-auto lg:mt-0 lg:self-start lg:border-0 lg:py-5 lg:shadow-none"
          >
            {missed && <Problem className="mb-3">{missed}</Problem>}
            {!sale.finished && (
              <div className={`pb-3 ${open ? '' : 'max-lg:hidden'}`}>
                {sale.quote ? (
                  <p className="flex items-center gap-3 font-normal">
                    <FileText aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      <span className="block truncate" title={sale.quote.title}>
                        {sale.quote.title}
                      </span>
                      <span className="block text-muted-foreground text-xs">
                        Giao theo báo giá số {sale.quote.number}
                      </span>
                    </span>
                  </p>
                ) : (
                  <SourceFields
                    source={sale.source}
                    onChange={sale.setSource}
                    locked={sale.locked}
                  />
                )}
                {!sale.market && can(tenant, 'LOOKUP') && (
                  <Buyer
                    buyer={sale.buyer}
                    group={sale.group}
                    locked={sale.locked || !!sale.quote?.customerId}
                    onChange={sale.setBuyer}
                  />
                )}
              </div>
            )}
            {sale.finished ? (
              <Done store={store} sale={sale.finished} onNext={next} />
            ) : sale.cart.length === 0 ? (
              <p className="flex items-center justify-center gap-3 text-muted-foreground lg:grid lg:justify-items-center lg:border-t lg:py-14 lg:text-center">
                <ScanBarcode aria-hidden className="size-8 text-primary/60 lg:size-12" />
                Quét mã vạch, hoặc bấm hàng.
              </p>
            ) : (
              <>
                {!open && (
                  <Collapsed
                    line={sale.cart.at(-1)}
                    total={sale.total}
                    onOpen={() => setOpen(true)}
                  />
                )}
                <form
                  className={open ? '' : 'max-lg:hidden'}
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!closed) void sale.collect(given)
                  }}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    className="mb-1 w-full lg:hidden"
                    onClick={() => setOpen(false)}
                  >
                    <ChevronDown aria-hidden />
                    Chọn thêm hàng
                  </Button>
                  <Lines
                    store={store}
                    onWorker={sale.setWorker}
                    cart={sale.cart}
                    locked={sale.locked}
                    onQuantity={sale.setQuantity}
                    onWeigh={(line) => {
                      const item = goods.find((i) => i.id === line.item.id)
                      if (item) setWeighing({ item, line })
                    }}
                  />
                  <Checkout
                    sale={sale}
                    given={given}
                    onGiven={setGiven}
                    closed={!!closed}
                    {...(quotes && can(tenant, 'QUOTE') && { onQuote: () => setQuoting(true) })}
                    onLater={(pay) =>
                      void sale.keepForLater((orderId) => {
                        leaving.current = true
                        void navigate({
                          to: '/shops/$tenantId/orders/$orderId',
                          params: { ...params, orderId },
                          search: { ...search, ...(pay && { pay: 1 as const }) },
                        })
                      })
                    }
                    onNext={next}
                  />
                </form>
              </>
            )}
          </section>
        </div>
      )}
      {quoting && (
        <QuoteSheet
          store={store}
          menu={shown}
          cart={sale.cart}
          buyer={sale.buyer}
          group={sale.group}
          onMade={(id) => {
            leaving.current = true
            sale.reset()
            void navigate({
              to: '/shops/$tenantId/quotes/$quoteId',
              params: { ...params, quoteId: id },
              search,
            })
          }}
          onClose={() => setQuoting(false)}
        />
      )}
      {weighing && (
        <PickDialog
          menu={shown}
          {...weighing}
          plain
          onAdd={(line) =>
            weighing.line
              ? sale.reweigh(weighing.line.key, line)
              : pick(weighing.item, line.measured)
          }
          onClose={() => setWeighing(null)}
        />
      )}
    </>
  )
}

function Collapsed(props: { line: CartLine | undefined; total: number; onOpen: () => void }) {
  const { line, total } = props
  return (
    <div className="flex items-center gap-3 lg:hidden">
      <span className="min-w-0 flex-1">
        {line && (
          <span className="block truncate text-muted-foreground text-sm">
            {amountText(line)} {line.item.name}
          </span>
        )}
        <span key={total} className="tick block display text-2xl tabular-nums">
          {formatVnd(total)}
        </span>
      </span>
      <Button size="lg" onClick={props.onOpen}>
        Tính tiền
      </Button>
    </div>
  )
}

/** Hàng vừa quét nằm trên cùng, để thu ngân và khách cùng thấy. */
function Lines(props: {
  store: StoreView
  cart: CartLine[]
  locked: boolean
  onQuantity: (key: string, quantity: number) => void
  onWeigh: (line: CartLine) => void
  onWorker: (key: string, workerId: string) => void
}) {
  const workers = useListWorkers(props.store.id, {
    query: { enabled: props.cart.some((l) => l.item.service) },
  })
  const people = (workers.data ?? []).filter((w) => w.active)
  return (
    <ul className="max-h-[34dvh] divide-y overflow-y-auto lg:max-h-[max(11rem,calc(100dvh-35rem))]">
      {props.cart.toReversed().map((l) => (
        <li key={l.key} className="rise grid gap-1 py-2.5">
          <span className="flex items-start justify-between gap-3 font-normal">
            <ItemName name={l.item.name} />
            <span className="shrink-0 tabular-nums">{formatVnd(lineAmount(l))}</span>
          </span>
          <span className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground text-xs tabular-nums">
              {formatVnd(l.item.price)}
              {perUnit(l.item.measure)}
              {l.quoted ? ' giá đã báo' : l.group ? ' giá nhóm' : l.wholesale && ' giá sỉ'}
            </span>
            {props.locked ? (
              <span className="font-medium tabular-nums">{amountText(l)}</span>
            ) : (
              <LineQuantity
                line={l}
                most={MOST_GOODS}
                onQuantity={(quantity) => props.onQuantity(l.key, quantity)}
                onWeigh={() => props.onWeigh(l)}
              />
            )}
          </span>
          {l.item.service && people.length > 0 && (
            <PickOne
              aria-label={`Người làm ${l.item.name}`}
              placeholder="Ai làm?"
              value={l.workerId ?? ''}
              disabled={props.locked}
              onChange={(id) => props.onWorker(l.key, id)}
              options={[
                ...(l.workerId ? [{ value: '', label: 'Chưa ghi' }] : []),
                ...people.map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

function Checkout(props: {
  sale: ReturnType<typeof useSale>
  given: number | null
  onGiven: (given: number | null) => void
  closed: boolean
  /** `pay`: mở luôn hộp thu tiền ở trang của đơn. */
  onLater: (pay: boolean) => void
  /** Cửa hàng có dùng báo giá. */
  onQuote?: () => void
  onNext: () => void
}) {
  const { sale, given, onGiven } = props
  const couriers = useListCouriers()
  const quotable =
    !sale.quote &&
    !sale.locked &&
    sale.source.channel === 'DIRECT' &&
    sale.cart.every((l) => !l.measured)
  const change = given === null ? 0 : given - sale.cash
  return (
    <div className="grid gap-3 border-t pt-3">
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-sm">
          Tổng
          {sale.off > 0 && (
            <span className="block text-muted-foreground text-xs">
              Đã bớt lẻ {formatVnd(sale.off)}
            </span>
          )}
        </span>
        <span key={sale.cash} className="tick display text-2xl tabular-nums">
          {formatVnd(sale.cash)}
        </span>
      </p>
      {!sale.market && (
        <>
          <div className="grid grid-cols-2 gap-2 has-[>:nth-child(3):last-child]:grid-cols-3 max-lg:hidden">
            {likelyCash(sale.cash).map((cash) => (
              <Button
                key={cash}
                type="button"
                variant="outline"
                className="px-1 tabular-nums aria-pressed:border-primary aria-pressed:bg-tint aria-pressed:text-tint-ink"
                aria-pressed={(given ?? sale.cash) === cash}
                onClick={() => onGiven(cash)}
              >
                {cash === sale.cash ? 'Vừa đủ' : formatVnd(cash)}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <LabeledField label="Khách đưa">
              {(c) => (
                <MoneyInput
                  {...c}
                  placeholder={formatVnd(sale.cash).replace(/\D+$/, '')}
                  value={given}
                  onChange={onGiven}
                />
              )}
            </LabeledField>
            <p role="status" className="text-right">
              <span className="block text-sm">{change < 0 ? 'Còn thiếu' : 'Thối lại'}</span>
              <span className="display text-2xl tabular-nums">{formatVnd(Math.abs(change))}</span>
            </p>
          </div>
        </>
      )}
      {sale.problem && <Problem>{sale.problem}</Problem>}
      <div className="flex gap-2">
        <Button
          type="submit"
          size="lg"
          className="flex-1"
          disabled={sale.busy || props.closed}
          focusableWhenDisabled
        >
          {sale.busy ? (
            <Spinner />
          ) : sale.market ? (
            <HandCoins aria-hidden />
          ) : (
            <Banknote aria-hidden />
          )}
          {sale.market ? `${channelOf(sale.source.channel).label} thu hộ` : 'Thu'}{' '}
          {formatVnd(sale.cash)}
        </Button>
        <MoreMenu
          label="Việc khác với đơn này"
          items={[
            {
              label: 'Khách, giảm giá, thu sau',
              icon: Percent,
              onClick: () => props.onLater(false),
              disabled: sale.busy,
            },
            ...(props.onQuote && quotable
              ? [
                  {
                    label: 'Lập báo giá',
                    icon: FileText,
                    onClick: props.onQuote,
                    disabled: sale.busy,
                  },
                ]
              : []),
            ...(sale.market || !couriers.data?.some((c) => c.active)
              ? []
              : [
                  {
                    label: 'Gửi đơn vị giao hàng',
                    icon: Truck,
                    onClick: () => props.onLater(true),
                    disabled: sale.busy,
                  },
                ]),
            ...(sale.locked
              ? [
                  {
                    label: 'Để đơn này lại, bán khách khác',
                    icon: ClockArrowDown,
                    onClick: props.onNext,
                    disabled: sale.busy,
                  },
                ]
              : []),
          ]}
        />
      </div>
    </div>
  )
}

/** Giữ số tiền thối trên màn hình tới khi quét khách kế tiếp. */
function Done(props: { store: StoreView; sale: Finished; onNext: () => void }) {
  const { store, sale, onNext } = props
  const tenant = useTenant()
  return (
    <div role="status" className="grid gap-4">
      <p className="flex items-center gap-2 font-normal">
        <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
        {sale.label}, {sale.change === undefined ? 'sàn thu hộ' : 'đã thu'} {formatVnd(sale.total)}
      </p>
      {sale.change !== undefined && (
        <p className="grid gap-1 rounded-lg bg-tint px-4 py-3 text-tint-ink">
          <span>Thối lại</span>
          <span className="display text-2xl tabular-nums">{formatVnd(sale.change)}</span>
        </p>
      )}
      {sale.tracked && (
        <Link
          to="/shops/$tenantId/orders/$orderId"
          params={{ tenantId: tenant.id, orderId: sale.orderId }}
          search={{ store: store.id }}
          className={buttonVariants({ variant: 'secondary', size: 'lg' })}
        >
          <ShieldCheck aria-hidden />
          Ghi số serial
        </Link>
      )}
      <Button size="lg" onClick={onNext}>
        {sale.change === undefined ? 'Đơn tiếp theo' : 'Khách tiếp theo'}
      </Button>
    </div>
  )
}

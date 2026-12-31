import {
  addToCart,
  type CartLine,
  changeQuantity,
  countsOf,
  lineAmount,
  replaceLine,
} from '@omnistock/shared/cart'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useBlocker, useNavigate } from '@tanstack/react-router'
import { Clock, PackageOpen, ScanBarcode } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  type Item,
  type OrderView,
  putReturn,
  type ReturnableLine,
  type ReturnLineCondition,
  type ReturnRequestReason,
  type StoreView,
  useGetMyShift,
  useGetOrderReturns,
  useGetOrderWarranties,
  useGetStoreMenu,
  useListActivePriceGroups,
  useListPayments,
} from '@/api/generated/api'
import { confirmFirst } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { Stepper } from '@/components/stepper'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { DishGrid } from '@/features/selling/dish-grid'
import { heldByOthers, tracksSerials } from '@/features/selling/labels'
import { LineQuantity } from '@/features/selling/line-amount'
import { PickDialog } from '@/features/selling/pick-dialog'
import { menuOn } from '@/features/selling/source'
import { repriced } from '@/features/selling/wholesale'
import { errorText } from '@/lib/form'
import { formatDateTime, formatVnd } from '@/lib/format'
import { findScanned } from '@/lib/measure'
import { NOTE_LIMIT, type ReasonChoice, reasonToSend, useReasonChoices } from '@/lib/reasons'
import { useScanner } from '@/lib/use-scanner'
import { say } from '@/lib/wording'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { CONDITIONS, RETURN_REASONS } from './labels'
import { SerialPicker } from './serial-picker'
import { type Chosen, comingBack, leftOf, serialProblem, settle } from './settle'

type Tab = 'tra' | 'doi'
type Props = { store: StoreView; order: OrderView; onBack: () => void }

/** Chọn hàng khách trả, hàng khách lấy thay, thấy ngay ai phải đưa ai bao nhiêu. */
export function ReturnPage({ store, order, onBack }: Props) {
  const tenant = useTenant()
  const rules = useRules(store.id)
  const navigate = useNavigate()
  const queries = useQueryClient()
  const desk = useGetOrderReturns(store.id, order.id)
  const menu = useGetStoreMenu(store.id)
  const shift = useGetMyShift(store.id)
  const payments = useListPayments(store.id, order.id)
  const warranties = useGetOrderWarranties(store.id, order.id, {
    query: { enabled: tracksSerials(order) },
  })
  // Khách được giá nhóm ở đơn cũ thì hàng đổi cũng vậy.
  const groups = useListActivePriceGroups({ query: { enabled: !!order.priceGroupId } })
  const group = groups.data?.find((g) => g.id === order.priceGroupId)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [tab, setTab] = useState<Tab>('tra')
  const [chosen, setChosen] = useState<Chosen>({})
  const [conditions, setConditions] = useState<Record<string, ReturnLineCondition>>({})
  const [serialIds, setSerialIds] = useState<string[]>([])
  const [taken, setCart] = useState<CartLine[]>([])
  const [weighing, setWeighing] = useState<{ item: Item; line?: CartLine } | null>(null)
  const [reason, setReason] = useState<ReasonChoice<ReturnRequestReason> | ''>('')
  const reasons = useReasonChoices('RETURN', RETURN_REASONS)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const leaving = useRef(false)

  const lines = desk.data?.lines ?? []
  const shown = menu.data && menuOn(menu.data, 'DIRECT')
  const goods = (shown?.categories ?? []).flatMap((c) => c.items.filter((i) => i.goods))
  const cart = shown ? repriced(taken, shown, 'DIRECT', group) : taken

  /** Nội dung đổi thì là phiếu khác, nên phải có mã khác. */
  function changed() {
    setId(crypto.randomUUID())
    setProblem(undefined)
  }
  function choose(line: ReturnableLine, quantity: number) {
    changed()
    setChosen((now) => ({
      ...now,
      [line.lineId]: Math.min(leftOf(line), Math.max(0, quantity)),
    }))
  }
  function take(item: Item, measured?: number) {
    if (item.measure && !measured) return setWeighing({ item })
    changed()
    const line = { item, options: [], quantity: 1, note: '', ...(measured && { measured }) }
    setCart((now) => addToCart(now, line))
  }
  useScanner((code) => {
    const found = findScanned(goods, code)
    const item = found?.item
    if (!item) return setProblem(`Không có hàng nào mang mã ${code}`)
    if (tab === 'doi') {
      return item.soldOut ? setProblem(`${item.name} đang báo hết`) : take(item, found?.measured)
    }
    const same = lines.filter((l) => l.itemId === item.id)
    const line = same.find((l) => (chosen[l.lineId] ?? 0) < leftOf(l))
    if (line) choose(line, (chosen[line.lineId] ?? 0) + 1)
    else
      setProblem(
        same.length > 0 ? `${item.name} đã hết phần trả được` : `Đơn này không có ${item.name}`,
      )
  }, !menu.isPending && !desk.isPending)

  const picked = lines.filter((l) => (chosen[l.lineId] ?? 0) > 0)
  const count = picked.reduce((sum, l) => sum + (chosen[l.lineId] ?? 0), 0)
  const dirty = picked.length > 0 || cart.length > 0
  useBlocker({
    shouldBlockFn: async () =>
      dirty &&
      !leaving.current &&
      !(await confirmFirst({
        title: 'Rời màn này?',
        detail: 'Phiếu trả hàng chưa gửi.',
        stay: 'Ở lại',
        go: 'Rời màn',
      })),
    enableBeforeUnload: dirty,
  })

  if (desk.isPending || menu.isPending || warranties.isLoading)
    return <LoadingPage shape="detail" />
  const failed = [desk, menu, warranties].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />

  const { amounts, total } = settle(lines, chosen, desk.data?.available ?? 0)
  const bought = cart.reduce((sum, l) => sum + lineAmount(l), 0)
  /** Bill ghi nợ thì trừ nợ trước; máy chủ mới biết khách còn nợ bao nhiêu. */
  const onCredit = !!payments.data?.some((p) => p.method === 'CREDIT')
  /** Sàn hoặc đơn vị giao giữ tiền của khách: không có gì để cấn sang hàng mới, máy chủ cũng từ chối. */
  const held = !!payments.data?.some((p) => heldByOthers(p.method))
  const closed = !!shift.data && !shift.data.shift
  const conditionOf = (l: ReturnableLine) =>
    l.goods ? (conditions[l.lineId] ?? 'RESELLABLE') : 'NOT_RETURNED'
  /** Các máy đang về, để hỏi đúng serial nào. */
  const machines = comingBack(
    warranties.data?.items ?? [],
    lines.map((l) => ({
      itemId: l.itemId,
      quantity: conditionOf(l) === 'NOT_RETURNED' ? 0 : (chosen[l.lineId] ?? 0),
    })),
    serialIds,
  )
  const search = { store: store.id }

  async function send() {
    if (sending.current) return
    if (picked.length === 0) return setProblem('Chọn hàng khách trả')
    if (!reason) return setProblem('Chọn lý do')
    if (reason === 'OTHER' && !note.trim()) return setProblem('Ghi rõ lý do')
    const unnamed = serialProblem(machines)
    if (unnamed) return setProblem(unnamed)
    sending.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await putReturn(store.id, order.id, id, {
        lines: picked.map((l) => ({
          lineId: l.lineId,
          quantity: chosen[l.lineId] ?? 0,
          condition: conditionOf(l),
        })),
        ...reasonToSend(reason, note),
        amount: total,
        exchange: cart.map((l) => ({
          itemId: l.item.id,
          quantity: l.quantity,
          ...(l.measured && { measured: l.measured }),
        })),
        serialIds: machines.flatMap((m) => m.picked),
      })
      leaving.current = true
      toast.add({ type: 'success', title: 'Đã gửi quản lý duyệt' })
      // Đơn đổi mang mã của phiếu; thu tiền và giao hàng làm tiếp ở đó.
      await navigate({
        to: '/shops/$tenantId/orders/$orderId',
        params: { tenantId: tenant.id, orderId: cart.length > 0 ? id : order.id },
        search,
      })
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      sending.current = false
      setBusy(false)
      void queries.invalidateQueries()
    }
  }

  return (
    <>
      <PageHeader
        title="Đổi, trả hàng"
        detail={
          <span className="flex gap-x-4 whitespace-nowrap">
            <span className="truncate">{order.label}</span>
            <Meta icon={Clock} label="Bán lúc">
              {formatDateTime(order.openedAt)}
            </Meta>
          </span>
        }
        hint="Kiểm hàng trước khi lập phiếu. Quản lý duyệt xong mới đưa tiền; tiền lấy từ ca của bạn."
        between={[{ label: order.label, onClick: onBack }]}
        back={{ label: order.label, onClick: onBack }}
      />
      {closed && (
        <Notice
          action={
            <Link
              to="/shops/$tenantId/shifts"
              params={{ tenantId: tenant.id }}
              search={search}
              className={NOTICE_LINK}
            >
              Mở ca
            </Link>
          }
        >
          Bạn chưa mở ca nên chưa lập phiếu được.
        </Notice>
      )}
      {desk.data?.needsManager && (
        <Notice>Đơn đã quá {rules.returnDays} ngày: chủ hoặc quản lý mới lập phiếu được.</Notice>
      )}
      {lines.every((l) => leftOf(l) === 0) ? (
        <EmptyState icon={PackageOpen} title={say('Đơn này không còn món nào để trả.')} />
      ) : (
        <div className="split lg:grid lg:grid-cols-[minmax(0,1fr)_25rem]">
          <div className="min-w-0 lg:border-r lg:[&>section]:border-r-0">
            <TabsBar
              label="Phần của phiếu"
              current={tab}
              tabs={[
                { key: 'tra', label: `Hàng trả${count ? ` (${count})` : ''}` },
                ...(held
                  ? []
                  : [
                      {
                        key: 'doi' as const,
                        label: `Khách lấy thay${cart.length ? ` (${cart.reduce((s, l) => s + l.quantity, 0)})` : ''}`,
                      },
                    ]),
              ]}
              onChange={setTab}
            />
            {tab === 'tra' ? (
              <ul aria-label="Hàng trong đơn" className="divide-y">
                {lines.map((l) => (
                  <Bought
                    key={l.lineId}
                    line={l}
                    quantity={chosen[l.lineId] ?? 0}
                    condition={conditionOf(l)}
                    onQuantity={(quantity) => choose(l, quantity)}
                    onCondition={(condition) => {
                      changed()
                      setConditions((now) => ({ ...now, [l.lineId]: condition }))
                    }}
                  />
                ))}
              </ul>
            ) : goods.length === 0 ? (
              <EmptyState
                icon={PackageOpen}
                title="Chưa có hàng hóa nào để đổi."
                detail={say('Món phải nấu thì gọi đơn mới.')}
              />
            ) : (
              shown && (
                <DishGrid
                  menu={shown}
                  inCart={countsOf(cart)}
                  onPick={(item) => take(item)}
                  goodsOnly
                  searchLabel="Tìm hàng, mã vạch"
                />
              )
            )}
          </div>
          <form
            aria-label="Phiếu đổi, trả"
            className="grid content-start gap-4 py-5 max-lg:border-t lg:sticky lg:top-(--bar) lg:self-start"
            onSubmit={(e) => {
              e.preventDefault()
              void send()
            }}
          >
            {!dirty ? (
              <p className="flex items-center justify-center gap-3 py-4 text-muted-foreground lg:grid lg:justify-items-center lg:py-14 lg:text-center">
                <ScanBarcode aria-hidden className="size-8 text-primary/60 lg:size-12" />
                Quét hàng khách trả, hoặc bấm +.
              </p>
            ) : (
              <>
                {picked.length > 0 && (
                  <Part title="Khách trả" amount={-total}>
                    {picked.map((l) => (
                      <li key={l.lineId} className="flex items-start justify-between gap-3 py-1.5">
                        <span className="min-w-0 break-words">
                          {chosen[l.lineId]}× {l.name}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatVnd(amounts.get(l.lineId) ?? 0)}
                        </span>
                      </li>
                    ))}
                  </Part>
                )}
                {machines.map((m) => (
                  <SerialPicker
                    key={m.itemId}
                    machine={m}
                    onToggle={(serialId) => {
                      changed()
                      setSerialIds((now) =>
                        now.includes(serialId)
                          ? now.filter((s) => s !== serialId)
                          : [...now, serialId],
                      )
                    }}
                  />
                ))}
                {cart.length > 0 && (
                  <Part title="Khách lấy thay" amount={bought}>
                    {cart.map((l) => (
                      <li key={l.key} className="grid gap-1 py-1.5">
                        <span className="flex items-start justify-between gap-3">
                          <ItemName name={l.item.name} />
                          <span className="shrink-0 tabular-nums">{formatVnd(lineAmount(l))}</span>
                        </span>
                        <span className="flex justify-end">
                          <LineQuantity
                            line={l}
                            onQuantity={(next) => {
                              changed()
                              setCart((now) => changeQuantity(now, l.key, next - l.quantity))
                            }}
                            onWeigh={() => {
                              const item = goods.find((i) => i.id === l.item.id)
                              if (item) setWeighing({ item, line: l })
                            }}
                          />
                        </span>
                      </li>
                    ))}
                  </Part>
                )}
                <p
                  role="status"
                  className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-tint px-4 py-3 text-tint-ink"
                >
                  <span>
                    {bought > total
                      ? 'Khách bù'
                      : held
                        ? 'Trừ tiền sàn nợ'
                        : onCredit
                          ? 'Trừ nợ, dư mới trả'
                          : 'Trả khách'}
                  </span>
                  <span key={bought - total} className="tick display text-2xl tabular-nums">
                    {formatVnd(Math.abs(bought - total))}
                  </span>
                </p>
                <LabeledField label="Lý do" required>
                  {(c) => (
                    <PickOne
                      {...c}
                      options={reasons}
                      value={reason}
                      placeholder="Vì sao khách trả"
                      onChange={(value) => {
                        changed()
                        setReason(value)
                      }}
                    />
                  )}
                </LabeledField>
                <LabeledField label="Ghi chú" required={reason === 'OTHER'}>
                  {(c) => (
                    <Input
                      placeholder="Ví dụ: rách bao bì"
                      {...c}
                      value={note}
                      maxLength={NOTE_LIMIT}
                      onChange={(e) => {
                        changed()
                        setNote(e.target.value)
                      }}
                    />
                  )}
                </LabeledField>
              </>
            )}
            {problem && <Problem>{problem}</Problem>}
            {dirty && (
              <Button type="submit" size="lg" disabled={busy || closed} focusableWhenDisabled>
                {busy && <Spinner />}
                Gửi duyệt
              </Button>
            )}
          </form>
        </div>
      )}
      {weighing && shown && (
        <PickDialog
          menu={shown}
          {...weighing}
          plain
          onAdd={(line) => {
            const { line: old, item } = weighing
            if (!old) return take(item, line.measured)
            changed()
            setCart((now) => replaceLine(now, old.key, line))
          }}
          onClose={() => setWeighing(null)}
        />
      )}
    </>
  )
}

/** Một dòng khách đã mua. Chỉ hỏi tình trạng khi khách trả dòng đó. */
function Bought(props: {
  line: ReturnableLine
  quantity: number
  condition: ReturnLineCondition
  onQuantity: (quantity: number) => void
  onCondition: (condition: ReturnLineCondition) => void
}) {
  const { line: l, quantity, condition } = props
  const left = leftOf(l)
  return (
    <li className={`grid gap-2.5 py-3 ${left === 0 ? 'text-muted-foreground' : ''}`}>
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 break-words">
          <span className="font-normal text-sm">{l.name}</span>
          {l.options.length > 0 && (
            <span className="block text-muted-foreground text-xs">{l.options.join(', ')}</span>
          )}
          <span className="block text-muted-foreground text-xs tabular-nums">
            Mua {l.quantity}, trả tiền {formatVnd(l.paid)}
            {l.returned > 0 && `, đã trả ${l.returned}`}
          </span>
        </span>
        {left > 0 ? (
          <Stepper
            name={l.name}
            label={`Số trả ${l.name}`}
            value={quantity}
            min={0}
            max={left}
            onChange={props.onQuantity}
          />
        ) : (
          <span className="shrink-0 text-xs">Đã trả hết</span>
        )}
      </div>
      {quantity > 0 &&
        (l.goods ? (
          <fieldset aria-label={`Tình trạng ${l.name}`} className="flex min-w-0 flex-wrap gap-1.5">
            {CONDITIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                className="chip"
                aria-pressed={condition === c.value}
                onClick={() => props.onCondition(c.value)}
              >
                <c.icon aria-hidden className="size-4" />
                {c.label}
              </button>
            ))}
          </fieldset>
        ) : (
          <p className="text-muted-foreground text-xs">
            {say('Món đã nấu, không nhận lại vào kho.')}
          </p>
        ))}
    </li>
  )
}

function Part(props: { title: string; amount: number; children: React.ReactNode }) {
  return (
    <section aria-label={props.title}>
      <h2 className="display flex items-baseline justify-between gap-3 border-b pb-1.5 text-sm">
        {props.title}
        <span className="tabular-nums">
          {props.amount < 0 && '−'}
          {formatVnd(Math.abs(props.amount))}
        </span>
      </h2>
      <ul className="max-h-[30dvh] divide-y overflow-y-auto">{props.children}</ul>
    </section>
  )
}

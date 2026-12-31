import { Link, useNavigate } from '@tanstack/react-router'
import { Ban, CalendarPlus, FileText, Printer, Truck, User } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  putQuoteClosed,
  putQuoteValidity,
  type QuoteView,
  type StoreView,
  useGetQuote,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DayField } from '@/components/day-field'
import { ItemName } from '@/components/item-name'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Button, buttonVariants } from '@/components/ui/button'
import { usePrinting } from '@/features/printing/printing'
import { QuoteSlip } from '@/features/printing/slips'
import { isManager } from '@/features/selling/labels'
import {
  businessDay,
  formatDateTime,
  formatDay,
  formatDigits,
  formatVnd,
  shiftDay,
} from '@/lib/format'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { DeliveredBar, QuoteStatePill } from './quote-state'

type Props = { store: StoreView; quoteId: string }

/** Một báo giá: từng hàng đã giao tới đâu, và các chuyến đã đi. */
export function QuotePage({ store, quoteId }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const { print } = usePrinting()
  const quote = useGetQuote(store.id, quoteId, { query: { refetchInterval: 30_000 } })
  const [asking, setAsking] = useState<'extend' | 'close' | null>(null)
  if (quote.isPending) return <LoadingPage shape="detail" />
  if (!quote.data) return <LoadError error={quote.error} retry={() => void quote.refetch()} />
  const q = quote.data
  const params = { tenantId: tenant.id }
  const search = { store: store.id }
  const live = q.state === 'WAITING' || q.state === 'PARTLY' || q.state === 'EXPIRED'
  const extendable = isManager(tenant.role) && (q.state === 'WAITING' || q.state === 'EXPIRED')
  // Hồ sơ khách đã xóa thì không bán tiếp theo khách đó được.
  const lost = !!q.customerId && !q.customerName
  const extend = { label: 'Gia hạn giữ giá', icon: CalendarPlus }
  const printQuote = () =>
    void print({
      store,
      kind: 'QUOTE',
      documentId: q.id,
      body: () => <QuoteSlip quote={q} />,
    })
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={q.title}
          detail={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Meta icon={FileText} label="Báo giá">
                Số {q.number}
              </Meta>
              <span className="max-md:hidden">
                <Meta icon={User} label="Người lập">
                  {q.createdBy}
                </Meta>
              </span>
              <QuoteStatePill state={q.state} />
            </span>
          }
          back={{
            label: 'Báo giá',
            onClick: () => void navigate({ to: '/shops/$tenantId/quotes', params, search }),
          }}
          action={
            <>
              {live && q.state !== 'EXPIRED' && !lost && can(tenant, 'COUNTER') && (
                <Link
                  to="/shops/$tenantId/counter"
                  params={params}
                  search={{ ...search, quote: q.id }}
                  className={buttonVariants()}
                >
                  <Truck aria-hidden />
                  Giao hàng
                </Link>
              )}
              {q.state === 'EXPIRED' && extendable && (
                <Button onClick={() => setAsking('extend')}>
                  <CalendarPlus aria-hidden />
                  Gia hạn
                </Button>
              )}
              <MoreMenu
                items={[
                  { label: 'In báo giá', icon: Printer, onClick: printQuote },
                  ...(q.state === 'WAITING' && extendable
                    ? [{ ...extend, onClick: () => setAsking('extend') }]
                    : []),
                  ...(live
                    ? [
                        {
                          label: 'Kết thúc báo giá',
                          icon: Ban,
                          onClick: () => setAsking('close'),
                        },
                      ]
                    : []),
                ]}
              />
            </>
          }
        />
      </div>
      <div className="split lg:grid lg:grid-cols-[minmax(0,1fr)_23rem] print:hidden">
        <div className="py-4 max-lg:border-b lg:border-r lg:pr-(--pad)">
          <Lines quote={q} />
        </div>
        <div className="grid content-start gap-5 py-5">
          <dl className="grid gap-2">
            <Fact label="Giá trị" strong>
              {formatVnd(q.total)}
            </Fact>
            <Fact label="Đã giao">{formatVnd(q.delivered)}</Fact>
            <Fact label="Giữ giá đến">{formatDay(q.validUntil)}</Fact>
            {/* Điện thoại cắt tên ở đầu trang. */}
            <Fact label="Công trình" phone>
              {q.title}
            </Fact>
            {q.customerId && <Fact label="Khách">{q.customerName ?? 'Đã xóa hồ sơ'}</Fact>}
          </dl>
          {q.note && <p className="break-words rounded-lg bg-secondary px-3 py-2">{q.note}</p>}
          <Trips quote={q} store={store} />
        </div>
      </div>
      {asking === 'extend' && (
        <ExtendDialog store={store} quote={q} onClose={() => setAsking(null)} />
      )}
      {asking === 'close' && (
        <ActionDialog
          title={`Kết thúc báo giá ${q.title}`}
          description="Phần chưa giao sẽ không bán theo giá này nữa. Không mở lại được."
          submitLabel="Kết thúc"
          onClose={() => setAsking(null)}
          onSubmit={async () => {
            await putQuoteClosed(store.id, q.id)
            return undefined
          }}
        />
      )}
    </>
  )
}

function Fact(props: { label: string; strong?: boolean; phone?: boolean; children: ReactNode }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${props.phone ? 'md:hidden' : ''}`}>
      <dt className="shrink-0 text-muted-foreground">{props.label}</dt>
      <dd
        className={`min-w-0 break-words text-right tabular-nums ${props.strong ? 'display text-2xl' : 'font-normal'}`}
      >
        {props.children}
      </dd>
    </div>
  )
}

function Lines({ quote }: { quote: QuoteView }) {
  return (
    <section aria-labelledby="quote-lines">
      <h2 id="quote-lines" className="display pb-1 text-sm">
        Hàng đã báo
      </h2>
      <ul className="divide-y">
        {quote.lines.map((l) => (
          <li key={l.itemId} className="grid gap-1.5 py-3">
            <span className="flex items-start justify-between gap-4 font-normal">
              <ItemName name={l.name} />
              <span className="shrink-0 tabular-nums">{formatVnd(l.price * l.quantity)}</span>
            </span>
            <span className="flex items-baseline justify-between gap-4 text-muted-foreground text-sm tabular-nums">
              <span>
                {formatVnd(l.price)}
                {l.price < l.listPrice && (
                  <s className="pl-2 text-xs">
                    <span className="sr-only">Giá bán </span>
                    {formatVnd(l.listPrice)}
                  </s>
                )}
              </span>
              <span className="shrink-0">
                Đã giao{' '}
                <span className="font-medium text-foreground">
                  {formatDigits(l.delivered)}/{formatDigits(l.quantity)}
                </span>
              </span>
            </span>
            <DeliveredBar delivered={l.delivered} total={l.quantity} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Mỗi chuyến là một đơn: tiền, nợ, trả hàng đều ở đơn đó. */
function Trips({ quote, store }: { quote: QuoteView; store: StoreView }) {
  const tenant = useTenant()
  return (
    <section aria-labelledby="quote-trips" className="border-t pt-4">
      <h2 id="quote-trips" className="display pb-1 text-sm">
        Các chuyến đã giao
      </h2>
      {quote.orders.length === 0 ? (
        <p className="py-2 text-muted-foreground">Chưa giao chuyến nào.</p>
      ) : (
        <ul className="divide-y">
          {quote.orders.map((o) => (
            <li key={o.id} className="group relative flex items-center justify-between gap-4 py-3">
              <Link
                to="/shops/$tenantId/orders/$orderId"
                params={{ tenantId: tenant.id, orderId: o.id }}
                search={{ store: store.id }}
                className="font-medium outline-none after:absolute after:inset-0 group-hover:text-primary focus-visible:after:ring-3 focus-visible:after:ring-ring"
              >
                <span className="sr-only">Chuyến ngày </span>
                <span className="tabular-nums">{formatDateTime(o.openedAt)}</span>
              </Link>
              <span className="grid justify-items-end">
                <span
                  className={`tabular-nums ${o.status === 'CANCELLED' ? 'line-through' : 'font-normal'}`}
                >
                  {formatVnd(o.total)}
                </span>
                {o.status === 'CANCELLED' ? (
                  <span className="text-muted-foreground text-xs">Đã hủy</span>
                ) : (
                  o.due > 0 && (
                    <span className="text-muted-foreground text-xs">
                      Chưa thu {formatVnd(o.due)}
                    </span>
                  )
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ExtendDialog(props: { store: StoreView; quote: QuoteView; onClose: () => void }) {
  const { store, quote } = props
  const today = businessDay()
  const [until, setUntil] = useState(
    () => [quote.validUntil, shiftDay(today, 7)].toSorted().at(-1) ?? today,
  )
  return (
    <ActionDialog
      title="Gia hạn giữ giá"
      submitLabel={`Giữ giá đến ${formatDay(until)}`}
      onClose={props.onClose}
      onSubmit={async () => {
        await putQuoteValidity(store.id, quote.id, { validUntil: until })
        return undefined
      }}
    >
      <LabeledField label="Giữ giá đến" hint="Xa nhất 90 ngày từ hôm nay">
        {(c) => (
          <DayField
            id={c.id}
            aria-describedby={c['aria-describedby']}
            label="Giữ giá đến"
            value={until}
            first={today}
            onChange={setUntil}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

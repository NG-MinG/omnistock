import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarRange, ChevronRight, type LucideIcon, Ticket, Users } from 'lucide-react'
import type { SalesReport, StoreView } from '@/api/generated/api'
import { BarChart } from '@/components/bar-chart'
import { Change, Figure, Figures } from '@/components/figures'
import { HourChart } from '@/components/hour-chart'
import { Button } from '@/components/ui/button'
import { businessDay, formatDigits, formatVnd, weekday } from '@/lib/format'
import { ORDER_KIND } from '@/lib/order-kind'
import { useWide } from '@/lib/use-wide'
import { say, sayFor } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { Breakdown } from './breakdown'
import { ChannelMix } from './channel-mix'
import { changeOf, type Period, periodText, spans } from './period'
import { ShareBar } from './share-bar'
import { TopItems } from './top-items'

type Props = {
  store: StoreView
  period: Period
  report: SalesReport
  onPeriod: (period: Period) => void
  onPart: (part: 'items') => void
}

export function Overview({ store, period, report, onPeriod, onPart }: Props) {
  const tenant = useTenant()
  const { totals, previous } = report
  const change = changeOf(previous.sales, totals.sales)
  const mixed = totals.services > 0 && totals.goods > 0
  const parts: [string, number][] = [
    ['Dịch vụ', mixed ? totals.services : 0],
    [sayFor('Món', 'Hàng'), mixed ? totals.goods : 0],
    ['Phí dịch vụ', totals.serviceFees],
    ['Phụ thu, phí giao', totals.surcharges],
    ['Tiền giờ', totals.timeCharges],
  ]
  return (
    <>
      <Figures>
        <Figure
          label="Bán được"
          change={
            change !== null && (
              <Change percent={change}>
                so với {periodText(previous, businessDay())}
                {previous.partial && ', cùng giờ'}
              </Change>
            )
          }
          note={
            totals.orders > 0
              ? `${formatDigits(totals.orders)} đơn, mỗi đơn ${formatVnd(Math.round(totals.sales / totals.orders))}`
              : '0 đơn'
          }
          {...(parts.some(([, amount]) => amount > 0) && { hint: <Breakdown rows={parts} /> })}
          main
        >
          {formatVnd(totals.sales)}
        </Figure>
        <Figure label="Giảm giá">{formatVnd(totals.discounted)}</Figure>
        <Figure label="Hoàn tiền">{formatVnd(totals.refunded)}</Figure>
        <Figure
          label={say('Hủy món')}
          {...(totals.wastedAmount > 0 && {
            note: `${sayFor('đã nấu', 'đã giao')} ${formatVnd(totals.wastedAmount)}`,
          })}
        >
          {formatVnd(totals.cancelledAmount)}
        </Figure>
      </Figures>
      <ChannelMix channels={report.channels} />
      {period.from !== period.to && (
        <Days store={store} period={period} report={report} onPeriod={onPeriod} />
      )}
      <div className="split hug lg:grid lg:grid-cols-2">
        <div>
          <HourChart hours={report.hours} inset />
          <ul className="grid gap-3 border-t py-4">
            {report.kinds.map((k) => (
              <Share key={k.kind} {...ORDER_KIND[k.kind]} {...k} total={totals.sales} />
            ))}
          </ul>
          {report.guests.counted > 0 && <Guests {...report.guests} />}
          {report.buffets.length > 0 && <Buffets rows={report.buffets} />}
        </div>
        <section aria-label={say('Món bán chạy')} className="pt-4 pb-3 max-lg:border-t lg:border-l">
          <div className="flex min-h-8 items-center justify-between gap-3">
            <h2 className="display text-sm">{say('Món bán chạy')}</h2>
            <Button variant="ghost" className="-my-1 -mr-2.5" onClick={() => onPart('items')}>
              {say('Mọi món')}
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <TopItems store={store} items={report.items} />
        </section>
      </div>
      {tenant.role === 'OWNER' && (
        <Link
          to="/shops/$tenantId/reports/year"
          params={{ tenantId: tenant.id }}
          className="bleed pad flex min-h-14 items-center gap-3 border-t font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <CalendarRange aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">{say('Doanh thu cả năm, mọi cửa hàng')}</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      )}
    </>
  )
}

/** Chỉ tính bàn đã ghi số khách, nên luôn nói rõ ghi được bao nhiêu bàn. */
function Guests({ tables, counted, guests, sales }: SalesReport['guests']) {
  return (
    <section aria-label="Số khách" className="flex items-center gap-3 border-t py-4">
      <Users aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium tabular-nums">{formatDigits(guests)} khách</span>
        <span className="block text-muted-foreground text-xs tabular-nums">
          {counted < tables
            ? `ghi được ${formatDigits(counted)} trong ${formatDigits(tables)} bàn`
            : `${formatDigits(tables)} bàn`}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-medium tabular-nums">
          {formatVnd(Math.round(sales / guests))}
        </span>
        <span className="block text-muted-foreground text-xs">mỗi khách</span>
      </span>
    </section>
  )
}

/** Vé bán được theo loại. Số món khách gọi theo vé cho biết vé nào ăn nhiều. */
function Buffets({ rows }: { rows: SalesReport['buffets'] }) {
  return (
    <section aria-label="Vé buffet" className="border-t py-4">
      <ul className="grid grid-cols-1 gap-3">
        {rows.map((b) => (
          <li key={b.planId} className="flex items-center gap-3">
            <Ticket aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" title={b.name}>
                {b.name}
              </span>
              <span className="block text-muted-foreground text-xs tabular-nums">
                {formatDigits(b.tickets)} vé, {formatDigits(b.dishes)}
                {say(' phần món theo vé')}
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{formatVnd(b.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Share(props: {
  label: string
  icon: LucideIcon
  orders: number
  sales: number
  total: number
}) {
  const { label, icon: Icon, orders, sales, total } = props
  return (
    <li className="grid gap-1.5">
      <span className="flex items-center gap-2">
        <Icon aria-hidden className="size-4.5 text-muted-foreground" />
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground text-xs tabular-nums">
          {formatDigits(orders)} đơn
        </span>
        <span className="ml-auto font-medium tabular-nums">{formatVnd(sales)}</span>
      </span>
      <ShareBar value={sales} most={total} total={total} />
    </li>
  )
}

/** Bấm một ngày thì sang Trong ngày; bấm một tuần thì thu khoảng xem lại đúng tuần đó. */
function Days({ store, period, report, onPeriod }: Omit<Props, 'onPart'>) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const wide = useWide()
  const today = businessDay()
  const { weekly, bars } = spans(period, report.days, wide ? 31 : 10)
  // Điện thoại chỉ đủ chỗ cho vài nhãn.
  const every = Math.ceil(bars.length / (wide ? 16 : 7))
  return (
    <BarChart
      title={weekly ? 'Bán theo tuần' : 'Bán theo ngày'}
      bars={bars.map((b, i) => ({
        key: b.from,
        label: i % every === 0 ? periodText({ from: b.from, to: b.from }, today) : '',
        value: b.sales,
        text: `${weekly ? 'Tuần' : `${weekday(b.from)},`} ${periodText(b, today)}: ${formatVnd(b.sales)}, ${b.orders} đơn`,
      }))}
      onPick={(key) => {
        const bar = bars.find((b) => b.from === key)
        if (!bar) return
        if (weekly) return onPeriod({ from: bar.from, to: bar.to })
        void navigate({
          to: '/shops/$tenantId/today',
          params: { tenantId: tenant.id },
          search: { store: store.id, date: key },
        })
      }}
    />
  )
}

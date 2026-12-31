import { ChartNoAxesColumn } from 'lucide-react'
import { type SalesReport, type StoreView, useGetSalesReport } from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { TabsBar } from '@/components/tabs-bar'
import { dayCloses, formatHour } from '@/lib/format'
import { say } from '@/lib/wording'
import { can, type Right } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { ItemsReport } from './items-report'
import { MarginReport } from './margin-report'
import { Overview } from './overview'
import type { Period } from './period'
import { PeriodPicker } from './period-picker'
import { WorkersToPay } from './service-work'
import { ShiftsReport } from './shifts-report'
import { StaffReport } from './staff-report'

export const PARTS = ['overview', 'items', 'margin', 'staff', 'shifts'] as const
export type Part = (typeof PARTS)[number]

type Props = {
  store: StoreView
  period: Period
  part: Part
  onPeriod: (period: Period) => void
  onPart: (part: Part) => void
}

const TABS: { key: Part; label: string; needs: Right[] }[] = [
  { key: 'overview', label: 'Tổng quan', needs: ['REPORTS'] },
  { key: 'items', label: 'Món', needs: ['REPORTS'] },
  { key: 'margin', label: 'Lãi gộp', needs: ['REPORTS'] },
  { key: 'staff', label: 'Nhân viên', needs: ['REPORTS', 'WORKER_PAY'] },
  { key: 'shifts', label: 'Ca', needs: ['DAY'] },
]

export function ReportPage({ store, period, part: asked, onPeriod, onPart }: Props) {
  const tenant = useTenant()
  const reads = can(tenant, 'REPORTS')
  const tabs = TABS.filter((t) => can(tenant, ...t.needs))
  const part = tabs.find((t) => t.key === asked)?.key ?? tabs[0]?.key ?? asked
  const report = useGetSalesReport(store.id, period, {
    query: { enabled: reads, placeholderData: (before) => before },
  })
  return (
    <>
      <PageHeader
        title="Báo cáo"
        hint={say(
          `Chỉ tính đơn đã xong, theo ngày kinh doanh chốt lúc ${formatHour(dayCloses())}. Bán được là tiền món sau giảm giá; hoàn tiền ghi riêng. Kỳ trước là khoảng liền trước, cùng số ngày.`,
        )}
        action={<PeriodPicker period={period} onPeriod={onPeriod} />}
      />
      <TabsBar
        label="Phần của báo cáo"
        current={part}
        tabs={tabs.map(({ key, label }) => ({ key, label: say(label) }))}
        onChange={onPart}
      />
      {part === 'margin' ? (
        <MarginReport store={store} period={period} />
      ) : part === 'shifts' ? (
        <ShiftsReport store={store} period={period} />
      ) : !reads ? (
        <WorkersToPay store={store} period={period} />
      ) : report.isPending ? (
        <LoadingPage shape="rows" />
      ) : !report.data ? (
        <LoadError error={report.error} retry={() => void report.refetch()} />
      ) : (
        // Đổi kỳ thì giữ số cũ mờ đi tới khi có số mới, không nháy trắng.
        <div
          aria-busy={report.isPlaceholderData}
          className={`flex flex-1 flex-col transition-opacity ${report.isPlaceholderData ? 'opacity-50' : ''}`}
        >
          <Sold {...{ store, period, part, onPeriod, onPart }} report={report.data} />
        </div>
      )}
    </>
  )
}

function Sold(props: Props & { report: SalesReport }) {
  const { part, report, store, period } = props
  if (part === 'items') return <ItemsReport store={store} period={period} report={report} />
  if (report.totals.orders === 0 && report.totals.cancelledItems === 0) {
    return (
      <EmptyState
        icon={ChartNoAxesColumn}
        title="Không có đơn nào xong trong khoảng này."
        detail="Chọn khoảng ngày khác ở góc trên."
      />
    )
  }
  if (part === 'staff') return <StaffReport store={store} period={period} report={report} />
  return <Overview {...props} />
}

import type { StoreView } from '@/api/generated/api'
import { PageHeader } from '@/components/page-header'
import { TabsBar } from '@/components/tabs-bar'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { type LogFilter, PrintLog } from './print-log'
import { PrintTemplates } from './print-templates'

export type PrintPart = 'log' | 'templates'
type Props = {
  store: StoreView
  view: PrintPart | undefined
  onView: (view: PrintPart) => void
  filter: LogFilter
  onFilter: (filter: LogFilter) => void
}

/** Sổ phiếu đã in và mẫu in. Hai quyền khác nhau nên có người chỉ thấy một phần. */
export function PrintsPage({ store, view: asked, onView, filter, onFilter }: Props) {
  const tenant = useTenant()
  const tabs = [
    ...(can(tenant, 'DAY') ? [{ key: 'log' as const, label: 'Đã in' }] : []),
    ...(can(tenant, 'PRINT_SETUP') ? [{ key: 'templates' as const, label: 'Mẫu in' }] : []),
  ]
  const view = tabs.find((t) => t.key === asked)?.key ?? tabs[0]?.key ?? 'log'
  return (
    <>
      <PageHeader
        title="Phiếu in"
        hint="Sổ ghi lúc gửi lệnh in. Hủy ở hộp in thì vẫn tính một lần."
      />
      <TabsBar label="Phần của Phiếu in" tabs={tabs} current={view} onChange={onView} />
      {view === 'log' ? (
        <PrintLog store={store} filter={filter} onFilter={onFilter} />
      ) : (
        <PrintTemplates store={store} />
      )}
    </>
  )
}

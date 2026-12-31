import {
  useListRequestedBookings,
  useListRiskAlerts,
  useListStores,
  useListWebOrders,
} from '@/api/generated/api'
import { usePendingApprovals } from '@/lib/pending-approvals'
import type { Page } from './pages'

type Props = { page: Page['to']; storeId: string | undefined }

/** Số việc đang chờ, để quản lý thấy từ bất kỳ màn hình nào. Chưa tải được thì không hiện. */
export function PendingCount({ page, storeId }: Props) {
  const stores = useListStores()
  const id = storeId ?? stores.data?.[0]?.id
  if (!id) return null
  if (page === '/shops/$tenantId/approvals') return <Approvals storeId={id} />
  if (page === '/shops/$tenantId/alerts') return <Alerts storeId={id} />
  if (page === '/shops/$tenantId/web-orders') return <WebOrders storeId={id} />
  if (page === '/shops/$tenantId/bookings') return <Bookings storeId={id} />
  return null
}

function Bookings({ storeId }: { storeId: string }) {
  const requests = useListRequestedBookings(storeId, { query: { refetchInterval: 30_000 } })
  return <Count value={requests.data?.length ?? 0} />
}

function Approvals({ storeId }: { storeId: string }) {
  return <Count value={usePendingApprovals(storeId)} />
}

function Alerts({ storeId }: { storeId: string }) {
  const alerts = useListRiskAlerts(storeId, { query: { refetchInterval: 60_000 } })
  return <Count value={alerts.data?.filter((a) => !a.conclusion).length ?? 0} />
}

/** Đơn chờ có hạn, nên hỏi dày hơn các việc khác. */
function WebOrders({ storeId }: { storeId: string }) {
  const orders = useListWebOrders(storeId, { query: { refetchInterval: 15_000 } })
  return <Count value={orders.data?.filter((o) => o.state === 'WAITING').length ?? 0} />
}

function Count({ value }: { value: number }) {
  if (value === 0) return null
  return (
    <span className="absolute top-1 left-1/2 ml-1.5 min-w-5 rounded-full bg-primary px-1.5 text-center font-medium text-primary-foreground text-xs tabular-nums outline-2 outline-card md:outline-background md:[.tabs_&]:static md:[.tabs_&]:ml-0 md:[.tabs_&]:outline-0">
      {value > 99 ? '99+' : value}
      <span className="sr-only"> việc chờ</span>
    </span>
  )
}

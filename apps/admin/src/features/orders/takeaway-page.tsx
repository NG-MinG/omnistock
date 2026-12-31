import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { putTakeaway, type StoreView } from '@/api/generated/api'
import { PageHeader } from '@/components/page-header'
import { OrderTaking } from '@/features/selling/order-taking'
import { AT_SHOP, SourceFields, sourceBody, sourceProblem } from '@/features/selling/source'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

/** Chọn hàng, lưu đơn, rồi thu tiền ngay ở trang của đơn. */
export function TakeawayPage({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const [source, setSource] = useState(AT_SHOP)
  const search = { store: store.id }
  return (
    <>
      <PageHeader
        title="Bán mang đi"
        back={{
          label: 'Đơn hàng',
          onClick: () =>
            void navigate({
              to: '/shops/$tenantId/orders',
              params: { tenantId: tenant.id },
              search,
            }),
        }}
      />
      <OrderTaking
        store={store}
        title="Đơn mang đi"
        verb={{ act: 'Lưu đơn', done: 'Đã lưu đơn', left: 'Hàng đã chọn chưa lưu thành đơn.' }}
        channel={source.channel}
        check={() => sourceProblem(source)}
        send={(id, { lines }) => putTakeaway(store.id, id, { lines, ...sourceBody(source) })}
        onSent={(id) =>
          void navigate({
            to: '/shops/$tenantId/orders/$orderId',
            params: { tenantId: tenant.id, orderId: id },
            search: { ...search, ...(can(tenant, 'SHIFT') && { pay: 1 as const }) },
            replace: true,
          })
        }
      >
        <SourceFields source={source} onChange={setSource} asksGuest />
      </OrderTaking>
    </>
  )
}

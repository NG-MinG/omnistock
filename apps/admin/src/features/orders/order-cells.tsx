import { Link } from '@tanstack/react-router'
import type { OrderListEntry, StoreView } from '@/api/generated/api'
import { ChannelMark } from '@/components/channel-mark'
import { ROW_LINK } from '@/components/data-table'
import { StatusPill } from '@/components/status-pill'
import { channelOf } from '@/lib/channels'
import { ORDER_KIND } from '@/lib/order-kind'
import { useTenant } from '@/session/tenant'
import { useListPlace } from './list-place'
import { STATUS } from './stages'

export const orderStatus = (o: OrderListEntry) => {
  const { label, tone, icon } = STATUS[o.status]
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  )
}

export function KindIcon({ order }: { order: OrderListEntry }) {
  if (order.channel !== 'DIRECT') {
    const { label, icon, mark, logo } = channelOf(order.channel)
    return (
      <span title={label}>
        <ChannelMark icon={icon} mark={mark} logo={logo} quiet={order.status !== 'OPEN'} />
      </span>
    )
  }
  const { label, icon: Icon } = ORDER_KIND[order.kind]
  return (
    <span
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-lg ${order.status === 'OPEN' ? 'bg-secondary text-secondary-foreground' : 'bg-secondary text-muted-foreground'}`}
    >
      <Icon aria-hidden className="size-5" />
    </span>
  )
}

export function OrderLink({ store, order }: { store: StoreView; order: OrderListEntry }) {
  const tenant = useTenant()
  const place = useListPlace()
  return (
    <Link
      to="/shops/$tenantId/orders/$orderId"
      params={{ tenantId: tenant.id, orderId: order.id }}
      search={{ store: store.id, ...place }}
      title={order.label}
      className={ROW_LINK}
    >
      {order.label}
    </Link>
  )
}

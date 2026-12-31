import { Link, useNavigate } from '@tanstack/react-router'
import { Clock, FileText, Hash, Plus, ShoppingCart, Undo2 } from 'lucide-react'
import { getOrder, putRound, type StoreView, useGetOrder } from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { OrderReturns } from '@/features/returns/order-returns'
import { ReturnPage } from '@/features/returns/return-page'
import { handlesCash, LIVE, tracksSerials } from '@/features/selling/labels'
import { OrderDetails } from '@/features/selling/order-details'
import { OrderTaking } from '@/features/selling/order-taking'
import { isMarketplace } from '@/lib/channels'
import { formatDateTime } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { HandOver, handOver } from './hand-over'
import { useListPlace } from './list-place'
import { Serials } from './serials'

export type Doing = 'add-items' | 'return'

type Props = {
  store: StoreView
  orderId: string
  paying: boolean
  /** Đang gọi thêm món, hoặc đang lập phiếu trả hàng. */
  doing: Doing | undefined
  onDoing: (doing?: Doing) => void
}

export function OrderPage({ store, orderId, paying, doing, onDoing }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const place = useListPlace()
  const rules = useRules(store.id)
  const { run } = useAction()
  const order = useGetOrder(store.id, orderId, { query: LIVE })
  if (order.isPending) return <LoadingPage shape="detail" />
  if (order.isError && !order.data) {
    return <LoadError error={order.error} retry={() => void order.refetch()} />
  }
  const { data } = order
  if (doing === 'return' && data.status === 'COMPLETED' && can(tenant, 'RETURN')) {
    return <ReturnPage store={store} order={data} onBack={() => onDoing()} />
  }
  const gives = can(tenant, data.kind === 'COUNTER' ? 'COUNTER' : 'ORDER')
  const orders = can(tenant, 'ORDER')
  const live = data.kind !== 'DINE_IN' && data.status === 'OPEN' && !data.awaitingReturn
  const adding = live && orders && doing === 'add-items'
  const left = data.lines.filter((l) => l.status !== 'VOIDED')
  const cooking = left
    .filter((l) => l.status === 'SENT' || l.status === 'PREPARING')
    .reduce((sum, l) => sum + l.quantity, 0)
  /** Khách nhận hàng tại chỗ thì thu xong là xong; còn chờ bếp, chờ giao, chờ ghi serial thì không. */
  const giveAfterPaying = async () => {
    if (!gives || !rules.closeWhenPaid || data.kind === 'DELIVERY' || !live || tracksSerials(data))
      return
    await run('Đã thu tiền, chưa tự giao được', async () => {
      const now = await getOrder(store.id, data.id)
      const waits = now.lines.some((l) => l.status === 'SENT' || l.status === 'PREPARING')
      const undecided =
        now.lines.some((l) => l.pendingCancel) || now.discounts.some((d) => d.pending)
      if (now.due === 0 && !waits && !undecided) await handOver(store, now)
    })
  }
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={data.label}
          detail={
            <span className="flex flex-wrap gap-x-4 whitespace-nowrap">
              {data.kind === 'DINE_IN' && (
                <Meta icon={Hash} label="Số đơn">
                  {data.number}
                </Meta>
              )}
              <Meta icon={Clock} label="Mở lúc">
                {formatDateTime(data.openedAt)}
              </Meta>
              {data.channelOrderedAt && (
                <Meta icon={ShoppingCart} label="Khách đặt trên sàn lúc">
                  {formatDateTime(data.channelOrderedAt)}
                </Meta>
              )}
              {data.quoteId && can(tenant, 'QUOTE') && (
                <Meta icon={FileText} label="Giao theo">
                  <Link
                    to="/shops/$tenantId/quotes/$quoteId"
                    params={{ tenantId: tenant.id, quoteId: data.quoteId }}
                    search={{ store: store.id }}
                    className="underline underline-offset-4"
                  >
                    Báo giá
                  </Link>
                </Meta>
              )}
            </span>
          }
          back={
            adding
              ? { label: say('Xem món đã gọi'), onClick: () => onDoing() }
              : {
                  label: 'Đơn hàng',
                  onClick: () =>
                    void navigate({
                      to: '/shops/$tenantId/orders',
                      params: { tenantId: tenant.id },
                      search: { store: store.id, ...place },
                    }),
                }
          }
          action={
            data.status === 'COMPLETED' && handlesCash(tenant.role)
              ? can(tenant, 'RETURN') && (
                  <Button variant="secondary" onClick={() => onDoing('return')}>
                    <Undo2 aria-hidden />
                    Đổi, trả hàng
                  </Button>
                )
              : live &&
                !adding && (
                  <>
                    {data.due <= 0 && gives && (
                      <HandOver store={store} order={data} cooking={cooking} />
                    )}
                    {!orders ? null : data.due > 0 ? (
                      <Button variant="secondary" onClick={() => onDoing('add-items')}>
                        <Plus aria-hidden />
                        {say('Thêm món')}
                      </Button>
                    ) : (
                      <MoreMenu
                        items={[
                          {
                            label: say('Thêm món'),
                            icon: Plus,
                            onClick: () => onDoing('add-items'),
                          },
                        ]}
                      />
                    )}
                  </>
                )
          }
        />
      </div>
      {adding ? (
        <OrderTaking
          store={store}
          channel={data.channel}
          goodsOnly={data.kind === 'COUNTER'}
          send={(id, round) => putRound(store.id, data.id, id, round)}
          onSent={() => onDoing()}
        />
      ) : (
        <>
          {handlesCash(tenant.role) && (
            <OrderReturns store={store} orderId={data.id} held={isMarketplace(data.channel)} />
          )}
          {handlesCash(tenant.role) && tracksSerials(data) && (
            <Serials store={store} order={data} />
          )}
          <OrderDetails store={store} order={data} startPaying={paying} onPaid={giveAfterPaying} />
        </>
      )}
    </>
  )
}

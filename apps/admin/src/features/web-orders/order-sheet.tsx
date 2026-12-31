import { Bike, Clock, Copy, MapPin, NotebookPen, Phone, Printer, Store, Truck } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  putWebOrderDelivered,
  putWebOrderStarted,
  type StoreView,
  type WebOrderView,
} from '@/api/generated/api'
import { ChannelMark } from '@/components/channel-mark'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { toast } from '@/components/ui/toast'
import { deliverySlip } from '@/features/printing/order-slips'
import { usePrinting } from '@/features/printing/printing'
import { handlesCash } from '@/features/selling/labels'
import { channelOf } from '@/lib/channels'
import { formatDateTime, formatKm, formatTime, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { isChanged, orderMessage, wantedText } from './message'
import { deliveredText, RejectDialog } from './order-actions'
import { carrierOf, ENDED, guestOf, STAGES, stageOf } from './stage'

type Props = {
  store: StoreView
  order: WebOrderView
  onClose: () => void
  onDispatch: () => void
  onReturn: () => void
  /** Mở đơn bán: thu tiền, thêm, hủy mặt hàng. */
  onOrder: () => void
  accept: () => Promise<unknown>
}

/** Đủ những gì cần đọc trước khi nhận, làm hay giao một đơn. */
export function OrderSheet(props: Props) {
  const { store, order: o, onClose, onDispatch, onReturn, onOrder } = props
  const tenant = useTenant()
  const desk = can(tenant, 'WEB_ORDER')
  const delivers = handlesCash(tenant.role) && can(tenant, 'DELIVERED')
  const { run, busy } = useAction()
  const printing = usePrinting()
  const [rejecting, setRejecting] = useState(false)
  const stage = stageOf(o)
  const state = ENDED[o.state]?.label ?? STAGES.find((s) => s.key === stage)?.label
  const act = async (failure: string, work: () => Promise<unknown>, done: string) => {
    if (await run(failure, work, done)) onClose()
  }

  const second = (label: string, onClick: () => void) => (
    <Button
      variant="secondary"
      size="lg"
      className="max-sm:flex-1"
      disabled={busy}
      onClick={onClick}
    >
      {label}
    </Button>
  )
  const main = (label: string, onClick: () => void) => (
    <Button size="lg" className="max-sm:flex-1" disabled={busy} onClick={onClick}>
      {label}
    </Button>
  )
  const actions: Record<typeof stage, ReactNode> = {
    NEW: desk && (
      <>
        {second('Từ chối', () => setRejecting(true))}
        {main(o.dueAt ? 'Nhận, giữ hẹn' : 'Nhận đơn', () =>
          act('Chưa nhận được đơn', props.accept, `Đã nhận đơn của ${guestOf(o)}`),
        )}
      </>
    ),
    BOOKED: desk && (
      <>
        {second('Từ chối', () => setRejecting(true))}
        {main('Làm đơn', () =>
          act(
            'Chưa làm được đơn',
            () => putWebOrderStarted(store.id, o.id),
            `Đang làm đơn của ${guestOf(o)}`,
          ),
        )}
      </>
    ),
    READY: (
      <>
        {second('Mở đơn bán', onOrder)}
        {o.delivery && desk && main(o.state === 'RETURNED' ? 'Giao lại' : 'Giao đi', onDispatch)}
      </>
    ),
    OUT: (
      <>
        {desk && second('Đổi người giao', onDispatch)}
        {delivers && second('Không giao được', onReturn)}
        {delivers &&
          main('Đã giao', () =>
            act('Chưa ghi được', () => putWebOrderDelivered(store.id, o.id), deliveredText(o)),
          )}
      </>
    ),
    OWED: second('Mở đơn bán', onOrder),
    ENDED: null,
  }
  if (rejecting) return <RejectDialog store={store} order={o} onClose={onClose} />
  return (
    <Sheet open onOpenChange={(open) => !open && !busy && onClose()}>
      <SheetContent className="data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b px-5">
          <SheetTitle className="display truncate pr-8 text-lg">{guestOf(o)}</SheetTitle>
          <p className="text-muted-foreground">{state}</p>
        </SheetHeader>
        <div className="grid flex-1 content-start gap-4 overflow-y-auto overscroll-contain px-5">
          <OrderFacts order={o} />
          <OrderLines order={o} />
          {desk && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={async () => {
                  const text = orderMessage(o, store.name)
                  try {
                    await navigator.clipboard.writeText(text)
                    toast.add({ type: 'success', title: 'Đã chép tin nhắn, dán vào khung chat' })
                  } catch {
                    toast.add({ type: 'error', title: 'Chưa chép được', description: text })
                  }
                }}
              >
                <Copy aria-hidden />
                Chép tin nhắn
              </Button>
              {o.delivery && (stage === 'READY' || stage === 'OUT') && (
                <Button
                  variant="secondary"
                  disabled={printing.busy}
                  onClick={() =>
                    void printing.print({
                      store,
                      kind: 'DELIVERY',
                      documentId: o.id,
                      body: () => deliverySlip(tenant, store, o.id),
                    })
                  }
                >
                  <Printer aria-hidden />
                  In phiếu giao
                </Button>
              )}
            </div>
          )}
        </div>
        {actions[stage] && (
          <SheetFooter className="border-t px-5">
            <div className="flex flex-wrap justify-end gap-2">{actions[stage]}</div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}

/** Gọi ai, tới đâu, lúc nào. Ghi chú của khách không cắt. */
export function OrderFacts({ order: o }: { order: WebOrderView }) {
  const callable = /^\d+$/.test(o.phone)
  const from = channelOf(o.channel)
  return (
    <dl className="grid gap-3 text-sm">
      <div className="flex items-center gap-3">
        <dt>
          <ChannelMark {...from} small />
          <span className="sr-only">Nguồn</span>
        </dt>
        <dd>{o.typed ? `${from.label}, nhân viên nhập` : from.label}</dd>
      </div>
      <Fact icon={Phone} label="Điện thoại">
        {callable ? (
          <a href={`tel:${o.phone}`} className="font-medium text-primary tabular-nums">
            {o.phone}
          </a>
        ) : (
          o.phone
        )}
      </Fact>
      <Fact icon={o.delivery ? MapPin : Store} label="Cách nhận">
        {o.delivery ? (
          <>
            {o.address ?? 'Đã xóa địa chỉ'}
            {o.addressDetail && <span className="block">Khách ghi thêm: {o.addressDetail}</span>}
            {o.metres != null && (
              <span className="block text-muted-foreground text-sm tabular-nums">
                {formatKm(o.metres)}
              </span>
            )}
            {o.zone && <span className="block text-muted-foreground text-sm">{o.zone}</span>}
          </>
        ) : (
          'Khách đến lấy'
        )}
      </Fact>
      <Fact icon={Clock} label="Giờ">
        {o.dueAt ? `Hẹn ${formatDateTime(o.dueAt)}` : 'Càng sớm càng tốt'}
        <span className="block text-muted-foreground text-sm">
          Đặt lúc {formatDateTime(o.placedAt)}
          {o.state === 'WAITING' && `, hết hạn ${formatTime(o.expiresAt)}`}
        </span>
      </Fact>
      {carrierOf(o) && (
        <Fact icon={o.courier ? Truck : Bike} label="Người giao">
          {carrierOf(o)}
          {o.courier && (
            <span className="block text-muted-foreground text-sm">
              {o.courierCode ?? 'Chưa có mã vận đơn'}
            </span>
          )}
        </Fact>
      )}
      {(o.note || o.reason) && (
        <Fact icon={NotebookPen} label="Ghi chú">
          {o.note}
          {o.reason && <span className="block text-warn-ink">{o.reason}</span>}
        </Fact>
      )}
    </dl>
  )
}

function Fact(props: { icon: typeof Clock; label: string; children: ReactNode }) {
  const { icon: Icon } = props
  return (
    <div className="flex gap-3">
      <dt className="shrink-0 pt-0.5">
        <Icon aria-hidden className="size-5 text-muted-foreground" />
        <span className="sr-only">{props.label}</span>
      </dt>
      <dd className="min-w-0 break-words">{props.children}</dd>
    </div>
  )
}

export function OrderLines({ order: o }: { order: WebOrderView }) {
  // Cửa hàng đã bớt mặt hàng thì số phải thu khác số khách đặt; nói rõ để người giao thu đúng.
  const changed = isChanged(o)
  return (
    <div>
      <ul className="divide-y border-y">
        {o.lines.map((l) => (
          <li
            key={[l.name, ...l.options, l.note].join('|')}
            className="flex justify-between gap-3 py-2.5"
          >
            <span className="min-w-0">
              {wantedText(l)}
              {l.options.length > 0 && (
                <span className="block text-muted-foreground text-sm">{l.options.join(', ')}</span>
              )}
              {l.note && <span className="block text-sm">{l.note}</span>}
            </span>
            <span className="shrink-0 tabular-nums">{formatVnd(l.amount)}</span>
          </li>
        ))}
        {o.delivery && (
          <li className="flex justify-between gap-3 py-2.5">
            Phí giao
            <span className="tabular-nums">
              {o.deliveryFee > 0 ? formatVnd(o.deliveryFee) : 'Miễn phí'}
            </span>
          </li>
        )}
      </ul>
      <p className="flex items-baseline justify-between pt-3 font-medium">
        {changed ? 'Còn phải thu' : 'Tổng cộng'}
        <span className="display text-lg tabular-nums">
          {formatVnd(changed ? (o.due ?? 0) : o.total)}
        </span>
      </p>
    </div>
  )
}

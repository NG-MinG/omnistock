import { Link } from '@tanstack/react-router'
import { Ban, Clock, Contact, Undo2, User } from 'lucide-react'
import { useState } from 'react'
import {
  putVoucherStopped,
  type StoreView,
  useGetMenu,
  useListVoucherUses,
  type VoucherUseView,
  type VoucherView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { Meta } from '@/components/meta'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime, formatDigits, formatVnd } from '@/lib/format'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { menuNames, STATES } from './labels'
import { VoucherTicket } from './voucher-ticket'

type Props = {
  store: StoreView
  stores: ReadonlyMap<string, string>
  voucher: VoucherView
  onClose: () => void
}

/** Một voucher: điều khoản, và từng lần dùng là ai áp cho bill nào. */
export function VoucherSheet({ store, stores, voucher: v, onClose }: Props) {
  const uses = useListVoucherUses(v.id)
  const tenant = useTenant()
  const menu = useGetMenu({
    query: {
      enabled: can(tenant, 'MENU') && v.spec.itemIds.length + v.spec.categoryIds.length > 0,
    },
  })
  const [stopping, setStopping] = useState(false)
  const state = STATES[v.state]
  const live = v.state !== 'ENDED' && v.state !== 'STOPPED'
  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent>
          <SheetHeader className="border-b">
            <SheetTitle className="break-words pr-8">{v.spec.name}</SheetTitle>
            <div className="py-2">
              <VoucherTicket {...v.spec} stores={stores} menu={menu.data && menuNames(menu.data)} />
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <StatusPill tone={state.tone} icon={state.icon}>
                {state.label}
              </StatusPill>
              <span>
                {formatDigits(v.uses)}/{formatDigits(v.spec.maxUses)} lượt
              </span>
              {v.spec.oncePerCustomer && (
                <span className="text-muted-foreground">Mỗi khách một lần</span>
              )}
            </p>
            <progress aria-hidden className="bar" max={v.spec.maxUses} value={v.uses} />
          </SheetHeader>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
          <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
            {uses.isPending && <LoadingPage shape="rows" />}
            {uses.isError && !uses.data && (
              <LoadError error={uses.error} retry={() => void uses.refetch()} />
            )}
            {uses.data?.length === 0 && (
              <p className="py-4 text-muted-foreground">Chưa ai dùng voucher này.</p>
            )}
            <Paged rows={uses.data ?? []} label="các lần dùng" inset>
              {(rows) => (
                <ul aria-label="Các lần dùng" className="divide-y">
                  {rows.map((u) => (
                    <Use key={u.id} store={store} use={u} />
                  ))}
                </ul>
              )}
            </Paged>
          </div>
          {live && (
            <SheetFooter className="border-t">
              <Button variant="secondary" onClick={() => setStopping(true)}>
                <Ban aria-hidden />
                Dừng voucher
              </Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
      {stopping && (
        <ActionDialog
          title={`Dừng voucher ${v.spec.code}`}
          description="Khách không dùng được nữa và không mở lại được. Bill đã áp vẫn giữ khoản giảm."
          submitLabel="Dừng hẳn"
          onClose={() => setStopping(false)}
          onSubmit={async () => {
            await putVoucherStopped(v.id)
            return undefined
          }}
        />
      )}
    </>
  )
}

function Use({ store, use: u }: { store: StoreView; use: VoucherUseView }) {
  const tenant = useTenant()
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-2.5">
      <span className="break-words font-normal">
        {u.store === store.name ? (
          <Link
            to="/shops/$tenantId/orders/$orderId"
            params={{ tenantId: tenant.id, orderId: u.orderId }}
            search={{ store: store.id }}
            className="text-primary underline underline-offset-4"
          >
            {u.orderLabel}
          </Link>
        ) : (
          `${u.orderLabel}, ${u.store}`
        )}
      </span>
      <span className="text-right font-medium tabular-nums">
        {u.released ? (
          <StatusPill tone="gone" icon={Undo2}>
            Trả lượt
          </StatusPill>
        ) : (
          u.value != null && `−${formatVnd(u.value)}`
        )}
      </span>
      <span className="col-span-2 flex flex-wrap gap-x-3 text-muted-foreground text-xs">
        <Meta icon={Clock} label="lúc">
          {formatDateTime(u.usedAt)}
        </Meta>
        <Meta icon={User} label="người áp">
          {u.usedBy}
        </Meta>
        {u.customer && (
          <Meta icon={Contact} label="khách">
            {u.customer}
          </Meta>
        )}
      </span>
    </li>
  )
}

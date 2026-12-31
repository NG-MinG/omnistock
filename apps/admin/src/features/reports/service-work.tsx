import { Link } from '@tanstack/react-router'
import { ChevronRight, HandCoins, UserX } from 'lucide-react'
import { useState } from 'react'
import {
  type StoreView,
  useListServiceWork,
  useListWorkers,
  type WorkerRow,
} from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PersonIcon } from '@/components/person'
import { Section } from '@/components/section'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDay, formatDigits, formatVnd } from '@/lib/format'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import type { Period } from './period'
import { WorkerPaySheet } from './worker-pay-sheet'

const NOBODY = 'Chưa ghi người làm'

type Props = { store: StoreView; period: Period; rows: WorkerRow[] }

/** Ai làm bao nhiêu tiền dịch vụ, hoa hồng bao nhiêu. Bấm vào để xem từng dòng. */
export function ServiceWork({ store, period, rows }: Props) {
  const [shown, setShown] = useState<WorkerRow | null>(null)
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null)
  const pays = can(useTenant(), 'WORKER_PAY')
  if (rows.length === 0) return null
  return (
    <Section title="Người làm dịch vụ">
      <ul className="divide-y">
        {rows.map((r) => {
          const name = r.name ?? NOBODY
          return (
            <li key={r.workerId ?? ''}>
              <button
                type="button"
                disabled={!pays}
                className="flex w-full items-center gap-3 py-2.5 text-left outline-none transition-colors enabled:hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => setShown(r)}
              >
                {r.name ? <PersonIcon name={r.name} /> : <IconTile icon={UserX} quiet />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" title={name}>
                    {name}
                  </span>
                  <span className="block text-muted-foreground text-xs tabular-nums">
                    {formatDigits(r.services)} lần, thu {formatVnd(r.paid - r.refunded)}
                  </span>
                </span>
                {r.name && (
                  <span className="shrink-0 text-right">
                    <span className="block font-medium tabular-nums">
                      {formatVnd(r.commission)}
                    </span>
                    <span className="block text-muted-foreground text-xs">hoa hồng</span>
                  </span>
                )}
                {pays && (
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                )}
              </button>
            </li>
          )
        })}
      </ul>
      {shown && (
        <Details
          store={store}
          period={period}
          worker={shown}
          onPay={(worker) => {
            setShown(null)
            setPaying(worker)
          }}
          onClose={() => setShown(null)}
        />
      )}
      {paying && (
        <WorkerPaySheet
          store={store}
          worker={paying}
          period={period}
          onClose={() => setPaying(null)}
        />
      )}
    </Section>
  )
}

/** Được chốt hoa hồng nhưng không xem báo cáo: chỉ có tên người làm, không có doanh thu. */
export function WorkersToPay({ store, period }: Omit<Props, 'rows'>) {
  const workers = useListWorkers(store.id)
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null)
  if (workers.isPending) return <LoadingPage shape="rows" />
  if (!workers.data) {
    return <LoadError error={workers.error} retry={() => void workers.refetch()} />
  }
  if (workers.data.length === 0) {
    return <EmptyState icon={UserX} title="Chưa có người làm dịch vụ nào." />
  }
  return (
    <Section title="Người làm dịch vụ">
      <ul className="divide-y">
        {workers.data.map((w) => (
          <li key={w.id} className="flex items-center gap-3 py-2.5">
            <PersonIcon name={w.name} />
            <span className="min-w-0 flex-1 truncate font-medium" title={w.name}>
              {w.name}
            </span>
            <Button variant="secondary" onClick={() => setPaying(w)}>
              <HandCoins aria-hidden />
              Chốt hoa hồng<span className="sr-only"> {w.name}</span>
            </Button>
          </li>
        ))}
      </ul>
      {paying && (
        <WorkerPaySheet
          store={store}
          worker={paying}
          period={period}
          onClose={() => setPaying(null)}
        />
      )}
    </Section>
  )
}

function Details(props: {
  store: StoreView
  period: Period
  worker: WorkerRow
  onPay: (worker: { id: string; name: string }) => void
  onClose: () => void
}) {
  const { store, period, worker, onPay, onClose } = props
  const { workerId, name } = worker
  const tenant = useTenant()
  const work = useListServiceWork(store.id, {
    from: period.from,
    to: period.to,
    ...(worker.workerId && { workerId: worker.workerId }),
  })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3">
        <DialogHeader>
          <DialogTitle className="display pr-8 text-lg leading-snug">
            {worker.name ?? NOBODY}
          </DialogTitle>
        </DialogHeader>
        {work.isPending ? (
          <LoadingPage shape="rows" />
        ) : !work.data ? (
          <LoadError error={work.error} retry={() => void work.refetch()} />
        ) : (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím
          <section aria-label="Các dịch vụ" tabIndex={0} className="overflow-y-auto">
            <ul className="divide-y">
              {work.data.map((w, i) => (
                // Một dòng có thể hoàn tiền nhiều lần trong ngày.
                <li key={`${w.lineId}${i}`} className="flex gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-normal">
                      {w.quantity > 1 && `${w.quantity} × `}
                      {w.name}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 text-muted-foreground text-xs tabular-nums">
                      <span>{formatDay(w.date)}</span>
                      <Link
                        to="/shops/$tenantId/orders/$orderId"
                        params={{ tenantId: tenant.id, orderId: w.orderId }}
                        search={{ store: store.id }}
                        className="text-primary underline underline-offset-4"
                      >
                        {w.orderLabel}
                      </Link>
                      {w.refund && <StatusPill tone="gone">Hoàn tiền</StatusPill>}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block font-medium">
                      {formatVnd(w.percent == null ? w.paid : w.commission)}
                    </span>
                    {w.percent != null && (
                      <span className="block text-muted-foreground text-xs">
                        {w.percent}% của {formatVnd(w.paid)}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {workerId && name && (
          <DialogFooter>
            <Button onClick={() => onPay({ id: workerId, name })}>
              <HandCoins aria-hidden />
              Chốt hoa hồng
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}

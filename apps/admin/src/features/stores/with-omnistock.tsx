import { CalendarClock, Eye, History } from 'lucide-react'
import { useState } from 'react'
import {
  endSupportAccess,
  type MyPlan,
  openSupportAccess,
  type SupportGrantView,
  type SupportVisitSection,
  useGetPlan,
  useGetSupportAccess,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { IconTile } from '@/components/icon-tile'
import { Section } from '@/components/section'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDate, formatDateTime, formatDay, formatTime, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'
import { PlanPill } from '@/session/plan-bar'
import { useTenant } from '@/session/tenant'
import { TrainingRow } from './training'

/** Chuyện giữa quán với Omnistock và đại lý: gói cước (TEN-4), cho vào xem (PAR-2), tập huấn (TEN-5). */
export function WithOmnistock() {
  const plan = useGetPlan().data
  const support = useGetSupportAccess().data
  const hasPlan = plan && plan.state !== 'NONE'
  const tenant = useTenant()
  if (tenant.trainingEndsAt) return null
  return (
    <Section title="Gói và hỗ trợ" id="omnistock">
      <ul className="rows">
        {hasPlan && <PlanRow plan={plan} />}
        {support?.partnerName && (
          <SupportRow partnerName={support.partnerName} grants={support.grants} />
        )}
        <TrainingRow />
      </ul>
    </Section>
  )
}

const usage = (used: number, max: number | null | undefined, what: string) =>
  `${used}${max ? `/${max}` : ''} ${what}`

function PlanRow({ plan }: { plan: MyPlan }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="pad flex items-center gap-3 py-2.5">
      <IconTile icon={CalendarClock} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words font-medium">{plan.name}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm tabular-nums">
          {plan.endsOn && <PlanPill state={plan.state} endsOn={plan.endsOn} />}
          <span>{usage(plan.stores, plan.maxStores, say('cửa hàng'))}</span>
          <span>{usage(plan.staff, plan.maxStaff, 'nhân viên')}</span>
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Đã đóng
      </Button>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="display pr-8 text-lg">Các lần đóng tiền</DialogTitle>
            </DialogHeader>
            {plan.lastDay && (
              <p className="text-muted-foreground text-sm">
                {say('Quán')} mở việc mới được tới hết {formatDay(plan.lastDay)}. Sau đó vẫn xem,
                tải dữ liệu và thu nốt tiền được.
              </p>
            )}
            <ul className="rows">
              {plan.payments.map((p) => (
                <li key={p.at} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="line-clamp-2 break-words font-normal">{p.planName}</span>
                    <span className="text-muted-foreground text-sm tabular-nums">
                      {formatDate(p.at)}, dùng tới {formatDay(p.endsOn)}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{formatVnd(p.amount)}</span>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </li>
  )
}

function SupportRow(props: { partnerName: string; grants: SupportGrantView[] }) {
  const { partnerName, grants } = props
  const [asking, setAsking] = useState(false)
  const [looking, setLooking] = useState(false)
  const { run, busy } = useAction()
  const current = grants.find((g) => g.open)
  return (
    <li className="pad flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <IconTile icon={Eye} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 break-words font-medium">{partnerName}</p>
        <p className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
          {current ? (
            <StatusPill tone="busy">Đang xem được tới {formatTime(current.expiresAt)}</StatusPill>
          ) : (
            say('Đại lý chưa vào xem quán được')
          )}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1">
        {grants.length > 0 && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Các lần đại lý vào xem"
            onClick={() => setLooking(true)}
          >
            <History aria-hidden />
          </Button>
        )}
        {current ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => void run('Chưa tắt được', () => endSupportAccess(current.id))}
          >
            Tắt ngay
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setAsking(true)}>
            Cho xem
          </Button>
        )}
      </span>
      {asking && <AllowDialog partnerName={partnerName} onClose={() => setAsking(false)} />}
      {looking && <VisitsDialog grants={grants} onClose={() => setLooking(false)} />}
    </li>
  )
}

const LENGTHS = [
  { value: '1', label: '1 giờ' },
  { value: '4', label: '4 giờ' },
  { value: '24', label: '24 giờ' },
]

function AllowDialog({ partnerName, onClose }: { partnerName: string; onClose: () => void }) {
  const [id] = useState(() => crypto.randomUUID())
  const [hours, setHours] = useState('1')
  return (
    <ActionDialog
      title={`Cho ${partnerName} vào xem`}
      description={say(
        'Chỉ xem thực đơn, giá, cửa hàng và thiết lập. Không thấy đơn, tiền, kho, khách; không sửa được gì.',
      )}
      submitLabel="Cho xem"
      onClose={onClose}
      onSubmit={async () => {
        await openSupportAccess(id, { hours: Number(hours) })
        return undefined
      }}
    >
      <ChoiceGrid
        legend="Trong bao lâu"
        columns={3}
        options={LENGTHS}
        value={hours}
        onChange={setHours}
      />
    </ActionDialog>
  )
}

const SECTIONS: Record<SupportVisitSection, () => string> = {
  MENU: () => say('Thực đơn'),
  STORES: () => say('Cửa hàng'),
}

function VisitsDialog({ grants, onClose }: { grants: SupportGrantView[]; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="display pr-8 text-lg">Các lần đại lý vào xem</DialogTitle>
        </DialogHeader>
        <ul className="rows">
          {grants.map((g) => (
            <li key={g.id} className="grid grid-cols-1 gap-1 py-2.5">
              <p className="font-normal tabular-nums">
                {formatDateTime(g.grantedAt)} tới {formatTime(g.endedAt ?? g.expiresAt)}
              </p>
              <p className="line-clamp-1 text-muted-foreground text-sm">{g.grantedBy} cho phép</p>
              {g.visits.length === 0 && <p className="text-sm">Chưa ai vào xem.</p>}
              {g.visits.map((v) => (
                <p
                  key={v.email + v.section}
                  className="flex items-baseline justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 wrap-anywhere">{v.email}</span>
                  <span className="shrink-0 tabular-nums">
                    {SECTIONS[v.section]()} {formatTime(v.firstAt)}
                  </span>
                </p>
              ))}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

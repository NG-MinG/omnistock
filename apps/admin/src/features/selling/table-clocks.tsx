import { PencilLine, Play, Square, Timer, TimerOff } from 'lucide-react'
import { useState } from 'react'
import {
  type ClockView,
  putClockEnded,
  putClockResumed,
  putClockStopped,
  type SessionView,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { MoreMenu } from '@/components/more-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatTime, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

type Props = { store: StoreView; session: SessionView }

const MINUTE = 60_000
/** Số phút trọn khách đã ngồi, trước khi làm tròn. */
const satFor = (c: ClockView) =>
  Math.max(
    0,
    Math.floor(
      ((c.stoppedAt ? Date.parse(c.stoppedAt) : Date.now()) - Date.parse(c.startedAt)) / MINUTE,
    ),
  )
const inHours = (minutes: number) =>
  minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60 || ''}`.trim()

/** Đồng hồ của bàn và các bàn gộp. Số tiền do máy chủ tính, còn chạy thì là tạm tính. */
export function TableClocks({ store, session }: Props) {
  useClock()
  const tenant = useTenant()
  const manages = can(tenant, 'TABLE')
  const { run, busy } = useAction()
  const [fixing, setFixing] = useState<ClockView | null>(null)
  if (session.clocks.length === 0) return null
  return (
    <section aria-label="Tính giờ" className="border-b print:hidden">
      <ul className="rows">
        {session.clocks.map((c) => {
          const running = !c.stoppedAt
          const Icon = running ? Timer : TimerOff
          return (
            <li key={c.id} className="pad flex items-center gap-3 py-2.5">
              <Icon
                aria-hidden
                className={`size-5 shrink-0 ${running ? 'text-primary' : 'text-muted-foreground'}`}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={c.tableName}>
                  <span className="sr-only">{running ? 'Đang tính giờ' : 'Tiền giờ'} </span>
                  {c.tableName}
                </p>
                <p className="flex flex-wrap gap-x-3 text-muted-foreground text-xs tabular-nums">
                  {running && (
                    <span className="font-medium text-foreground text-sm sm:hidden">
                      {formatVnd(c.amount)}
                    </span>
                  )}
                  <span>
                    {formatTime(c.startedAt)} – {c.stoppedAt ? formatTime(c.stoppedAt) : 'nay'}
                  </span>
                  <span>
                    {c.amount === 0 && !running
                      ? 'không thu'
                      : c.parts.length > 1
                        ? c.parts
                            .map((p) => `${inHours(p.minutes)} × ${formatVnd(p.hourlyRate)}`)
                            .join(' + ')
                        : `tính ${inHours(c.minutes)}`}
                  </span>
                </p>
              </div>
              <p
                className={`shrink-0 text-right font-medium tabular-nums ${running ? 'max-sm:hidden' : ''}`}
              >
                {formatVnd(c.amount)}
                {running && (
                  <span className="block font-normal text-muted-foreground text-xs">tạm tính</span>
                )}
              </p>
              {running && manages && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void run('Chưa dừng được giờ', () =>
                      putClockStopped(store.id, session.id, c.id),
                    )
                  }
                >
                  <Square aria-hidden />
                  <span>
                    Dừng<span className="max-sm:sr-only"> giờ</span>
                    <span className="sr-only"> {c.tableName}</span>
                  </span>
                </Button>
              )}
              <MoreMenu
                label={`Sửa giờ ${c.tableName}`}
                items={[
                  ...(c.resumable && manages
                    ? [
                        {
                          label: 'Chạy tiếp',
                          icon: Play,
                          disabled: busy,
                          onClick: () =>
                            void run('Chưa chạy tiếp được', () =>
                              putClockResumed(store.id, session.id, c.id),
                            ),
                        },
                      ]
                    : []),
                  ...(can(tenant, 'CLOCK')
                    ? [{ label: 'Sửa số phút', icon: PencilLine, onClick: () => setFixing(c) }]
                    : []),
                ]}
              />
            </li>
          )
        })}
      </ul>
      {fixing && (
        <FixDialog store={store} session={session} clock={fixing} onClose={() => setFixing(null)} />
      )}
    </section>
  )
}

/** Quên bấm dừng: hỏi số phút thật, vì giờ kết thúc có thể đã sang ngày khác. */
function FixDialog({ store, session, clock, onClose }: Props & FixProps) {
  const [most] = useState(() => satFor(clock))
  const [text, setText] = useState(String(most))
  const [reason, setReason] = useState('')
  const minutes = /^\d+$/.test(text) ? Number(text) : Number.NaN
  const start = Date.parse(clock.startedAt)
  // API giữ tới phần triệu giây còn trình duyệt chỉ tới phần nghìn: cộng 1 để không hụt một phút.
  const end = minutes === 0 ? clock.startedAt : new Date(start + minutes * MINUTE + 1).toISOString()
  return (
    <ActionDialog
      title={`Sửa giờ ${clock.tableName}`}
      submitLabel="Lưu số phút"
      onClose={onClose}
      onSubmit={async () => {
        if (!(minutes >= 0 && minutes <= most)) return `Nhập từ 0 tới ${most} phút`
        if (!reason.trim()) return 'Nhập lý do'
        await putClockEnded(store.id, session.id, clock.id, { endedAt: end, reason })
        return undefined
      }}
    >
      <LabeledField
        label="Khách ngồi thật"
        required
        hint={
          minutes >= 0 && minutes <= most
            ? minutes === 0
              ? 'Không thu tiền giờ'
              : `${formatTime(clock.startedAt)} – ${formatTime(end)}, làm tròn lên ${clock.minuteStep} phút`
            : `Từ 0 tới ${most} phút`
        }
      >
        {(c) => (
          <UnitInput
            unit="phút"
            {...c}
            max={most}
            step={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </LabeledField>
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: quên bấm dừng lúc khách về"
            {...c}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
type FixProps = { clock: ClockView; onClose: () => void }

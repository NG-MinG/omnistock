import { Link } from '@tanstack/react-router'
import { GraduationCap, LogIn, RotateCcw, Square } from 'lucide-react'
import { useState } from 'react'
import { startTraining, stopTraining, type TrainingShop, useGetTraining } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { IconTile } from '@/components/icon-tile'
import { MoreMenu } from '@/components/more-menu'
import { StatusPill } from '@/components/status-pill'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { say } from '@/lib/wording'
import { useReloadTenant } from '@/session/tenant'

/** Quán tập huấn (docs/specs/TEN-5-tap-huan): tạo, vào, làm mới, dừng. */
export function TrainingRow() {
  const training = useGetTraining()
  const [asking, setAsking] = useState<'start' | 'stop' | null>(null)
  if (!training.data) return null
  const { running } = training.data
  return (
    <li className="pad flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
      <IconTile icon={GraduationCap} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">Tập huấn</p>
        <p className="flex flex-wrap items-center gap-2 text-muted-foreground text-sm">
          {running ? (
            <StatusPill tone="busy">Đang mở tới {formatDate(running.endsAt)}</StatusPill>
          ) : (
            'Chỗ tập bán, không tính vào doanh thu'
          )}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1">
        {running ? (
          <>
            <Link
              to="/shops/$tenantId"
              params={{ tenantId: running.id }}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              <LogIn aria-hidden />
              Vào tập
            </Link>
            <MoreMenu
              label="Việc với chỗ tập huấn"
              items={[
                { label: 'Làm mới', icon: RotateCcw, onClick: () => setAsking('start') },
                { label: 'Dừng tập huấn', icon: Square, onClick: () => setAsking('stop') },
              ]}
            />
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setAsking('start')}>
            Tạo chỗ tập
          </Button>
        )}
      </span>
      {asking === 'start' && <StartDialog again={!!running} onClose={() => setAsking(null)} />}
      {asking === 'stop' && running && (
        <StopDialog running={running} onClose={() => setAsking(null)} />
      )}
    </li>
  )
}

function StartDialog({ again, onClose }: { again: boolean; onClose: () => void }) {
  const reload = useReloadTenant()
  // Một mã cho cả lần mở hộp, để bấm lại sau khi mất mạng không tạo hai chỗ.
  const [id] = useState(() => crypto.randomUUID())
  return (
    <ActionDialog
      title={again ? 'Làm mới chỗ tập huấn' : 'Tạo chỗ tập huấn'}
      description={
        again
          ? 'Đơn đã tập sẽ đóng lại, không xem được nữa. Bắt đầu lại từ thiết lập và nhân viên hiện nay.'
          : say(
              'Chép thực đơn, bàn, két và nhân viên sang một quán riêng, tự đóng sau 30 ngày. Không chép khách hàng và số liệu.',
            )
      }
      submitLabel={again ? 'Làm mới' : 'Tạo chỗ tập'}
      onClose={onClose}
      onSubmit={async () => {
        await startTraining(id)
        await reload()
        return undefined
      }}
    />
  )
}

function StopDialog({ running, onClose }: { running: TrainingShop; onClose: () => void }) {
  const reload = useReloadTenant()
  return (
    <ActionDialog
      title="Dừng tập huấn"
      description="Mọi người ra khỏi chỗ tập ngay, đơn đã tập không xem được nữa."
      submitLabel="Dừng tập huấn"
      onClose={onClose}
      onSubmit={async () => {
        await stopTraining(running.id)
        await reload()
        return undefined
      }}
    />
  )
}

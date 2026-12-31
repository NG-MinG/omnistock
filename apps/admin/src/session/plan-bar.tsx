import { Link, useLocation } from '@tanstack/react-router'
import { CalendarClock, Eye, GraduationCap, Lock } from 'lucide-react'
import type { MyTenant, MyTenantPlanState } from '@/api/generated/api'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { StatusPill } from '@/components/status-pill'
import { formatDate, formatDay, formatTime } from '@/lib/format'
import { useRoomy } from '@/lib/use-wide'

/** Hạn của gói (docs/specs/TEN-4). Còn xa hạn thì chỉ là một ngày, không phải trạng thái. */
export function PlanPill({ state, endsOn }: { state: MyTenantPlanState; endsOn: string }) {
  const day = formatDay(endsOn)
  if (state === 'READ_ONLY') {
    return (
      <StatusPill tone="gone" icon={Lock}>
        Chỉ xem từ hạn {day}
      </StatusPill>
    )
  }
  if (state === 'GRACE') return <StatusPill tone="attention">Hết hạn {day}</StatusPill>
  if (state === 'ENDING') return <StatusPill tone="attention">Còn tới {day}</StatusPill>
  return <span className="text-muted-foreground text-sm tabular-nums">Tới {day}</span>
}

const TEXT = {
  ENDING: (day: string) => `Gói Omnistock còn tới ${day}.`,
  GRACE: (day: string) => `Gói Omnistock đã hết hạn ${day}. Vài ngày nữa sẽ chỉ xem được.`,
  READ_ONLY: () => 'Gói Omnistock đã hết hạn: xem và làm xong việc dở được, chưa mở việc mới được.',
}

/** Dải mỏng dưới thanh trên: gói sắp hết, đang tập huấn, hoặc đang vào xem với tư cách đại lý. */
export function PlanBar({ tenant }: { tenant: MyTenant }) {
  const roomy = useRoomy()
  // Còn hạn thì chỉ nhắc ở hai trang này, không lấy một hàng của mọi trang trên điện thoại.
  const reminds = useLocation({ select: (l) => /\/(today|stores)$/.test(l.pathname) })
  if (tenant.supportUntil) {
    return (
      <Notice frame tone="good" icon={Eye} role="status">
        Đang vào xem để hỗ trợ tới {formatTime(tenant.supportUntil)}, không sửa được.
      </Notice>
    )
  }
  if (tenant.trainingEndsAt) {
    return (
      <Notice frame tone="good" icon={GraduationCap} role="status">
        Đang tập huấn tới {formatDate(tenant.trainingEndsAt)}. Đơn ở đây không có thật.
      </Notice>
    )
  }
  const { planState, planEndsOn } = tenant
  if (planState === 'ENDING' && (roomy || !reminds)) return null
  if (!planEndsOn || planState === 'NONE' || planState === 'ACTIVE') return null
  return (
    <Notice
      frame
      icon={planState === 'READ_ONLY' ? Lock : CalendarClock}
      role="status"
      action={
        tenant.role === 'OWNER' && (
          <Link
            to="/shops/$tenantId/stores"
            params={{ tenantId: tenant.id }}
            hash="omnistock"
            className={NOTICE_LINK}
          >
            Xem gói
          </Link>
        )
      }
    >
      {TEXT[planState](formatDay(planEndsOn))}
    </Notice>
  )
}

/** Còn hạn mà màn rộng thì lời nhắc nằm gọn trên thanh trên, không lấy một hàng của mọi trang. */
export function PlanNote({ tenant }: { tenant: MyTenant }) {
  const roomy = useRoomy()
  const { planState, planEndsOn } = tenant
  if (!roomy || planState !== 'ENDING' || !planEndsOn) return null
  if (tenant.supportUntil || tenant.trainingEndsAt) return null
  const look = 'flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-warn px-3'
  const text = (
    <>
      <CalendarClock aria-hidden className="size-4.5 shrink-0 text-warn-ink" />
      {TEXT.ENDING(formatDay(planEndsOn))}
    </>
  )
  if (tenant.role !== 'OWNER') return <p className={look}>{text}</p>
  return (
    <Link
      to="/shops/$tenantId/stores"
      params={{ tenantId: tenant.id }}
      hash="omnistock"
      className={`${look} outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring`}
    >
      {text}
    </Link>
  )
}

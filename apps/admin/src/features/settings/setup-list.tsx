import { Link } from '@tanstack/react-router'
import { ChevronRight, Circle, CircleCheck, EyeOff, WandSparkles } from 'lucide-react'
import { useState } from 'react'
import { type SetupViewReachedItem, useGetSetupProgress } from '@/api/generated/api'
import { MoreMenu } from '@/components/more-menu'
import { Button } from '@/components/ui/button'
import { useStored } from '@/lib/use-stored'
import { say, servesFood } from '@/lib/wording'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { AssistantSheet } from './assistant-sheet'

type Step = {
  key: SetupViewReachedItem
  label: string
  optional?: true
  to: 'menu' | 'tables' | 'staff' | 'shifts' | 'sell'
}
const STEPS: Step[] = [
  { key: 'MENU_ADDED', label: 'Nhập thực đơn', to: 'menu' },
  { key: 'TABLES_ADDED', label: 'Thêm bàn', to: 'tables' },
  { key: 'STAFF_JOINED', label: 'Mời nhân viên', optional: true, to: 'staff' },
  { key: 'SHIFT_OPENED', label: 'Thêm ngăn tiền, mở ca', to: 'shifts' },
  { key: 'SOLD', label: 'Bán đơn đầu tiên', to: 'sell' },
]
const isShown = (v: string): v is 'show' | 'hide' => v === 'show' || v === 'hide'

/** Còn thiếu gì để bán được đơn đầu tiên. Trống khi đã bán, đã ẩn hoặc không phải chủ quán. */
export function useSetup() {
  const { id, role, kind, supportUntil } = useTenant()
  const mine = role === 'OWNER' && kind === 'SHOP' && !supportUntil
  const [shown, setShown] = useStored(`viec-can-lam.${id}`, 'show', isShown)
  const reached = useGetSetupProgress({ query: { enabled: mine && shown === 'show' } }).data
    ?.reached
  return {
    reached: mine && shown === 'show' && !reached?.includes('SOLD') ? reached : undefined,
    hide: () => setShown('hide'),
  }
}

/** Việc cần làm để mở bán (docs/specs/TEN-16). Máy tự đánh dấu, không có ô tự tích. */
export function SetupList(props: {
  storeId: string
  reached: SetupViewReachedItem[]
  onHide: () => void
}) {
  const { storeId, reached, onHide } = props
  const { id, trade } = useTenant()
  const { hidden } = useRules(storeId)
  const [asking, setAsking] = useState(false)
  const tables = servesFood(trade) && !hidden.includes('SHOW_TABLES')
  const steps = STEPS.filter((s) => tables || s.key !== 'TABLES_ADDED')
  const params = { tenantId: id }
  const search = { store: storeId }
  const linkOf = (to: Step['to']) => {
    switch (to) {
      case 'menu':
        return { to: '/shops/$tenantId/menu', params, search: {} } as const
      case 'staff':
        return { to: '/shops/$tenantId/staff', params, search: {} } as const
      case 'tables':
        return {
          to: '/shops/$tenantId/tables',
          params,
          search: { ...search, view: 'arrange' },
        } as const
      case 'shifts':
        return { to: '/shops/$tenantId/shifts', params, search } as const
      default:
        return {
          to: tables
            ? '/shops/$tenantId/tables'
            : hidden.includes('SHOW_COUNTER')
              ? '/shops/$tenantId/takeaway'
              : '/shops/$tenantId/counter',
          params,
          search,
        } as const
    }
  }
  return (
    <section aria-label="Việc cần làm" className="bleed pad border-b py-4">
      <div className="flex items-center gap-2">
        <h2 className="display min-w-0 flex-1 text-base">Việc cần làm để mở bán</h2>
        <Button variant="secondary" onClick={() => setAsking(true)}>
          <WandSparkles aria-hidden />
          Trợ lý
        </Button>
        <MoreMenu
          label="Việc khác với danh sách này"
          items={[{ label: 'Ẩn trên máy này', icon: EyeOff, onClick: onHide }]}
        />
      </div>
      <ol className="grid gap-x-8 pt-2 lg:grid-cols-2">
        {steps.map((s) => {
          const done = reached.includes(s.key)
          const Icon = done ? CircleCheck : Circle
          return (
            <li key={s.key}>
              <Link
                {...linkOf(s.to)}
                className="flex min-h-12 items-center gap-3 rounded-lg py-1.5 outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring"
              >
                <Icon
                  aria-hidden
                  className={`size-5 shrink-0 ${done ? 'text-primary' : 'text-off'}`}
                />
                <span className="min-w-0 flex-1 font-normal">
                  <span className={done ? 'text-muted-foreground' : ''}>{say(s.label)}</span>
                  <span className="sr-only">{done ? ', đã xong' : ', chưa làm'}</span>
                  {s.optional && !done && (
                    <span className="block text-muted-foreground text-sm">Không bắt buộc</span>
                  )}
                </span>
                {!done && (
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                )}
              </Link>
            </li>
          )
        })}
      </ol>
      {asking && <AssistantSheet onClose={() => setAsking(false)} />}
    </section>
  )
}

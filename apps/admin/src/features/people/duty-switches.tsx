import { Collapsible } from '@base-ui/react/collapsible'
import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import type { MyTenantRole, MyTenantTrade } from '@/api/generated/api'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { heldBackBy, type Right, withDependents } from '@/session/rights'
import { AREA_NAMES, AREAS, type Area, type Duty, duties } from './rights'

type Switchable = Duty & { right: Right }
const DECIDES: Right[] = ['CANCEL_DECIDE', 'DISCOUNT_DECIDE', 'MONEY_DECIDE', 'STOCK_DECIDE']

const inArea = (all: Record<Area, Duty[]>, area: Area, jobs: readonly MyTenantRole[]) =>
  all[area].filter(
    (d): d is Switchable => d.right !== undefined && jobs.some((j) => d.levels[j] !== 'no'),
  )

/** Mọi việc tắt được của các việc gốc này. */
export function dutiesOf(trade: MyTenantTrade, jobs: readonly MyTenantRole[]) {
  const all = duties(trade)
  return AREAS.flatMap((a) => inArea(all, a, jobs))
}

type Props = {
  trade: MyTenantTrade
  jobs: readonly MyTenantRole[]
  denied: readonly Right[]
  onChange: (denied: Right[]) => void
  error: string | undefined
}

/** Từng việc một công tắc, gom thành nhóm gập lại để phiếu không dài. */
export function DutySwitches({ trade, jobs, denied, onChange, error }: Props) {
  const all = duties(trade)
  const off = withDependents(denied)
  const labels = new Map(
    Object.values(all)
      .flat()
      .map((d) => [d.right, d.label]),
  )
  const put = (rights: Right[], on: boolean) => {
    const rest = denied.filter((d) => !rights.includes(d))
    onChange(on ? rest : [...rest, ...rights])
  }
  return (
    <section aria-label="Việc được làm" className="rounded-tile bg-card lift-1">
      {error && (
        <div className="p-4 pb-0">
          <Problem>{error}</Problem>
        </div>
      )}
      <div className="divide-y">
        {AREAS.map((area) => ({ area, list: inArea(all, area, jobs) }))
          .filter(({ list }) => list.length > 0)
          .map(({ area, list }) => {
            const on = list.filter((d) => !off.includes(d.right)).length
            const rights = list.map((d) => d.right)
            return (
              <Collapsible.Root key={area}>
                <Collapsible.Trigger className="group flex min-h-14 w-full items-center gap-3 px-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset sm:px-5">
                  <span className="display min-w-0 flex-1 text-sm">{AREA_NAMES[area]}</span>
                  <span className="shrink-0 text-muted-foreground text-sm tabular-nums">
                    {on}/{list.length} việc
                  </span>
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180"
                  />
                </Collapsible.Trigger>
                <Collapsible.Panel className="px-4 pb-3 sm:px-5">
                  {list.length > 1 && (
                    <div className="flex gap-2 pb-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={on === list.length}
                        onClick={() => put(rights, true)}
                      >
                        Bật hết<span className="sr-only"> {AREA_NAMES[area]}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={on === 0}
                        onClick={() => put(rights, false)}
                      >
                        Tắt hết<span className="sr-only"> {AREA_NAMES[area]}</span>
                      </Button>
                    </div>
                  )}
                  {list.map((d) => {
                    const holder = heldBackBy(d.right, denied)
                    return (
                      <DutySwitch
                        key={d.id}
                        duty={d}
                        on={!off.includes(d.right)}
                        needs={holder && labels.get(holder)}
                        onChange={(next) => put([d.right], next)}
                      />
                    )
                  })}
                </Collapsible.Panel>
              </Collapsible.Root>
            )
          })}
      </div>
    </section>
  )
}

function DutySwitch(props: {
  duty: Switchable
  on: boolean
  /** Việc phải bật trước. */
  needs: string | undefined
  onChange: (on: boolean) => void
}) {
  const { duty, on, needs, onChange } = props
  const id = useId()
  const note = needs
    ? `Cần bật “${needs}” trước`
    : !on && DECIDES.includes(duty.right)
      ? 'Chỉ còn chủ quán và quản lý khác duyệt'
      : duty.note
  return (
    <Field orientation="horizontal" className="min-h-12 gap-4 py-2">
      <FieldContent>
        <FieldLabel htmlFor={id}>{duty.label}</FieldLabel>
        {note && <FieldDescription id={`${id}-note`}>{note}</FieldDescription>}
      </FieldContent>
      <Switch
        id={id}
        {...(note && { 'aria-describedby': `${id}-note` })}
        checked={on}
        disabled={needs !== undefined}
        onCheckedChange={onChange}
      />
    </Field>
  )
}

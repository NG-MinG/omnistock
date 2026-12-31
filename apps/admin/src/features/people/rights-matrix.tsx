import { Check, Minus } from 'lucide-react'
import { useState } from 'react'
import type { MyTenantDeniedItem, MyTenantRole, ShopRoleView } from '@/api/generated/api'
import { type Column, DataTable } from '@/components/data-table'
import { ListToolbar } from '@/components/list-toolbar'
import { StatusPill } from '@/components/status-pill'
import { say, servesFood } from '@/lib/wording'
import { ROLE_NAMES, useTenant } from '@/session/tenant'
import { AREA_NAMES, AREAS, type Area, type Duty, duties, type Level, levelOf } from './rights'

type Who = {
  key: string
  name: string
  roles: readonly MyTenantRole[]
  denied: readonly MyTenantDeniedItem[]
}

/** Từng việc, vai trò nào làm được. Chọn một vai trò, kể cả vai trò riêng, để xem riêng nó. */
export function RightsMatrix({ own }: { own: ShopRoleView[] }) {
  const { trade } = useTenant()
  const [area, setArea] = useState<Area>('sell')
  const [only, setOnly] = useState('ALL')
  const all = duties(trade)
  const builtIn = (Object.keys(ROLE_NAMES) as MyTenantRole[])
    .filter((r) => servesFood(trade) || (r !== 'WAITER' && r !== 'KITCHEN'))
    .map((r): Who => ({ key: r, name: ROLE_NAMES[r], roles: [r], denied: [] }))
  const custom = own
    .filter((r) => r.active)
    .map((r): Who => ({ key: r.id, name: r.name, roles: r.roles, denied: r.denied }))
  const one = [...builtIn, ...custom].find((w) => w.key === only)
  const shown = one ? [one] : builtIn
  const task: Column<Duty> = {
    key: 'task',
    label: 'Việc',
    fixed: true,
    cell: (d) => <Task duty={d} />,
  }
  return (
    <>
      <ListToolbar
        total={1}
        filters={AREAS.map((key) => ({ key, label: AREA_NAMES[key], count: all[key].length }))}
        filter={area}
        onFilter={setArea}
        selects={[
          {
            label: 'Vai trò',
            value: one?.key ?? 'ALL',
            options: [
              { key: 'ALL', label: 'Mọi vai trò' },
              ...[...builtIn, ...custom].map((w) => ({ key: w.key, label: w.name })),
            ],
            onChange: setOnly,
          },
        ]}
      />
      <DataTable
        label={`Phân quyền: ${AREA_NAMES[area]}`}
        filter={`${area}|${only}`}
        groups={[{ key: area, title: AREA_NAMES[area], rows: all[area] }]}
        columns={[
          task,
          ...shown.map(
            (w): Column<Duty> => ({
              key: w.key,
              label: w.name,
              cell: (d) => <Mark level={levelOf(d, w)} />,
            }),
          ),
        ]}
        phone={(d) =>
          one ? (
            <div className="flex items-center justify-between gap-3">
              <Task duty={d} />
              <Mark level={levelOf(d, one)} />
            </div>
          ) : (
            <div className="grid gap-1.5">
              <Task duty={d} />
              <Doers duty={d} who={builtIn} />
            </div>
          )
        }
      />
      <p className="py-4 text-muted-foreground text-sm">
        {say('Ngoài chủ quán, ai cũng chỉ làm ở cửa hàng được giao.')}
      </p>
    </>
  )
}

const Task = ({ duty: { label, note } }: { duty: Duty }) => (
  <span className="block min-w-0">
    <span className="block font-medium">{label}</span>
    {note && <span className="block text-muted-foreground text-xs">{note}</span>}
  </span>
)

const LEVEL_NAMES: Record<Level, string> = {
  yes: 'Được',
  limited: 'Có mức',
  own: 'Của mình',
  no: 'Không',
}

function Mark({ level }: { level: Level }) {
  if (level === 'limited' || level === 'own') {
    return <StatusPill tone="plain">{LEVEL_NAMES[level]}</StatusPill>
  }
  const Icon = level === 'yes' ? Check : Minus
  return (
    <span className="inline-flex shrink-0 align-middle">
      <Icon
        aria-hidden
        className={`size-5 ${level === 'yes' ? 'text-primary' : 'text-muted-foreground/40'}`}
      />
      <span className="sr-only">{LEVEL_NAMES[level]}</span>
    </span>
  )
}

/** Điện thoại không đủ chỗ cho bảy cột: ghi tên người làm được, có giới hạn thì là nhãn xám. */
const Doers = ({ duty, who }: { duty: Duty; who: Who[] }) => (
  <span className="flex flex-wrap gap-1.5">
    {who
      .filter((w) => levelOf(duty, w) !== 'no')
      .map((w) => {
        const level = levelOf(duty, w)
        return (
          <StatusPill key={w.key} tone={level === 'yes' ? 'busy' : 'plain'}>
            {w.name}
            {level !== 'yes' && `: ${LEVEL_NAMES[level].toLowerCase()}`}
          </StatusPill>
        )
      })}
  </span>
)

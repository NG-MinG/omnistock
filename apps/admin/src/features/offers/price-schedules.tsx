import { CalendarClock, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  type ListedSchedule,
  type PriceScheduleView,
  useGetMenu,
  useListBuffetPlans,
  useListPriceSchedules,
  useListStores,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { searchKey } from '@/lib/format'
import { say } from '@/lib/wording'
import { ScheduleEditor } from './schedule-editor'
import {
  changeIcon,
  changeText,
  datesText,
  SCHEDULE_STATES,
  scopeText,
  whenText,
} from './schedule-text'

type Show = 'ALL' | 'RUNNING' | 'NEXT' | 'DONE'
const FITS: Record<Show, (s: ListedSchedule) => boolean> = {
  ALL: () => true,
  RUNNING: (s) => s.state === 'RUNNING',
  NEXT: (s) => s.state === 'WAITING' || s.state === 'UPCOMING',
  DONE: (s) => s.state === 'ENDED' || s.state === 'OFF',
}

/** Các lịch tự tăng, giảm giá. Trạng thái do máy chủ tính, nên tải lại đều để kịp giờ. */
export function PriceSchedules({ tabs }: { tabs: ReactNode }) {
  const schedules = useListPriceSchedules({ query: { refetchInterval: 60_000 } })
  const menu = useGetMenu()
  const stores = useListStores()
  const plans = useListBuffetPlans()
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [editing, setEditing] = useState<{ id: string; original: PriceScheduleView | null }>()
  const failed = [schedules, menu, stores, plans].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!schedules.data || !menu.data || !stores.data || !plans.data) return <LoadingPage />
  const all = schedules.data
  // Giá vé trưa, tối, cuối tuần cũng đặt bằng lịch, nên mỗi loại vé là một nhóm.
  const categories = [
    ...menu.data.categories,
    ...plans.data.map((p) => ({ id: p.id, name: `Vé ${p.name}` })),
  ]
  const names = [
    new Map(categories.map((c) => [c.id, c.name])),
    new Map(stores.data.map((s) => [s.id, s.name])),
  ] as const
  const shown = all.filter(
    (s) => FITS[show](s) && searchKey(s.schedule.name).includes(searchKey(find)),
  )
  const add = (
    <Button onClick={() => setEditing({ id: crypto.randomUUID(), original: null })}>
      <Plus aria-hidden />
      Thêm lịch
    </Button>
  )
  const link = ({ schedule: s }: ListedSchedule) => (
    <button
      type="button"
      className={ROW_LINK}
      title={s.name}
      onClick={() => setEditing({ id: s.id, original: s })}
    >
      {s.name}
    </button>
  )
  const columns: Column<ListedSchedule>[] = [
    {
      key: 'name',
      label: 'Lịch',
      sort: (s) => s.schedule.name,
      cell: (s) => (
        <span className="flex max-w-80 items-center gap-2.5">
          <Tile listed={s} />
          <span className="min-w-0">
            {link(s)}
            <span
              className="block truncate text-muted-foreground text-xs"
              title={scopeText(s.schedule, ...names)}
            >
              {scopeText(s.schedule, ...names)}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'when',
      label: 'Khi nào',
      cell: ({ schedule: s }) => (
        <span className="tabular-nums">
          {whenText(s)}
          <span className="block text-muted-foreground text-xs">{datesText(s)}</span>
        </span>
      ),
    },
    { key: 'state', label: 'Trạng thái', cell: (s) => <State listed={s} /> },
    {
      key: 'change',
      label: 'Mức',
      number: true,
      cell: (s) => <span className="font-medium">{changeText(s.schedule)}</span>,
    },
  ]
  return (
    <>
      <PageHeader
        title="Ưu đãi"
        hint={say(
          'Giá tự đổi khi tới giờ và tự về khi hết giờ. Hai lịch trùng giờ không cộng dồn: lịch có ngày cụ thể được ưu tiên, rồi lịch của riêng một cửa hàng, rồi lịch theo nhóm món. Giá làm tròn tới 1.000 đồng, món dưới 10.000 đồng làm tròn tới 100 đồng; đổi theo số tiền thì không làm tròn.',
        )}
        action={all.length > 0 && add}
      />
      {tabs}
      {all.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Chưa có lịch nào."
          detail="Giờ vàng, cuối tuần, phụ thu ngày lễ: đặt một lần, giá tự đổi."
          action={add}
        />
      ) : (
        <>
          <ListToolbar
            total={all.length}
            search={{ label: 'Tìm tên lịch', value: find, onChange: setFind }}
            filters={(
              [
                ['ALL', 'Tất cả'],
                ['RUNNING', 'Đang áp'],
                ['NEXT', 'Sắp tới'],
                ['DONE', 'Đã xong'],
              ] as const
            ).map(([key, label]) => ({ key, label, count: all.filter(FITS[key]).length }))}
            filter={show}
            onFilter={setShow}
          />
          {shown.length === 0 ? (
            <NothingFound
              onClear={() => {
                setFind('')
                setShow('ALL')
              }}
            />
          ) : (
            <DataTable
              filter={`${show}|${find}`}
              label="Giá theo lịch"
              columns={columns}
              groups={[{ key: 'all', title: 'Giá theo lịch', rows: shown.map(withId) }]}
              phone={(s) => (
                <div className="flex items-center gap-3">
                  <Tile listed={s} />
                  <span className="min-w-0 flex-1">
                    {link(s)}
                    <span className="block truncate text-muted-foreground text-xs tabular-nums">
                      {changeText(s.schedule)}
                      {s.schedule.tableTime && ' tiền giờ'},{' '}
                      {whenText(s.schedule).replace(/^C/, 'c')}
                    </span>
                  </span>
                  <State listed={s} />
                </div>
              )}
            />
          )}
        </>
      )}
      {editing && (
        <ScheduleEditor
          key={editing.id}
          {...editing}
          categories={categories}
          stores={stores.data}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}

/** Bảng cần `id` ở từng hàng. */
const withId = (s: ListedSchedule) => ({ ...s, id: s.schedule.id })

const Tile = ({ listed: { schedule, state } }: { listed: ListedSchedule }) => (
  <IconTile icon={changeIcon(schedule)} quiet={state === 'ENDED' || state === 'OFF'} />
)

function State({ listed }: { listed: ListedSchedule }) {
  const { label, tone, icon } = SCHEDULE_STATES[listed.state]
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  )
}

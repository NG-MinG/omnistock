import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Layers, ReceiptText, ScrollText, Store, User, Users } from 'lucide-react'
import { useState } from 'react'
import {
  type AuditEntry,
  type AuditPage as Batch,
  getListAuditEntriesQueryKey,
  listAuditEntries,
  type Problem,
  type SettingView,
  useListMembers,
  useListSettings,
} from '@/api/generated/api'
import { DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { OlderRows } from '@/components/older-rows'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PersonIcon } from '@/components/person'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Period } from '@/features/reports/period'
import { PeriodPicker } from '@/features/reports/period-picker'
import { calendarDay, formatDateTime, formatDay, formatTime, shiftDay, weekday } from '@/lib/format'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import {
  type AuditGroup,
  briefOf,
  changesOf,
  GROUP_NAMES,
  oneLine,
  subjectOf,
  titleOf,
} from './audit-text'

export type AuditFilter = { actor?: string; group?: AuditGroup }

type Props = {
  period: Period
  filter: AuditFilter
  onPeriod: (period: Period) => void
  onFilter: (filter: AuditFilter) => void
}

type Row = AuditEntry & { id: string }
const ALL = 'ALL'
const NO_SETTINGS: SettingView[] = []

/** Ai đã làm gì, chỉ đọc (docs/specs/RSK-4). Chỉ chủ quán. */
export function AuditPage({ period, filter, onPeriod, onFilter }: Props) {
  const [open, setOpen] = useState<Row | null>(null)
  const members = useListMembers()
  const settings = useListSettings().data ?? NO_SETTINGS
  const wanted = { ...period, ...filter }
  const query = useInfiniteQuery<Batch, Problem, Batch[], readonly unknown[], number | null>({
    queryKey: [...getListAuditEntriesQueryKey(wanted), 'batches'],
    queryFn: ({ pageParam }) =>
      listAuditEntries({ ...wanted, ...(pageParam !== null && { before: pageParam }) }),
    initialPageParam: null,
    getNextPageParam: (page) => page.next ?? undefined,
    select: (data) => data.pages,
  })
  const rows = query.data?.flatMap((p) => p.entries).map((e): Row => ({ ...e, id: `${e.seq}` }))
  const filtering = !!filter.actor || !!filter.group
  const people = [...(members.data ?? [])]
    .map((m) => ({ key: m.userId, label: m.name ?? m.email }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
  const today = calendarDay()

  const who = (e: Row) => (
    <span className="flex min-w-0 items-center gap-2.5">
      <PersonIcon name={nameOf(e)} size="sm" quiet={!e.actorName} />
      <span className="max-w-40 truncate" title={nameOf(e)}>
        {nameOf(e)}
      </span>
    </span>
  )
  const what = (e: Row) => (
    <span className="block min-w-0 max-w-xl">
      <button type="button" className={ROW_LINK} onClick={() => setOpen(e)}>
        {[titleOf(e), subjectOf(e)].filter(Boolean).join(': ')}
      </button>
      <span className="block truncate text-muted-foreground text-xs tabular-nums">
        {briefOf(e, settings)}
      </span>
    </span>
  )
  const time = (e: Row) => (
    <span className="text-muted-foreground tabular-nums">{formatTime(e.at)}</span>
  )

  return (
    <>
      <PageHeader
        title="Nhật ký"
        hint="Ai đã làm gì, vào lúc nào. Không ai sửa hay xóa được, kể cả chủ quán. Ngày tính theo lịch, không theo giờ chốt ngày. Đăng nhập chưa được ghi ở đây."
      />
      <ListToolbar
        total={1}
        selects={[
          {
            label: 'Người làm',
            value: filter.actor ?? ALL,
            options: [{ key: ALL, label: 'Mọi người', icon: Users }, ...people],
            onChange: (key) =>
              onFilter({
                ...(filter.group && { group: filter.group }),
                ...(key !== ALL && { actor: key }),
              }),
          },
          {
            label: 'Nhóm việc',
            value: filter.group ?? ALL,
            options: [
              { key: ALL, label: 'Mọi việc', icon: Layers },
              ...(Object.keys(GROUP_NAMES) as AuditGroup[]).map((key) => ({
                key,
                label: GROUP_NAMES[key],
              })),
            ],
            onChange: (key) =>
              onFilter({
                ...(filter.actor && { actor: filter.actor }),
                ...(key !== ALL && { group: key as AuditGroup }),
              }),
          },
        ]}
        action={<PeriodPicker today={today} period={period} onPeriod={onPeriod} />}
      />
      {query.isPending && <LoadingPage shape="rows" />}
      {query.isError && !rows && (
        <LoadError error={query.error} retry={() => void query.refetch()} />
      )}
      {rows?.length === 0 &&
        (filtering ? (
          <NothingFound label="Bỏ lọc" onClear={() => onFilter({})} />
        ) : (
          <EmptyState icon={ScrollText} title="Chưa có việc nào trong những ngày này." />
        ))}
      {rows && rows.length > 0 && (
        <DataTable
          label="Nhật ký"
          named
          filter={`${period.from}|${period.to}|${filter.actor}|${filter.group}`}
          groups={byDay(rows, today)}
          columns={[
            { key: 'time', label: 'Giờ', fixed: true, cell: time },
            { key: 'what', label: 'Việc', fixed: true, cell: what },
            { key: 'who', label: 'Người làm', cell: who },
          ]}
          phone={(e) => (
            <div className="grid min-w-0 gap-1">
              {what(e)}
              <span className="flex min-w-0 items-center justify-between gap-3 text-sm">
                {who(e)}
                {time(e)}
              </span>
            </div>
          )}
        />
      )}
      {rows && <OlderRows query={query} loaded={rows.length} />}
      {open && <EntryDialog entry={open} settings={settings} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Người của Omnistock hay đại lý không có tên trong quán. */
const nameOf = (e: AuditEntry) => e.actorName ?? say('Ngoài quán')

function byDay(rows: Row[], today: string) {
  const days = new Map<string, Row[]>()
  for (const row of rows) {
    const day = calendarDay(row.at)
    days.set(day, [...(days.get(day) ?? []), row])
  }
  return [...days].map(([day, list]) => ({
    key: day,
    title:
      day === today
        ? 'Hôm nay'
        : day === shiftDay(today, -1)
          ? 'Hôm qua'
          : `${weekday(day)}, ${formatDay(day)}`,
    rows: list,
    // Mới tải tới đâu biết tới đó, nên không ghi số đếm cho cả ngày.
    total: null,
  }))
}

function EntryDialog(props: { entry: AuditEntry; settings: SettingView[]; onClose: () => void }) {
  const { entry: e, settings, onClose } = props
  const tenant = useTenant()
  const subject = subjectOf(e)
  const changes = changesOf(e, settings)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words pr-8 leading-snug">{titleOf(e)}</DialogTitle>
        </DialogHeader>
        <div className="grid min-w-0 gap-1.5">
          {subject && <p className="font-medium [overflow-wrap:anywhere]">{subject}</p>}
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
            <Meta icon={User} label="Người làm">
              {nameOf(e)}
            </Meta>
            <span className="tabular-nums">{formatDateTime(e.at)}</span>
            {e.storeName && (
              <Meta icon={Store} label="Cửa hàng">
                {e.storeName}
              </Meta>
            )}
          </p>
        </div>
        {changes.length > 0 && (
          <dl className="grid divide-y border-y">
            {changes.map((c, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2.5">
                <dt className="text-muted-foreground">{c.label}</dt>
                <dd className="whitespace-pre-line tabular-nums [overflow-wrap:anywhere]">
                  {oneLine(c)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {e.order && (
          <Button
            variant="secondary"
            nativeButton={false}
            render={
              <Link
                to="/shops/$tenantId/orders/$orderId"
                params={{ tenantId: tenant.id, orderId: e.order.id }}
                search={{ store: e.order.storeId }}
              />
            }
          >
            <ReceiptText aria-hidden />
            Mở đơn
          </Button>
        )}
      </DialogContent>
    </Dialog>
  )
}

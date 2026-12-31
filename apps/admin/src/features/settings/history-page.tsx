import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CopyPlus, History, Pencil, Store, Undo2, User } from 'lucide-react'
import { useState } from 'react'
import {
  type ConfigVersionPage,
  type ConfigVersionView,
  getListConfigVersionsQueryKey,
  listConfigVersions,
  type Problem as ProblemBody,
  putConfigRestore,
  type SettingView,
  type StoreView,
  useGetConfigDifference,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChangeList, type ChangeRow } from '@/components/change-list'
import { DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { OlderRows } from '@/components/older-rows'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { toast } from '@/components/ui/toast'
import { calendarDay, formatDateTime, formatDay, formatTime, shiftDay, weekday } from '@/lib/format'
import { say, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import {
  CAUSE_NAMES,
  CONFIG_NAMES,
  type ConfigKey,
  levelName,
  lineText,
  PRINTS,
  PROBLEMS,
} from './config-text'

/** Mẫu in có chín loại phiếu, gộp làm một khi lọc. */
export const HISTORY_FILTERS = [
  'LEVELS',
  'DAY_CLOSE',
  'REASONS',
  'SERVICE_CHARGE',
  'DISCOUNT_LIMITS',
  'CASH_ROUNDING',
  'PRINTS',
  'WEB_SHOP',
] as const
export type HistoryFilter = (typeof HISTORY_FILTERS)[number]
const ALL = 'ALL'
const CAUSE_ICONS = { EDIT: Pencil, COPY: CopyPlus, RESTORE: Undo2 }

type Props = {
  settings: SettingView[]
  store: StoreView | undefined
  several: boolean
  of: HistoryFilter | undefined
  onOf: (of: HistoryFilter | undefined) => void
  onBack: () => void
}

const rowsOf = (
  { part, changes, storeId }: Pick<ConfigVersionView, 'part' | 'changes' | 'storeId'>,
  settings: SettingView[],
): ChangeRow[] =>
  changes.map((line, i) => ({
    key: part === 'LEVELS' ? line.field : `${line.field}${i}`,
    ...lineText(part, line, settings, !!storeId),
  }))

/** Ai đổi thiết lập nào, và đường trả về bản trước (docs/specs/TEN-18). Chỉ chủ quán. */
export function HistoryPage({ settings, store, several, of, onOf, onBack }: Props) {
  const tenant = useTenant()
  const [open, setOpen] = useState<ConfigVersionView>()
  const [restoring, setRestoring] = useState<ConfigVersionView>()
  const parts: ConfigKey[] | undefined = of && (of === 'PRINTS' ? PRINTS : [of])
  const wanted = { ...(store && { storeId: store.id }), ...(parts && { part: parts }) }
  const query = useInfiniteQuery<
    ConfigVersionPage,
    ProblemBody,
    ConfigVersionPage[],
    readonly unknown[],
    string | null
  >({
    queryKey: [...getListConfigVersionsQueryKey(wanted), 'batches'],
    queryFn: ({ pageParam }) =>
      listConfigVersions({ ...wanted, ...(pageParam && { after: pageParam }) }),
    initialPageParam: null,
    getNextPageParam: (page) => page.next ?? undefined,
    select: (data) => data.pages,
  })
  const rows = query.data?.flatMap((p) => p.versions)
  const food = servesFood(tenant.trade)
  const today = calendarDay()

  const what = (v: ConfigVersionView) => {
    const [first, ...more] = rowsOf(v, settings)
    return (
      <span className="block min-w-0 max-w-xl">
        <button type="button" className={ROW_LINK} onClick={() => setOpen(v)}>
          {CONFIG_NAMES[v.part]}
        </button>
        {first && (
          <span className="block truncate text-muted-foreground text-xs tabular-nums">
            {first.label}: {first.from} → {first.to}
            {more.length > 0 && `, và ${more.length} chỗ khác`}
          </span>
        )}
      </span>
    )
  }
  const who = (v: ConfigVersionView) => (
    <span className="block max-w-40 truncate">{actorOf(v)}</span>
  )
  const where = (v: ConfigVersionView) => (
    <span className="block max-w-44 truncate">{v.storeName ?? say('Cả quán')}</span>
  )
  const how = (v: ConfigVersionView) =>
    v.cause !== 'EDIT' && (
      <StatusPill tone="plain" icon={CAUSE_ICONS[v.cause]}>
        {CAUSE_NAMES[v.cause]}
      </StatusPill>
    )
  const time = (v: ConfigVersionView) => (
    <span className="text-muted-foreground tabular-nums">{formatTime(v.changedAt)}</span>
  )
  const days = new Map<string, ConfigVersionView[]>()
  for (const v of rows ?? []) {
    const day = calendarDay(v.changedAt)
    days.set(day, [...(days.get(day) ?? []), v])
  }

  return (
    <>
      <PageHeader
        title="Lịch sử thiết lập"
        back={{ label: 'Về Thiết lập', onClick: onBack }}
        hint={say(
          'Mỗi lần đổi thiết lập giữ lại bản trước và bản sau. Trả về là một lần đổi mới, không xóa bản nào. Giá món, voucher, tích điểm và nhân viên không nằm ở đây.',
        )}
        {...(store && several && { detail: store.name })}
      />
      <ListToolbar
        total={1}
        selects={[
          {
            label: 'Phần',
            value: of ?? ALL,
            options: [
              { key: ALL, label: 'Mọi phần', icon: History },
              ...HISTORY_FILTERS.filter((f) => food || f !== 'SERVICE_CHARGE').map((key) => ({
                key,
                label: key === 'PRINTS' ? 'Mẫu in' : CONFIG_NAMES[key],
              })),
            ],
            onChange: (key) => onOf(HISTORY_FILTERS.find((f) => f === key)),
          },
        ]}
      />
      {query.isPending && <LoadingPage shape="rows" />}
      {query.isError && !rows && (
        <LoadError error={query.error} retry={() => void query.refetch()} />
      )}
      {rows?.length === 0 &&
        (of ? (
          <NothingFound label="Bỏ lọc" onClear={() => onOf(undefined)} />
        ) : (
          <EmptyState
            icon={History}
            title="Chưa có lần đổi nào được ghi."
            detail="Chuyện trước khi có lịch sử nằm ở Nhật ký."
            action={
              <Button
                variant="secondary"
                nativeButton={false}
                render={
                  <Link
                    to="/shops/$tenantId/audit"
                    params={{ tenantId: tenant.id }}
                    search={{ group: 'SETTINGS' }}
                  />
                }
              >
                Mở Nhật ký
              </Button>
            }
          />
        ))}
      {rows && rows.length > 0 && (
        <DataTable
          label="Lịch sử thiết lập"
          named
          filter={`${store?.id}|${of}`}
          groups={[...days].map(([day, list]) => ({
            key: day,
            title:
              day === today
                ? 'Hôm nay'
                : day === shiftDay(today, -1)
                  ? 'Hôm qua'
                  : `${weekday(day)}, ${formatDay(day)}`,
            rows: list,
            total: null,
          }))}
          columns={[
            { key: 'time', label: 'Giờ', fixed: true, cell: time },
            { key: 'what', label: 'Phần', fixed: true, cell: what },
            ...(several && !store ? [{ key: 'where', label: say('Cửa hàng'), cell: where }] : []),
            { key: 'who', label: 'Người đổi', cell: who },
            { key: 'how', label: 'Cách đổi', cell: how },
          ]}
          phone={(v) => (
            <div className="grid min-w-0 gap-1">
              {what(v)}
              <span className="flex min-w-0 items-center gap-3 text-sm">
                <span className="min-w-0 flex-1">{several && !store ? where(v) : who(v)}</span>
                {how(v)}
                {time(v)}
              </span>
            </div>
          )}
        />
      )}
      {rows && <OlderRows query={query} loaded={rows.length} />}
      {open && (
        <VersionDialog
          version={open}
          settings={settings}
          onClose={() => setOpen(undefined)}
          onRestore={() => {
            setRestoring(open)
            setOpen(undefined)
          }}
        />
      )}
      {restoring && (
        <RestoreDialog
          version={restoring}
          settings={settings}
          onClose={() => setRestoring(undefined)}
        />
      )}
    </>
  )
}

/** Người của đại lý mở quán từ mẫu không có tên trong quán. */
const actorOf = (v: ConfigVersionView) => v.actorName ?? say('Ngoài quán')

function VersionDialog(props: {
  version: ConfigVersionView
  settings: SettingView[]
  onClose: () => void
  onRestore: () => void
}) {
  const { version: v } = props
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words pr-8 leading-snug">
            {CONFIG_NAMES[v.part]}
          </DialogTitle>
        </DialogHeader>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
          <Meta icon={User} label="Người đổi">
            {actorOf(v)}
          </Meta>
          <span className="tabular-nums">{formatDateTime(v.changedAt)}</span>
          <Meta icon={Store} label="Nơi áp dụng">
            {v.storeName ?? say('Cả quán')}
          </Meta>
        </p>
        <ChangeList label="Đã đổi" rows={rowsOf(v, props.settings)} />
        <Button variant="secondary" onClick={props.onRestore}>
          <Undo2 aria-hidden />
          Trả về bản trước
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function RestoreDialog(props: {
  version: ConfigVersionView
  settings: SettingView[]
  onClose: () => void
}) {
  const { version: v, settings, onClose } = props
  const difference = useGetConfigDifference(v.id, { query: { gcTime: 0, staleTime: 0 } })
  // Một mã cho cả lần mở hộp: mất mạng rồi bấm lại cũng không trả về hai lần.
  const [id] = useState(() => crypto.randomUUID())
  const [without, setWithout] = useState<string[]>([])
  const d = difference.data
  const rows = d ? rowsOf(d, settings) : []
  const levels = v.part === 'LEVELS'
  const count = rows.filter((r) => !without.includes(r.key)).length
  const nothing = !!d && count === 0
  return (
    <ActionDialog
      title={`Trả về: ${CONFIG_NAMES[v.part]}`}
      description={say(
        `Áp cho ${v.storeName ? 'cửa hàng' : 'cả quán'} từ lúc bấm. Bill đang mở và giao dịch đã ghi không đổi.`,
      )}
      submitLabel={nothing ? 'Đóng' : levels && d ? `Trả về ${count} mức` : 'Trả về'}
      onClose={onClose}
      onSubmit={async () => {
        if (nothing) return undefined
        if (!d) return 'Chưa tải xong chỗ khác nhau. Đợi một chút rồi bấm lại.'
        if (d.problem) return PROBLEMS[d.problem]
        const { skipped } = await putConfigRestore(id, {
          versionId: v.id,
          stamp: d.stamp,
          keep: levels ? without : [],
        })
        toast.add({
          type: 'success',
          title: `Đã trả về: ${CONFIG_NAMES[v.part]}`,
          ...(skipped.length > 0 && { description: skippedText(skipped) }),
        })
        return undefined
      }}
    >
      {difference.isPending && <LoadingPage shape="rows" />}
      {difference.isError && !d && (
        <Problem>Chưa tải được chỗ khác nhau. Đóng hộp này rồi mở lại.</Problem>
      )}
      {d && rows.length === 0 && (
        <p className="text-muted-foreground">Đang dùng đúng bản này, không có gì để trả về.</p>
      )}
      {d && (
        <ChangeList
          label="Sẽ đổi"
          rows={rows}
          {...(levels && rows.length > 0 && { kept: { without, onChange: setWithout } })}
        />
      )}
      {v.part === 'WEB_SHOP' && d && rows.length > 0 && (
        <p className="text-muted-foreground text-sm">
          Công tắc nhận đơn, nhận đặt bàn và đường dẫn trang giữ như bây giờ.
        </p>
      )}
      {d?.problem && <Problem tone="attention">{PROBLEMS[d.problem]}</Problem>}
      {d && d.skipped.length > 0 && <Problem tone="attention">{skippedText(d.skipped)}</Problem>}
    </ActionDialog>
  )
}

const skippedText = (names: string[]) =>
  `Giữ như bây giờ vì nay không đặt được: ${names.map(levelName).join(', ')}.`

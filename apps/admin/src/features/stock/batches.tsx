import type { LucideIcon } from 'lucide-react'
import { CalendarClock, CalendarDays, CalendarOff, CalendarX, Plus } from 'lucide-react'
import { useState } from 'react'
import {
  putStockBatch,
  putStockBatchRemoval,
  type StockBatchView,
  type StockLevelView,
  type StoreView,
  useListStockBatches,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EditorSheet } from '@/components/editor-sheet'
import { EmptyState } from '@/components/empty-state'
import { FoodTile } from '@/components/food-tile'
import { FormSection } from '@/components/form-section'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { daysUntil, timeLeft } from '@/lib/expiry'
import { formatDay, searchKey } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { useSaving } from '@/lib/use-saving'
import { useRules } from '@/session/rules'
import { useExpiries } from './expiry-input'
import { QuantityList, useQuantityList } from './quantity-list'

/** Nhóm theo việc phải làm: bỏ, bán gấp, để ý, chưa cần lo. */
type GroupKey = 'PAST' | 'SOON' | 'NEXT' | 'LATER'
type Group = { key: GroupKey; label: string; icon: LucideIcon; to: number }
const lotOf = (b: StockBatchView) => (b.lot ? `, lô ${b.lot}` : '')
const groupsWith = (soon: number): Group[] => {
  // Mức sắp hết hạn cửa hàng tự đặt; nhóm "để ý" kéo dài thêm hơn ba tuần nữa.
  const next = soon < 30 ? 30 : soon + 30
  return [
    { key: 'PAST', label: 'Đã hết hạn', icon: CalendarX, to: -1 },
    { key: 'SOON', label: `Trong ${soon} ngày`, icon: CalendarClock, to: soon },
    { key: 'NEXT', label: `Trong ${next} ngày`, icon: CalendarDays, to: next },
    { key: 'LATER', label: 'Còn lâu', icon: CalendarDays, to: Number.POSITIVE_INFINITY },
  ]
}
export const needsAttention = (b: StockBatchView, soon: number) => daysUntil(b.expiresOn) <= soon

type Props = {
  store: StoreView
  /** Mở phiếu xuất cho đợt này. */
  onIssue: ((batch: StockBatchView) => void) | undefined
  onAdd: (() => void) | undefined
  /** Chủ và quản lý bỏ được đợt mà kệ không còn. */
  removes: boolean
}

export function Batches({ store, onIssue, onAdd, removes }: Props) {
  const batches = useListStockBatches(store.id)
  const { expirySoonDays: soon } = useRules(store.id)
  const GROUPS = groupsWith(soon)
  const groupOf = (b: StockBatchView) =>
    GROUPS.find((g) => daysUntil(b.expiresOn) <= g.to)?.key ?? 'LATER'
  const [find, setFind] = useState('')
  const [show, setShow] = useState<'ALL' | GroupKey>('ALL')
  const [removing, setRemoving] = useState<StockBatchView>()
  if (batches.isPending) return <LoadingPage shape="rows" />
  if (batches.isError && !batches.data) {
    return <LoadError error={batches.error} retry={() => void batches.refetch()} />
  }
  const all = batches.data
  if (all.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="Chưa ghi hạn cho hàng nào."
        action={
          onAdd && (
            <Button onClick={onAdd}>
              <Plus aria-hidden />
              Ghi hạn dùng
            </Button>
          )
        }
      />
    )
  }
  const shown = all.filter(
    (b) =>
      (show === 'ALL' || groupOf(b) === show) &&
      searchKey(`${b.name} ${b.lot ?? ''}`).includes(searchKey(find)),
  )
  const name = (b: StockBatchView) =>
    onIssue ? (
      <button type="button" className={ROW_LINK} title={b.name} onClick={() => onIssue(b)}>
        {b.name}
      </button>
    ) : (
      <span className="block truncate font-medium" title={b.name}>
        {b.name}
      </span>
    )
  const photo = (b: StockBatchView) => (
    <FoodTile kind="stock" name={b.name} photoId={b.photoId} quiet={daysUntil(b.expiresOn) < 0} />
  )
  const remove = (b: StockBatchView) => (
    <Tip label="Kệ không còn đợt này">
      <Button
        variant="ghost"
        size="icon"
        className="relative z-10"
        aria-label={`Bỏ đợt ${b.name}, hạn ${formatDay(b.expiresOn)}${lotOf(b)}`}
        onClick={() => setRemoving(b)}
      >
        <CalendarOff aria-hidden />
      </Button>
    </Tip>
  )
  const columns: Column<StockBatchView>[] = [
    {
      key: 'name',
      label: 'Hàng',
      sort: (b) => b.name,
      cell: (b) => (
        <span className="flex w-full max-w-[30rem] items-center gap-3">
          {photo(b)}
          {name(b)}
        </span>
      ),
    },
    {
      key: 'on',
      label: 'Hạn dùng',
      number: true,
      sort: (b) => Date.parse(b.expiresOn),
      cell: (b) => formatDay(b.expiresOn),
    },
    ...(all.some((b) => b.lot)
      ? [{ key: 'lot', label: 'Số lô', cell: (b: StockBatchView) => b.lot ?? '–' }]
      : []),
    { key: 'left', label: 'Thời gian', cell: (b) => <Left batch={b} soon={soon} /> },
    // Người đếm hàng không được API trả số.
    ...(all.some((b) => b.left != null)
      ? [
          {
            key: 'quantity',
            label: 'Ước còn',
            number: true,
            cell: (b: StockBatchView) => <Quantity batch={b} />,
          },
        ]
      : []),
    ...(removes ? [{ key: 'remove', label: 'Bỏ đợt', action: true, cell: remove }] : []),
  ]
  return (
    <>
      <ListToolbar
        total={all.length}
        search={{ label: 'Tìm hàng, số lô', value: find, onChange: setFind }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count: all.length },
          ...GROUPS.map(({ key, label, icon }) => ({
            key,
            label,
            icon,
            count: all.filter((b) => groupOf(b) === key).length,
          })),
        ]}
        filter={show}
        onFilter={setShow}
      />
      {shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      )}
      <DataTable
        filter={`${show}|${find}`}
        label="Hạn dùng"
        named
        columns={columns}
        groups={GROUPS.map(({ key, label, icon }) => ({
          key,
          title: label,
          icon,
          rows: shown.filter((b) => groupOf(b) === key),
        }))}
        phone={(b) => (
          <div className="flex items-center gap-3">
            {photo(b)}
            <span className="min-w-0 flex-1">
              {name(b)}
              <span className="block text-muted-foreground text-xs tabular-nums">
                {formatDay(b.expiresOn)}
                {b.lot && <span className="block truncate">Lô {b.lot}</span>}
              </span>
            </span>
            <span className="grid shrink-0 justify-items-end gap-1">
              <Quantity batch={b} />
              <Left batch={b} soon={soon} />
            </span>
            {removes && remove(b)}
          </div>
        )}
      />
      {removing && (
        <ActionDialog
          title={`Bỏ đợt ${removing.name}, hạn ${formatDay(removing.expiresOn)}${lotOf(removing)}?`}
          description="Dùng khi trên kệ không còn đợt này hoặc ghi nhầm ngày. Tồn kho không đổi."
          submitLabel="Bỏ đợt"
          onSubmit={async () => {
            await putStockBatchRemoval(store.id, removing.id)
            return undefined
          }}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </>
  )
}

const Quantity = ({ batch: b }: { batch: StockBatchView }) =>
  b.left != null && (
    <span className="whitespace-nowrap font-medium tabular-nums">
      {formatQuantity(b.left, b.unit)}
    </span>
  )

const Left = ({ batch: b, soon }: { batch: StockBatchView; soon: number }) =>
  needsAttention(b, soon) ? (
    <StatusPill tone="attention" icon={daysUntil(b.expiresOn) < 0 ? CalendarX : CalendarClock}>
      {timeLeft(b.expiresOn)}
    </StatusPill>
  ) : (
    <span className="whitespace-nowrap text-muted-foreground max-sm:text-xs">
      {timeLeft(b.expiresOn)}
    </span>
  )

/** Hạn của hàng đã nằm sẵn trong kho. Không đổi tồn. */
export function BatchEditor(props: {
  store: StoreView
  items: StockLevelView[]
  onClose: () => void
}) {
  const { store, onClose } = props
  const items = props.items.filter((i) => i.active && i.tracksExpiry)
  // Mỗi hàng một mã cho cả lần mở: bấm lại khi mất mạng không ghi thành hai đợt.
  const [ids] = useState(() => new Map(items.map((i) => [i.id, crypto.randomUUID()])))
  const list = useQuantityList({ items })
  const expiries = useExpiries(items)
  const { saving, problem, submit } = useSaving(async () => {
    const { lines, wrong } = list.read()
    if (wrong.length > 0) return `Xem lại số lượng: ${wrong.join(', ')}`
    if (lines.length === 0) return 'Nhập số lượng ít nhất một hàng'
    const { dated } = expiries.read(lines)
    const ready = dated.flatMap(({ expiresOn, ...l }) => (expiresOn ? [{ ...l, expiresOn }] : []))
    if (ready.length < dated.length) {
      const missing = dated.filter((l) => !l.expiresOn).map((l) => l.stockItemId)
      return `Xem lại hạn dùng: ${named(items, missing)}`
    }
    for (const line of ready) {
      await putStockBatch(store.id, ids.get(line.stockItemId) ?? '', line)
    }
    toast.add({ type: 'success', title: 'Đã ghi hạn dùng' })
    onClose()
    return undefined
  })
  return (
    <EditorSheet
      title="Ghi hạn dùng"
      description="Cho hàng đã có trong kho. Tồn không đổi."
      submitLabel="Ghi hạn dùng"
      dirty={list.dirty || expiries.dirty}
      saving={saving}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
    >
      <FormSection title="Số lượng cùng một hạn">
        <QuantityList list={list} below={expiries.field} />
      </FormSection>
    </EditorSheet>
  )
}

export const named = (items: { id: string; name: string }[], ids: string[]) =>
  items
    .filter((i) => ids.includes(i.id))
    .map((i) => i.name)
    .join(', ')

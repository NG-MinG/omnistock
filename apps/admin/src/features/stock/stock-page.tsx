import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CalendarClock,
  ChartNoAxesColumn,
  CircleCheck,
  CircleOff,
  CirclePause,
  ClipboardList,
  CookingPot,
  FileSpreadsheet,
  FileText,
  Package,
  PackageSearch,
  Plus,
  TrendingDown,
  TriangleAlert,
} from 'lucide-react'
import { useState } from 'react'
import {
  type StockBatchView,
  type StockDocumentViewKind,
  type StockLevelView,
  type StoreView,
  useListStock,
  useListStockBatches,
  useListStockTransfers,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { FoodTile } from '@/components/food-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { isManager } from '@/features/selling/labels'
import { searchKey } from '@/lib/format'
import { formatQuantity, packed } from '@/lib/quantity'
import { say, servesFood } from '@/lib/wording'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { does, useTenant } from '@/session/tenant'
import { BatchEditor, Batches, needsAttention } from './batches'
import { DocumentEditor } from './document-editor'
import { Documents } from './documents'
import { StockImportSheet } from './import-sheet'
import { StockItemEditor } from './item-editor'
import { LotSheet } from './lot-sheet'
import { Recipes } from './recipes'
import { Report } from './report'
import { StockCardSheet } from './stock-card'
import { TransferEditor } from './transfer-editor'
import { Transfers } from './transfers'

export type StockView = 'on-hand' | 'movements' | 'documents' | 'transfers' | 'expiry' | 'recipes'
type Props = {
  store: StoreView
  view: StockView
  onView: (view: StockView) => void
}

type Opened =
  | { kind: 'document'; document: StockDocumentViewKind; batch?: StockBatchView }
  | { kind: 'batch' }
  | { kind: 'transfer' }
  | { kind: 'lot' }
  | { kind: 'import' }
  | { kind: 'card'; item: StockLevelView }
  | { kind: 'item'; id: string; original: StockLevelView | null }

export function StockPage({ store, view, onView }: Props) {
  const tenant = useTenant()
  const { trade } = tenant
  const moves = does(tenant, 'OWNER', 'MANAGER', 'WAREHOUSE')
  const receives = can(tenant, 'STOCK_IN')
  const issues = can(tenant, 'STOCK_OUT')
  const views = can(tenant, 'STOCK_VIEW')
  const defines = can(tenant, 'RECIPE')
  const { expirySoonDays } = useRules(store.id)
  const stock = useListStock(store.id, { query: { refetchInterval: 30_000 } })
  const transfers = useListStockTransfers(store.id, undefined, {
    query: { enabled: moves, refetchInterval: 30_000 },
  })
  // Chưa hàng nào theo dõi hạn thì không có gì để hỏi.
  const dated = stock.data?.some((i) => i.tracksExpiry) ?? false
  const batches = useListStockBatches(store.id, {
    query: { enabled: dated, refetchInterval: 30_000 },
  })
  const [opened, setOpened] = useState<Opened | null>(null)
  const close = () => setOpened(null)
  if (stock.isPending) return <LoadingPage />
  if (stock.isError && !stock.data) {
    return <LoadError error={stock.error} retry={() => void stock.refetch()} />
  }
  // Quán một cửa hàng thì không có gì để chuyển.
  const destinations = transfers.data?.destinations ?? []
  const transfer =
    destinations.length > 0
      ? [
          {
            key: 'transfers' as const,
            label: 'Chuyển',
            icon: ArrowLeftRight,
            count: transfers.data?.transfers.filter((t) => t.canReceive).length ?? 0,
          },
        ]
      : []
  const expiry = dated
    ? [
        {
          key: 'expiry' as const,
          label: 'Hạn',
          icon: CalendarClock,
          count: batches.data?.filter((b) => needsAttention(b, expirySoonDays)).length ?? 0,
        },
      ]
    : []
  const tabs = [
    { key: 'on-hand' as const, label: 'Tồn', icon: Package },
    ...(views ? [{ key: 'movements' as const, label: 'Ra vào', icon: ChartNoAxesColumn }] : []),
    {
      key: 'documents' as const,
      label: views || can(tenant, 'PURCHASE') ? 'Phiếu' : 'Phiếu của tôi',
      icon: FileText,
    },
    ...transfer,
    ...expiry,
    ...(defines && (servesFood(trade) || view === 'recipes')
      ? [{ key: 'recipes' as const, label: 'Định lượng', icon: CookingPot }]
      : []),
  ]
  const shown = tabs.some((t) => t.key === view) ? view : 'on-hand'
  const note = dated && receives ? () => setOpened({ kind: 'batch' }) : undefined
  const usable = stock.data.some((i) => i.active)
  const start = (document: StockDocumentViewKind) => setOpened({ kind: 'document', document })
  const add = () => setOpened({ kind: 'item', id: crypto.randomUUID(), original: null })
  // Bảng Excel vừa thêm hàng vừa ghi số đếm đầu tiên.
  const importTable = defines && receives ? () => setOpened({ kind: 'import' }) : undefined
  return (
    <>
      <PageHeader
        title="Kho"
        hint={say(
          'Gửi món xuống bếp là tự trừ nguyên liệu theo định lượng. Kho chỉ ghi nhận, không chặn bán: số âm nghĩa là sổ thiếu phiếu nhập hoặc định lượng chưa đúng, cần kiểm kê lại. Vạch đứng trên thước là mức nhắc sắp hết.',
        )}
        action={
          usable && (
            <>
              {receives && (
                <Button variant={issues ? 'secondary' : 'default'} onClick={() => start('RECEIPT')}>
                  <ArrowDownToLine aria-hidden />
                  Nhập
                </Button>
              )}
              {issues && (
                <Button onClick={() => start('ISSUE')}>
                  <ArrowUpFromLine aria-hidden />
                  Xuất
                </Button>
              )}
              <MoreMenu
                items={[
                  ...(!receives
                    ? []
                    : [{ label: 'Kiểm kê', icon: ClipboardList, onClick: () => start('COUNT') }]),
                  ...(receives && destinations.length > 0
                    ? [
                        {
                          label: 'Chuyển kho',
                          icon: ArrowLeftRight,
                          onClick: () => setOpened({ kind: 'transfer' }),
                        },
                      ]
                    : []),
                  ...(note ? [{ label: 'Ghi hạn dùng', icon: CalendarClock, onClick: note }] : []),
                  ...(views && dated
                    ? [
                        {
                          label: 'Tra số lô',
                          icon: PackageSearch,
                          onClick: () => setOpened({ kind: 'lot' }),
                        },
                      ]
                    : []),
                  ...(defines
                    ? [{ label: say('Thêm nguyên liệu'), icon: Plus, onClick: add }]
                    : []),
                  ...(importTable
                    ? [
                        {
                          label: 'Nhập tồn từ Excel',
                          icon: FileSpreadsheet,
                          onClick: importTable,
                        },
                      ]
                    : []),
                ]}
              />
            </>
          )
        }
      />
      <TabsBar label="Phần của kho" tabs={tabs} current={shown} onChange={onView} />
      {shown === 'on-hand' && (
        <Levels
          items={stock.data}
          onAdd={defines ? add : undefined}
          onImport={importTable}
          onOpen={
            views
              ? (item) => setOpened({ kind: 'card', item })
              : defines
                ? (item) => setOpened({ kind: 'item', id: item.id, original: item })
                : undefined
          }
        />
      )}
      {shown === 'movements' && <Report store={store} />}
      {shown === 'documents' && <Documents store={store} />}
      {shown === 'transfers' && <Transfers store={store} items={stock.data} />}
      {shown === 'expiry' && (
        <Batches
          store={store}
          removes={issues && isManager(tenant.role)}
          onAdd={note}
          onIssue={
            issues
              ? (batch) => setOpened({ kind: 'document', document: 'ISSUE', batch })
              : undefined
          }
        />
      )}
      {shown === 'recipes' && <Recipes stock={stock.data} />}
      {opened?.kind === 'document' && (
        <DocumentEditor
          store={store}
          kind={opened.document}
          items={stock.data}
          onClose={close}
          {...(opened.batch && { batch: opened.batch })}
        />
      )}
      {opened?.kind === 'batch' && <BatchEditor store={store} items={stock.data} onClose={close} />}
      {opened?.kind === 'lot' && <LotSheet onClose={close} />}
      {opened?.kind === 'import' && (
        <StockImportSheet store={store} items={stock.data} onClose={close} />
      )}
      {opened?.kind === 'transfer' && (
        <TransferEditor
          store={store}
          items={stock.data}
          destinations={destinations}
          onClose={close}
        />
      )}
      {opened?.kind === 'card' && (
        <StockCardSheet
          store={store}
          item={opened.item}
          {...(defines && {
            onEdit: () => setOpened({ kind: 'item', id: opened.item.id, original: opened.item }),
          })}
          onClose={close}
        />
      )}
      {opened?.kind === 'item' && (
        <StockItemEditor
          key={opened.id}
          store={store}
          id={opened.id}
          original={opened.original}
          onClose={close}
          {...(!opened.original && { onAgain: add })}
        />
      )}
    </>
  )
}

type Show = 'ALL' | StockLevelView['state']
/** Việc cần làm trước đứng trước. */
const STATES = [
  { key: 'OUT', label: 'Hết', icon: CircleOff },
  { key: 'LOW', label: 'Sắp hết', icon: TrendingDown },
  { key: 'OK', label: 'Còn', icon: CircleCheck },
] as const

function Levels(props: {
  items: StockLevelView[]
  onAdd: (() => void) | undefined
  onImport: (() => void) | undefined
  onOpen: ((item: StockLevelView) => void) | undefined
}) {
  const { items, onAdd, onImport, onOpen } = props
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title={
          onAdd ? say('Chưa theo dõi nguyên liệu nào.') : say('Chủ quán chưa thêm nguyên liệu nào.')
        }
        {...(onAdd && {
          detail: 'Bắt đầu từ vài thứ đắt tiền như thịt bò, tôm, bia. Không cần nhập hết.',
          action: (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={onAdd}>
                <Plus aria-hidden />
                {say('Thêm nguyên liệu')}
              </Button>
              {onImport && (
                <Button variant="secondary" onClick={onImport}>
                  <FileSpreadsheet aria-hidden />
                  Nhập tồn từ Excel
                </Button>
              )}
            </div>
          ),
        })}
      />
    )
  }
  const count = (state: Show) => items.filter((i) => i.active && i.state === state).length
  const shown = items.filter(
    (i) =>
      searchKey(i.name).includes(searchKey(find)) &&
      (show === 'ALL' || (i.active && i.state === show)),
  )
  const name = (item: StockLevelView) =>
    onOpen ? (
      <button type="button" className={ROW_LINK} title={item.name} onClick={() => onOpen(item)}>
        {item.name}
      </button>
    ) : (
      <span className="truncate font-medium" title={item.name}>
        {item.name}
      </span>
    )
  // Người giữ kho không được API trả số tồn, nên các cột số vắng hẳn.
  const counted = items.some((i) => i.onHand != null)
  const columns: Column<StockLevelView>[] = [
    {
      key: 'name',
      label: say('Nguyên liệu'),
      sort: (i) => i.name,
      cell: (i) => (
        <span className="flex w-full max-w-[30rem] items-center gap-3">
          <Photo item={i} />
          {name(i)}
          <Negative item={i} />
        </span>
      ),
    },
    ...(counted
      ? ([
          {
            key: 'gauge',
            label: 'So với mức nhắc',
            cell: (i) => (
              <span className="block w-36">
                <Gauge item={i} />
              </span>
            ),
          },
          {
            key: 'lowAt',
            label: 'Mức nhắc',
            number: true,
            extra: true,
            cell: (i) => (
              <span className="text-muted-foreground">
                {i.lowAt > 0 ? formatQuantity(i.lowAt, i.unit) : '–'}
              </span>
            ),
          },
          { key: 'onHand', label: 'Tồn', number: true, cell: (i) => <OnHand item={i} /> },
        ] satisfies Column<StockLevelView>[])
      : []),
  ]
  return (
    <>
      <ListToolbar
        total={items.length}
        search={{ label: say('Tìm nguyên liệu'), value: find, onChange: setFind }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count: items.length },
          ...STATES.map((state) => ({ ...state, count: count(state.key) })),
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
        label="Tồn kho"
        named
        columns={columns}
        groups={[
          ...STATES.map(({ key, label, icon }) => ({
            key,
            title: label,
            icon,
            rows: shown.filter((i) => i.active && i.state === key),
          })),
          {
            key: 'OFF',
            title: 'Ngừng dùng',
            icon: CirclePause,
            rows: shown.filter((i) => !i.active),
          },
        ]}
        phone={(i) => (
          <div className="flex items-center gap-3">
            <Photo item={i} />
            <span className="grid min-w-0 flex-1 gap-1.5">
              {name(i)}
              <Gauge item={i} />
            </span>
            <span className="grid shrink-0 justify-items-end gap-1">
              <OnHand item={i} />
              <Negative item={i} />
            </span>
          </div>
        )}
      />
    </>
  )
}

const Photo = ({ item }: { item: StockLevelView }) => (
  <FoodTile
    kind="stock"
    name={item.name}
    photoId={item.photoId}
    quiet={!item.active || item.state === 'OUT'}
  />
)

const OnHand = ({ item }: { item: StockLevelView }) => {
  if (item.onHand == null) return null
  const boxes = packed(item.onHand, item.unit, item.packs)
  return (
    <span
      className={`whitespace-nowrap font-medium tabular-nums ${item.active ? '' : 'text-muted-foreground'}`}
    >
      {formatQuantity(item.onHand, item.unit)}
      {boxes && <span className="block font-normal text-muted-foreground text-xs">{boxes}</span>}
    </span>
  )
}

/** Thước dài gấp ba mức nhắc; vạch đứng là mức nhắc, nên vạch lộ ra là phải nhập thêm. */
function Gauge({ item }: { item: StockLevelView }) {
  if (item.onHand == null || !item.active || item.lowAt <= 0) return null
  const full = Math.min(1, Math.max(0, item.onHand / (item.lowAt * 3)))
  return (
    <span
      title={`Nhắc khi còn dưới ${formatQuantity(item.lowAt, item.unit)}`}
      className="relative block h-1.5 rounded-full bg-secondary"
    >
      <span
        className={`absolute inset-y-0 left-0 rounded-full ${item.state === 'OK' ? 'bg-primary' : 'bg-warn-ink'}`}
        style={{ width: `${full * 100}%` }}
      />
      <span className="absolute -inset-y-0.5 left-1/3 w-0.5 rounded-full bg-foreground/50" />
    </span>
  )
}

/** Tên nhóm đã nói hết hay còn; riêng số âm là sổ sai, phải nói thêm. */
const Negative = ({ item }: { item: StockLevelView }) =>
  item.active &&
  (item.onHand ?? 0) < 0 && (
    <StatusPill tone="attention" icon={TriangleAlert}>
      Âm sổ
    </StatusPill>
  )

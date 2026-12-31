import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CircleOff, CirclePercent, Tags } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import {
  type ItemView,
  putChannelListings,
  putChannelPrice,
  putStoreChannelListings,
  putStoreChannelPrice,
  type StoreView,
  useGetMenu,
  useGetStoreMenu,
  useListChannelListings,
  useListChannelPrices,
  useListStoreChannelPrices,
  useListStores,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { ActionDialog } from '@/components/action-dialog'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { FoodTile, tileKind } from '@/components/food-tile'
import { LabeledField } from '@/components/labeled-field'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoneyInput } from '@/components/money-input'
import { MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { withTickets } from '@/features/selling/buffet'
import { atShop, channelOf, channelsFor, type SalesChannel } from '@/lib/channels'
import { errorText } from '@/lib/form'
import { formatVnd, searchKey } from '@/lib/format'
import { say, servesFood } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { raised } from './raised'

type Row = {
  id: string
  item: Pick<ItemView, 'name' | 'photoId' | 'goods'>
  categoryId: string
  /** Có bán ở kênh đang xem. */
  listed: boolean
  /** Một nhóm tùy chọn bắt buộc không đủ thứ để chọn ở kênh này. */
  lacksOptions: boolean
  /** Số cửa hàng đặt khác mức chung. */
  differing: number
  /** Giá riêng đang đặt ở phạm vi này. */
  price: number | undefined
  /** Giá tại quán, để so và để tính tăng cả loạt. */
  usual: number
  /** Giá kênh đang bán khi không đặt giá riêng. */
  follows: number
}
/** Phạm vi đang xem: mọi cửa hàng, hay chỉ cửa hàng đang chọn. */
type Scope = {
  picker: Select | undefined
  /** Tên của `usual`. */
  usualLabel: string
  clear: string
  explain: (row: Row, channel: string) => string
  put: (item: string, channel: SalesChannel, price: number | null) => Promise<unknown>
  list: (itemIds: string[], channel: SalesChannel, listed: boolean) => Promise<unknown>
}
type Select = NonNullable<ComponentProps<typeof ListToolbar>['selects']>[number]
type Show = 'ALL' | 'ON' | 'OFF' | 'OWN'
const IS: Record<Show, (r: Row) => boolean> = {
  ALL: () => true,
  ON: (r) => r.listed,
  OFF: (r) => !r.listed,
  OWN: (r) => r.price !== undefined,
}

/**
 * Món nào bán ở kênh nào, giá bao nhiêu: đặt chung mọi cửa hàng, hoặc riêng cửa hàng đang chọn.
 * Người phụ trách vài cửa hàng chỉ đặt được cho cửa hàng của mình.
 */
export function ChannelGoods({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const food = servesFood(tenant.trade)
  const own = can(tenant, 'STORE_PRICE')
  const [channel, setChannel] = useState<SalesChannel>(food ? 'GRABFOOD' : 'SHOPEE')
  const [here, setHere] = useState(false)
  const stores = useListStores()
  const shared = useListChannelPrices({ query: { enabled: can(tenant, 'MENU') } })
  if (shared.isLoading || stores.isPending) return <LoadingPage shape="rows" />
  const onlyHere =
    !can(tenant, 'MENU') || (shared.error instanceof ApiError && shared.error.status === 403)
  const props = {
    channel,
    onChannel: setChannel,
    ...(own &&
      (onlyHere || (stores.data?.length ?? 0) > 1) && {
        picker: {
          label: 'Áp cho',
          value: here || onlyHere ? 'here' : 'all',
          options: [
            ...(onlyHere ? [] : [{ key: 'all', label: say('Mọi cửa hàng') }]),
            { key: 'here', label: say('Cửa hàng này') },
          ],
          onChange: (next: string) => setHere(next === 'here'),
        },
      }),
  }
  return here || onlyHere ? <HerePrices store={store} {...props} /> : <SharedPrices {...props} />
}

type ViewProps = {
  channel: SalesChannel
  onChannel: (channel: SalesChannel) => void
  picker?: Select
}

function SharedPrices({ channel, onChannel, picker }: ViewProps) {
  const menu = useGetMenu()
  const prices = useListChannelPrices()
  const listings = useListChannelListings()
  const failed = [menu, prices, listings].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!menu.data || !prices.data || !listings.data) return <LoadingPage shape="rows" />
  const listing = new Map(
    listings.data.filter((l) => l.channel === channel).map((l) => [l.itemId, l]),
  )
  const own = new Map(
    prices.data.filter((p) => p.channel === channel).map((p) => [p.itemId, p.price]),
  )
  const off: SalesChannel[] = channel === 'QR' ? ['QR', 'DIRECT'] : [channel]
  const lacking = new Set(
    menu.data.optionGroups
      .filter(
        (g) =>
          g.options.filter((o) => !o.notSoldOn.some((c) => off.includes(c))).length < g.minSelect,
      )
      .map((g) => g.id),
  )
  const rows = menu.data.items
    .filter((i) => i.active)
    .map((item) => ({
      id: item.id,
      item,
      categoryId: item.categoryId,
      listed: listing.get(item.id)?.listed ?? true,
      lacksOptions: item.optionGroupIds.some((id) => lacking.has(id)),
      differing: listing.get(item.id)?.differing ?? 0,
      price: own.get(item.id),
      usual: item.price,
      follows: item.price,
    }))
  const scope: Scope = {
    picker,
    usualLabel: 'Giá chung',
    clear: 'Theo giá chung',
    explain: (row, label) =>
      `Giá chung là ${formatVnd(row.usual)}. Bỏ trống thì ${label} bán theo giá của từng cửa hàng.`,
    put: (item, on, price) => putChannelPrice(item, on, { price }),
    list: (itemIds, on, listed) => putChannelListings({ itemIds, channels: [on], listed }),
  }
  return <GoodsTable categories={menu.data.categories} {...{ rows, scope, channel, onChannel }} />
}

function HerePrices({ store, channel, onChannel, picker }: ViewProps & { store: StoreView }) {
  const menu = useGetStoreMenu(store.id)
  const prices = useListStoreChannelPrices(store.id)
  const failed = [menu, prices].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!menu.data || !prices.data) return <LoadingPage shape="rows" />
  const set = new Map(prices.data.filter((p) => p.channel === channel).map((p) => [p.itemId, p]))
  const { categories } = withTickets(menu.data)
  const rows = categories
    .flatMap((c) => c.items.map((item) => ({ item, categoryId: c.id })))
    .map(({ item, categoryId }) => ({
      id: item.id,
      item,
      categoryId,
      listed: !item.notSoldOn.includes(channel),
      lacksOptions: item.lacksOptionsOn.includes(channel),
      differing: 0,
      price: set.get(item.id)?.price ?? undefined,
      usual: item.usualPrice,
      follows: set.get(item.id)?.sharedPrice ?? item.usualPrice,
    }))
  const scope: Scope = {
    picker,
    usualLabel: 'Giá tại quán',
    clear: 'Bỏ giá riêng',
    explain: (row, label) =>
      `Chỉ áp cho ${store.name}. Bỏ trống thì ${label} bán ${formatVnd(row.follows)}.`,
    put: (item, on, price) => putStoreChannelPrice(store.id, item, on, { price }),
    list: (itemIds, on, listed) =>
      putStoreChannelListings(store.id, { itemIds, channels: [on], listed }),
  }
  return <GoodsTable categories={categories} {...{ rows, scope, channel, onChannel }} />
}

type TableProps = ViewProps & {
  rows: Row[]
  categories: { id: string; name: string }[]
  scope: Scope
}
/** Đổi mức bán của cả loạt: những món nào, thành có bán hay không. */
type Batch = { rows: Row[]; listed: boolean }

function GoodsTable({ rows, categories, scope, channel, onChannel }: TableProps) {
  const food = servesFood(useTenant().trade)
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [editing, setEditing] = useState<Row | 'all' | null>(null)
  const [batch, setBatch] = useState<Batch | null>(null)
  // Giá tại quán sửa ở thực đơn, nên ở đây chỉ còn chọn bán hay không.
  const priced = !atShop(channel)
  if (rows.length === 0) {
    return <EmptyState icon={Tags} title={say('Thực đơn chưa có món nào.')} />
  }
  const key = searchKey(find.trim())
  const shown = rows.filter((r) => IS[show](r) && searchKey(r.item.name).includes(key))
  const { label } = channelOf(channel)
  const columns: Column<Row>[] = [
    {
      key: 'name',
      label: say('Món'),
      sort: (r) => r.item.name,
      cell: (r) => <Name row={r} {...(priced && { onOpen: () => setEditing(r) })} />,
    },
    {
      key: 'shared',
      label: scope.usualLabel,
      number: true,
      sort: (r) => r.usual,
      cell: (r) => formatVnd(r.usual),
    },
    ...(priced
      ? [
          {
            key: 'price',
            label: `Giá trên ${label}`,
            number: true,
            sort: (r: Row) => r.price ?? r.follows,
            cell: (r: Row) => <Price row={r} />,
          },
        ]
      : []),
    {
      key: 'listed',
      label: 'Bán',
      number: true,
      sort: (r) => (r.listed ? 0 : 1),
      cell: (r) => <ListedSwitch {...{ row: r, scope, channel }} />,
    },
  ]
  const groups = categories.map((c) => {
    const inside = shown.filter((r) => r.categoryId === c.id)
    const listed = !inside.some((r) => r.listed)
    return {
      key: c.id,
      title: c.name,
      rows: inside,
      action: (
        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          aria-label={`${listed ? 'Bán' : 'Ngừng bán'} cả nhóm ${c.name}`}
          onClick={() => setBatch({ rows: inside, listed })}
        >
          {listed ? 'Bán cả nhóm' : 'Ngừng bán cả nhóm'}
        </Button>
      ),
    }
  })
  return (
    <>
      <ListToolbar
        total={rows.length}
        search={{ label: say('Tìm món'), value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['ON', 'Đang bán'],
            ['OFF', 'Không bán'],
            ...(priced ? [['OWN', 'Giá riêng'] as const] : []),
          ] as const
        ).map(([k, name]) => ({ key: k, label: name, count: rows.filter(IS[k]).length }))}
        filter={show}
        onFilter={setShow}
        selects={[
          ...(scope.picker ? [scope.picker] : []),
          {
            label: 'Kênh',
            value: channel,
            options: channelsFor(food).map((c) => ({
              key: c.value,
              label: c.label,
              icon: c.icon,
              mark: c.mark,
              logo: c.logo,
            })),
            onChange: (next) => {
              if (atShop(next as SalesChannel) && show === 'OWN') setShow('ALL')
              onChannel(next as SalesChannel)
            },
          },
        ]}
        action={
          shown.length > 0 && (
            <MoreMenu
              items={[
                {
                  label: 'Bán tất cả',
                  icon: CircleCheck,
                  onClick: () => setBatch({ rows: shown, listed: true }),
                },
                {
                  label: 'Ngừng bán tất cả',
                  icon: CircleOff,
                  onClick: () => setBatch({ rows: shown, listed: false }),
                },
                ...(priced
                  ? [
                      {
                        label: 'Tăng giá cả loạt',
                        icon: CirclePercent,
                        onClick: () => setEditing('all'),
                      },
                    ]
                  : []),
              ]}
            />
          )
        }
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
          filter={`${channel}|${show}|${find}`}
          label={`Hàng bán: ${label}`}
          named
          columns={columns}
          groups={groups}
          phone={(r) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <Name row={r} {...(priced && { onOpen: () => setEditing(r) })} />
              </span>
              <span className="grid shrink-0 justify-items-end tabular-nums">
                {priced ? <Price row={r} /> : formatVnd(r.usual)}
                {r.price !== undefined && (
                  <span className="text-muted-foreground text-xs">
                    {scope.usualLabel.toLowerCase()} {formatVnd(r.usual)}
                  </span>
                )}
              </span>
              <ListedSwitch {...{ row: r, scope, channel }} />
            </div>
          )}
        />
      )}
      {batch && <ListDialog {...{ scope, channel, batch }} onClose={() => setBatch(null)} />}
      {editing === 'all' ? (
        <RaiseDialog
          scope={scope}
          channel={channel}
          rows={shown}
          onClose={() => setEditing(null)}
        />
      ) : (
        editing && (
          <PriceDialog
            scope={scope}
            channel={channel}
            row={editing}
            onClose={() => setEditing(null)}
          />
        )
      )}
    </>
  )
}

const LACKS = 'Chưa bán được: tùy chọn bắt buộc đã tắt ở kênh này'

const Name = ({
  row: { item, differing, lacksOptions },
  onOpen,
}: {
  row: Row
  onOpen?: () => void
}) => (
  <span className="flex max-w-96 items-center gap-2.5">
    <FoodTile size="sm" kind={tileKind(item.goods)} name={item.name} photoId={item.photoId} />
    <span className="grid min-w-0">
      {onOpen ? (
        <button type="button" className={ROW_LINK} title={item.name} onClick={onOpen}>
          {item.name}
        </button>
      ) : (
        <span className="truncate font-medium" title={item.name}>
          {item.name}
        </span>
      )}
      {lacksOptions && (
        <span className="truncate text-warn-ink text-xs" title={LACKS}>
          {LACKS}
        </span>
      )}
      {differing > 0 && (
        <span className="truncate text-muted-foreground text-xs">
          {differing} cửa hàng đặt khác
        </span>
      )}
    </span>
  </span>
)

const Price = ({ row: { follows, price, listed } }: { row: Row }) =>
  price === undefined || !listed ? (
    <span className="text-muted-foreground">{formatVnd(price ?? follows)}</span>
  ) : (
    <span className="font-medium">{formatVnd(price)}</span>
  )

/** Đổi ngay trên màn hình vì đảo lại được; máy chủ từ chối thì trả về như cũ và báo. */
function ListedSwitch({ row, scope, channel }: { row: Row; scope: Scope; channel: SalesChannel }) {
  const queries = useQueryClient()
  const list = useMutation({
    mutationFn: (listed: boolean) => scope.list([row.id], channel, listed),
    onError: (error) =>
      toast.add({ type: 'error', title: 'Chưa đổi được', description: errorText(error) }),
    onSettled: () => queries.invalidateQueries(),
  })
  return (
    <span className="relative z-10 inline-flex shrink-0 align-middle">
      <Switch
        aria-label={`Bán ${row.item.name}: ${channelOf(channel).label}`}
        checked={list.isPending ? list.variables : row.listed}
        onCheckedChange={(listed) => list.mutate(listed)}
      />
    </span>
  )
}

/** Máy chủ nhận tối đa ngần này món một lần. */
const MOST = 500

function ListDialog({ scope, channel, batch, onClose }: DialogProps & { batch: Batch }) {
  const { label } = channelOf(channel)
  const { listed } = batch
  const changing = batch.rows.filter((r) => r.listed !== listed).map((r) => r.id)
  const what = say(`${changing.length} món`)
  const title = `${listed ? 'Bán' : 'Ngừng bán'} ${what}: ${label}`
  return (
    <ActionDialog
      title={title}
      description={
        changing.length === 0
          ? 'Các hàng đang hiện đã đúng như vậy.'
          : listed
            ? 'Có hiệu lực ngay, giá đã đặt vẫn giữ.'
            : 'Kênh khác không đổi. Đơn đã ghi không đổi.'
      }
      submitLabel={changing.length === 0 ? 'Đóng' : `${listed ? 'Bán' : 'Ngừng bán'} ${what}`}
      onClose={onClose}
      onSubmit={async () => {
        for (let i = 0; i < changing.length; i += MOST) {
          await scope.list(changing.slice(i, i + MOST), channel, listed)
        }
        return undefined
      }}
    />
  )
}

type DialogProps = { scope: Scope; channel: SalesChannel; onClose: () => void }

function PriceDialog({ scope, channel, row, onClose }: DialogProps & { row: Row }) {
  const { label } = channelOf(channel)
  const [price, setPrice] = useState<number | null>(row.price ?? null)
  return (
    <ActionDialog
      title={row.item.name}
      description={scope.explain(row, label)}
      submitLabel={price === null ? scope.clear : `Đặt giá ${formatVnd(price)}`}
      onClose={onClose}
      onSubmit={async () => {
        await scope.put(row.id, channel, price)
        return undefined
      }}
    >
      <LabeledField label={`Giá trên ${label}`}>
        {(c) => (
          <MoneyInput
            {...c}
            placeholder={formatVnd(row.follows).replace(/\D+$/, '')}
            step={1000}
            value={price}
            onChange={setPrice}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

/** Cộng thêm phần trăm vào giá tại quán để bù phí sàn. Lặp lại được vì mỗi món là một lần đặt giá. */
function RaiseDialog({ scope, channel, rows, onClose }: DialogProps & { rows: Row[] }) {
  const { label } = channelOf(channel)
  const [percent, setPercent] = useState('20')
  const by = /^\d{1,3}$/.test(percent) ? Number(percent) : null
  const sample = rows[0]
  const count = say(`${rows.length} món`)
  return (
    <ActionDialog
      title={`Tăng giá trên ${label}`}
      description={say(
        `Tính từ ${scope.usualLabel.toLowerCase()}, làm tròn lên hàng nghìn. Ghi đè giá ${label} đang có của ${count} đang hiện.`,
      )}
      submitLabel={say(`Đặt giá ${count}`)}
      onClose={onClose}
      onSubmit={async () => {
        if (by === null || by > 200) return 'Phần tăng từ 0 tới 200%'
        for (const r of rows) {
          await scope.put(r.id, channel, raised(r.usual, by))
        }
        toast.add({ type: 'success', title: `Đã đặt giá ${label} cho ${count}` })
        return undefined
      }}
    >
      <LabeledField label="Tăng thêm">
        {(c) => (
          <UnitInput
            {...c}
            unit="%"
            max={200}
            step={5}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
          />
        )}
      </LabeledField>
      {sample && by !== null && (
        <p role="status" className="flex justify-between gap-3 rounded-lg bg-tint px-3 py-2">
          <span className="min-w-0 truncate">{sample.item.name}</span>
          <span className="shrink-0 tabular-nums">
            {formatVnd(sample.usual)} →{' '}
            <span className="font-medium">{formatVnd(raised(sample.usual, by))}</span>
          </span>
        </p>
      )}
    </ActionDialog>
  )
}

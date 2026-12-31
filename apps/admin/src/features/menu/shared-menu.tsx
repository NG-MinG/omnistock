import {
  Barcode,
  ChefHat,
  CirclePause,
  Clock,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  List,
  type LucideIcon,
  Package,
  Pencil,
  Plus,
  Scissors,
  Shirt,
  SlidersHorizontal,
  Soup,
} from 'lucide-react'
import { useState } from 'react'
import {
  type BuffetPlanView,
  type CategoryView,
  type ItemView,
  type Menu,
  type OptionGroupView,
  type ProductView,
  useGetMenu,
  useListBuffetPlans,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { FoodTile, tileKind } from '@/components/food-tile'
import { NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage, Message } from '@/components/page-states'
import { Paged, PagedGroups } from '@/components/pager'
import { RowAction } from '@/components/row-action'
import { StatusPill } from '@/components/status-pill'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ViewSwitch } from '@/components/view-switch'
import { formatVnd, partsLabel, searchKey } from '@/lib/format'
import { hoursLabel } from '@/lib/hours'
import { itemIcon } from '@/lib/item-icon'
import { perUnit } from '@/lib/measure'
import { useStored } from '@/lib/use-stored'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { BuffetPlanEditor } from './buffet-plan-editor'
import { BuffetPlans } from './buffet-plans'
import { CategoryEditor } from './category-editor'
import { type Entry, entriesOf } from './goods'
import { ImportSheet } from './import-sheet'
import { ItemEditor } from './item-editor'
import { LabelSheet } from './label-sheet'
import type { MenuView } from './menu-page'
import { MenuToolbar } from './menu-toolbar'
import { OptionGroupEditor } from './option-group-editor'
import { ProductEditor } from './product-editor'
import { useFind } from './use-find'

export type Editing =
  | {
      kind: 'item'
      id: string
      original: ItemView | null
      categoryId?: string
      asGoods?: boolean
      asService?: boolean
      asCombo?: boolean
    }
  | { kind: 'product'; id: string; original: ProductView | null; categoryId?: string }
  | { kind: 'labels'; id: string; original: null }
  | { kind: 'import'; id: string; original: null }
  | { kind: 'category'; id: string; original: CategoryView | null }
  | { kind: 'group'; id: string; original: OptionGroupView | null }
  | { kind: 'plan'; id: string; original: BuffetPlanView | null }

export function SharedMenu(view: MenuView) {
  const menu = useGetMenu()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [look, setLook] = useStored('thuc-don', 'list', isLook)
  const optionsShown = view.search.view === 'options'
  const plansShown = view.search.view === 'buffets'
  const plans = useListBuffetPlans({ query: { enabled: plansShown } })
  const { find, filter, onFilter, clear, inputKey } = useFind(view)
  // Sinh mã một lần khi mở phiếu, để gửi lại không tạo bản trùng.
  const create = (
    kind: Editing['kind'],
    categoryId?: string,
    as: { asGoods?: boolean; asService?: boolean; asCombo?: boolean } = {},
  ) =>
    setEditing({
      kind,
      ...as,
      id: crypto.randomUUID(),
      original: null,
      ...(categoryId && { categoryId }),
    } as Editing)

  const tenant = useTenant()
  if (menu.isPending) return <LoadingPage />
  if (menu.isError && !menu.data) {
    return menu.error instanceof ApiError && menu.error.status === 403 ? (
      <Message
        title={say('Thực đơn chung do người phụ trách mọi cửa hàng sửa')}
        detail={say(
          'Bạn vẫn đặt được giá riêng và báo hết món: chọn cửa hàng của bạn ở ô cạnh tên quán.',
        )}
      />
    ) : (
      <LoadError error={menu.error} retry={() => void menu.refetch()} />
    )
  }

  const { categories, items, optionGroups } = menu.data
  const entries = entriesOf(menu.data)
  const here = categories.find((c) => c.id === filter)?.id
  // Nút chính mở đúng thứ ngành này thêm nhiều nhất; hai thứ còn lại nằm trong "…".
  const main =
    tenant.line === 'SERVICES' ? 'service' : tenant.line === 'FASHION' ? 'product' : 'item'
  const adding = {
    item: {
      label: tenant.trade === 'RETAIL' && main !== 'item' ? 'Thêm hàng một loại' : say('Thêm món'),
      icon: Package,
      onClick: () => create('item', here),
    },
    service: {
      label: 'Thêm dịch vụ',
      icon: Scissors,
      onClick: () => create('item', here, { asService: true }),
    },
    product: {
      label: 'Thêm hàng nhiều cỡ, màu',
      icon: Shirt,
      onClick: () => create('product', here),
    },
  }

  return (
    <>
      <PageHeader
        title={say('Thực đơn')}
        hint={say('Giá và món ở đây dùng cho mọi cửa hàng, trừ nơi có giá riêng.')}
        action={
          plansShown ? (
            categories.length > 0 && (
              <Button onClick={() => create('plan')}>
                <Plus aria-hidden />
                Thêm loại vé
              </Button>
            )
          ) : optionsShown ? (
            <Button onClick={() => create('group')}>
              <Plus aria-hidden />
              Thêm nhóm tùy chọn
            </Button>
          ) : categories.length === 0 ? (
            <Button onClick={() => create('category')}>
              <FolderPlus aria-hidden />
              {say('Thêm nhóm món')}
            </Button>
          ) : (
            <>
              <Button onClick={adding[main].onClick}>
                <Plus aria-hidden />
                {main === 'product' ? 'Thêm hàng' : adding[main].label}
              </Button>
              <MoreMenu
                items={[
                  ...(items.length > 0
                    ? [
                        {
                          label: 'Thêm combo',
                          icon: Soup,
                          onClick: () => create('item', here, { asCombo: true }),
                        },
                      ]
                    : []),
                  ...(tenant.trade === 'RETAIL'
                    ? []
                    : [
                        {
                          label: 'Thêm hàng hóa',
                          icon: Package,
                          onClick: () => create('item', here, { asGoods: true }),
                        },
                      ]),
                  ...(main !== 'item' ? [adding.item] : []),
                  ...(main !== 'product' ? [adding.product] : []),
                  ...(main !== 'service' && tenant.trade !== 'FOOD' ? [adding.service] : []),
                  {
                    label: say('Thêm nhóm món'),
                    icon: FolderPlus,
                    onClick: () => create('category'),
                  },
                  {
                    label: 'Nhập từ Excel',
                    icon: FileSpreadsheet,
                    onClick: () => create('import'),
                  },
                  ...(items.some((i) => i.goods?.barcodes.length)
                    ? [
                        {
                          label: 'In tem mã vạch',
                          icon: Barcode,
                          onClick: () => create('labels'),
                        },
                      ]
                    : []),
                ]}
              />
            </>
          )
        }
      />
      <MenuToolbar
        key={inputKey}
        {...view}
        shared
        total={
          plansShown
            ? (plans.data?.length ?? 0)
            : optionsShown
              ? optionGroups.length
              : entries.length
        }
        filter={filter}
        onFilter={onFilter}
        {...(!view.search.view && {
          action: <ViewSwitch label="Cách xem" views={LOOKS} current={look} onChange={setLook} />,
          filters: [
            { key: 'all', label: 'Tất cả', count: entries.length },
            ...categories.map((c) => ({
              key: c.id,
              label: c.name,
              count: entries.filter((i) => i.categoryId === c.id).length,
            })),
            {
              key: 'inactive',
              label: 'Ngừng bán',
              icon: CirclePause,
              count: entries.filter((i) => !i.active).length,
            },
          ],
        })}
      />
      {plansShown ? (
        plans.data ? (
          <BuffetPlans
            plans={plans.data.filter((p) => searchKey(p.name).includes(find))}
            searching={!!find}
            categories={categories}
            onClear={clear}
            onEdit={(p) => setEditing({ kind: 'plan', id: p.id, original: p })}
          />
        ) : plans.isError ? (
          <LoadError error={plans.error} retry={() => void plans.refetch()} />
        ) : (
          <LoadingPage shape="rows" />
        )
      ) : optionsShown ? (
        <OptionGroups
          groups={optionGroups.filter((g) => searchKey(g.name).includes(find))}
          searching={!!find}
          items={items}
          onClear={clear}
          onEdit={(g) => setEditing({ kind: 'group', id: g.id, original: g })}
        />
      ) : (
        <Items
          menu={menu.data}
          entries={entries}
          find={find}
          filter={filter}
          look={look}
          onClear={clear}
          onEdit={setEditing}
          onImport={() => create('import')}
        />
      )}
      {editing?.kind === 'item' && (
        <ItemEditor
          key={editing.id}
          {...editing}
          menu={menu.data}
          onClose={() => setEditing(null)}
          {...(!editing.original && {
            onAgain: (group: string) =>
              create('item', group, {
                asGoods: !!editing.asGoods,
                asService: !!editing.asService,
                asCombo: !!editing.asCombo,
              }),
          })}
        />
      )}
      {editing?.kind === 'product' && (
        <ProductEditor
          key={editing.id}
          {...editing}
          menu={menu.data}
          onClose={() => setEditing(null)}
          {...(!editing.original && { onAgain: (group: string) => create('product', group) })}
        />
      )}
      {editing?.kind === 'labels' && (
        <LabelSheet menu={menu.data} onClose={() => setEditing(null)} />
      )}
      {editing?.kind === 'import' && (
        <ImportSheet menu={menu.data} onClose={() => setEditing(null)} />
      )}
      {editing?.kind === 'category' && (
        <CategoryEditor {...editing} menu={menu.data} onClose={() => setEditing(null)} />
      )}
      {editing?.kind === 'plan' && (
        <BuffetPlanEditor {...editing} categories={categories} onClose={() => setEditing(null)} />
      )}
      {editing?.kind === 'group' && (
        <OptionGroupEditor {...editing} onClose={() => setEditing(null)} />
      )}
    </>
  )
}

const kindOf = (e: Entry) => (e.product ? 'stock' : tileKind(e.item.goods))

type Look = 'list' | 'photos'
const isLook = (v: string): v is Look => v === 'list' || v === 'photos'
const LOOKS = [
  { key: 'list', label: 'Danh sách', icon: List },
  { key: 'photos', label: 'Lưới ảnh', icon: LayoutGrid },
] satisfies { key: Look; label: string; icon: LucideIcon }[]

function Items(props: {
  menu: Menu
  entries: Entry[]
  find: string
  filter: string
  look: Look
  onClear: () => void
  onEdit: (editing: Editing) => void
  onImport: () => void
}) {
  const { menu, entries, find, filter, onEdit } = props
  const all = !find && filter === 'all'
  if (menu.categories.length === 0) {
    return (
      <EmptyState
        icon={itemIcon()}
        title={say('Thực đơn còn trống.')}
        detail={say('Thêm nhóm món trước, ví dụ “Cà phê” hay “Món chính”, rồi thêm món vào nhóm.')}
        action={
          <Button variant="secondary" onClick={props.onImport}>
            <FileSpreadsheet aria-hidden />
            Nhập từ Excel
          </Button>
        }
      />
    )
  }
  const sections = menu.categories
    .map((category) => ({
      category,
      items: entries.filter(
        (i) =>
          i.categoryId === category.id &&
          (searchKey(i.name).includes(find) || i.codes.some((c) => searchKey(c) === find)) &&
          (filter === 'all' || (filter === 'inactive' ? !i.active : i.categoryId === filter)),
      ),
    }))
    .filter((s) => all || s.items.length > 0 || (!find && s.category.id === filter))
  if (sections.length === 0) return <NothingFound onClear={props.onClear} />

  const open = (e: Entry) =>
    onEdit(
      e.product
        ? { kind: 'product', id: e.id, original: e.product }
        : { kind: 'item', id: e.id, original: e.item },
    )
  const link = (e: Entry) => (
    <button type="button" className={ROW_LINK} title={e.name} onClick={() => open(e)}>
      {e.name}
    </button>
  )
  const nameOf = new Map(menu.items.map((i) => [i.id, i.name]))
  const about = (e: Entry) => {
    if (e.product) return `${e.product.variants.filter((v) => v.active).length} loại`
    const parts = e.item.parts ?? []
    return parts.length > 0
      ? partsLabel(parts.map((p) => ({ ...p, name: nameOf.get(p.itemId) ?? '?' })))
      : e.item.description
  }
  if (props.look === 'photos') {
    return (
      <PagedGroups
        groups={sections.map(({ category, items }) => ({ category, rows: items }))}
        label={say('món')}
        filter={`${filter}|${find}`}
      >
        {(groups) =>
          groups
            .filter((g) => g.rows.length > 0)
            .map(({ category, rows }) => (
              <section key={category.id} aria-label={category.name} className="pt-5">
                <h2 className="display break-words pb-2.5 text-sm">{category.name}</h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]">
                  {rows.map((e) => (
                    <PhotoCard key={e.id} entry={e} onOpen={() => open(e)} />
                  ))}
                </ul>
              </section>
            ))
        }
      </PagedGroups>
    )
  }
  const photo = (e: Entry) => (
    <FoodTile kind={kindOf(e)} name={e.name} photoId={e.photoId} quiet={!e.active} />
  )
  const columns: Column<Entry>[] = [
    {
      key: 'name',
      label: 'Tên',
      sort: (e) => e.name,
      cell: (e) => (
        <span className="flex w-full max-w-[34rem] items-center gap-3">
          {photo(e)}
          <span className="grid min-w-0">
            {link(e)}
            <span className="truncate text-muted-foreground text-xs">{about(e)}</span>
          </span>
        </span>
      ),
    },
    ...(entries.some((e) => e.codes.length > 0)
      ? [
          {
            key: 'code',
            label: 'Mã vạch',
            extra: true,
            cell: (e: Entry) => (
              <span className="text-muted-foreground tabular-nums">
                {e.codes[0]}
                {e.codes.length > 1 && ` +${e.codes.length - 1}`}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'state',
      label: 'Trạng thái',
      sort: (e) => (e.active ? 0 : 1),
      cell: (e) =>
        e.active ? (
          <span className="text-muted-foreground">Đang bán</span>
        ) : (
          <StatusPill tone="plain">Ngừng bán</StatusPill>
        ),
    },
    { key: 'price', label: 'Giá', number: true, sort: (e) => e.price, cell: price },
  ]
  return (
    <DataTable
      filter={`${filter}|${find}`}
      label={say('Món trong thực đơn')}
      named
      columns={columns}
      groups={sections.map(({ category, items }) => ({
        key: category.id,
        title: category.name,
        rows: items,
        empty: say('Chưa có món.'),
        badge: (
          <>
            {category.hours && (
              <span className="font-normal text-muted-foreground">
                <Meta icon={Clock} label="Giờ bán">
                  {hoursLabel(category.hours)}
                </Meta>
              </span>
            )}
            {category.station && (
              <span className="font-normal text-muted-foreground">
                <Meta icon={ChefHat} label="Nơi làm">
                  {category.station}
                </Meta>
              </span>
            )}
            {category.ticketOnly && <Badge variant="secondary">Chỉ bán kèm vé</Badge>}
            {!category.active && <Badge variant="secondary">Đang ẩn</Badge>}
          </>
        ),
        action: (
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            aria-label={`Sửa nhóm ${category.name}`}
            title="Sửa nhóm"
            onClick={() => onEdit({ kind: 'category', id: category.id, original: category })}
          >
            <Pencil aria-hidden />
          </Button>
        ),
      }))}
      phone={(e) => (
        <div className="flex items-center gap-3">
          {photo(e)}
          <span className="grid min-w-0 flex-1">
            {link(e)}
            <span className="truncate text-muted-foreground text-xs">{about(e) || e.codes[0]}</span>
          </span>
          <span className="grid shrink-0 justify-items-end gap-1">
            {price(e)}
            {!e.active && <StatusPill tone="plain">Ngừng bán</StatusPill>}
          </span>
        </div>
      )}
    />
  )
}

function PhotoCard({ entry: e, onOpen }: { entry: Entry; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        title={e.name}
        onClick={onOpen}
        className="group flex h-full w-full flex-col overflow-hidden rounded-tile bg-card text-left outline-none transition-shadow duration-200 lift-1 hover:lift-2 focus-visible:ring-3 focus-visible:ring-ring"
      >
        <span className="relative block aspect-4/3 w-full overflow-hidden">
          <FoodTile
            kind={kindOf(e)}
            name={e.name}
            photoId={e.photoId}
            quiet={!e.active}
            box="size-full transition-[scale] duration-500 ease-out group-hover:scale-105"
          />
          {!e.active && (
            <span className="absolute top-2 left-2">
              <StatusPill tone="plain">Ngừng bán</StatusPill>
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col justify-between gap-1 p-3">
          <span className="line-clamp-2 break-words font-normal">{e.name}</span>
          <span>{price(e)}</span>
        </span>
      </button>
    </li>
  )
}

const price = (e: Entry) => (
  <span className="whitespace-nowrap font-medium tabular-nums">
    {e.upwards && <span className="font-normal text-muted-foreground">từ </span>}
    {formatVnd(e.price)}
    {e.measure && <span className="font-normal text-muted-foreground">{perUnit(e.measure)}</span>}
  </span>
)

function OptionGroups(props: {
  groups: OptionGroupView[]
  searching: boolean
  items: ItemView[]
  onClear: () => void
  onEdit: (group: OptionGroupView) => void
}) {
  if (props.groups.length === 0) {
    return props.searching ? (
      <NothingFound onClear={props.onClear} />
    ) : (
      <EmptyState
        icon={SlidersHorizontal}
        title="Chưa có nhóm tùy chọn."
        detail={say('Ví dụ “Cỡ ly” hay “Topping”: tạo một lần, dùng cho nhiều món.')}
      />
    )
  }
  return (
    <Paged rows={props.groups} label="nhóm tùy chọn">
      {(rows) => (
        <ul className="rows border-b">
          {rows.map((group) => {
            const used = props.items.filter((i) => i.optionGroupIds.includes(group.id)).length
            return (
              <li key={group.id}>
                <button
                  type="button"
                  className="group pad flex w-full items-center gap-4 py-3.5 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
                  onClick={() => props.onEdit(group)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="display break-words text-sm">{group.name}</span>
                      <span className="text-muted-foreground">
                        {selectionRule(group)} · {used}
                        {say(' món dùng')}
                      </span>
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {group.options.map((o) => (
                        <span
                          key={o.id}
                          className="min-w-0 break-words rounded-paper bg-secondary px-2 py-0.5"
                        >
                          {o.name}
                        </span>
                      ))}
                    </span>
                  </span>
                  <RowAction icon={Pencil}>Sửa</RowAction>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Paged>
  )
}

export function selectionRule({ minSelect, maxSelect }: { minSelect: number; maxSelect: number }) {
  if (minSelect === maxSelect) return `Phải chọn ${minSelect}`
  return minSelect === 0 ? `Chọn tối đa ${maxSelect}` : `Phải chọn ${minSelect}–${maxSelect}`
}

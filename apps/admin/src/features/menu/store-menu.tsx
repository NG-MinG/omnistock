import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleOff, EyeOff, Pencil, Tag, Undo2 } from 'lucide-react'
import { type ComponentProps, type ReactNode, useState } from 'react'
import {
  getGetStoreMenuQueryKey,
  type Item,
  putItemSoldOut,
  putOptionSoldOut,
  putOptionWithheld,
  type StoreMenu,
  type StoreView,
  useGetStoreMenu,
} from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { FoodTile, tileKind } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { NothingFound } from '@/components/list-toolbar'
import { type MoreItem, MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PagedGroups } from '@/components/pager'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/components/ui/toast'
import { errorText } from '@/lib/form'
import { formatVnd, searchKey } from '@/lib/format'
import { hoursLabel } from '@/lib/hours'
import { itemIcon } from '@/lib/item-icon'
import { perUnit } from '@/lib/measure'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { editsStorePrices, useTenant } from '@/session/tenant'
import type { MenuView } from './menu-page'
import { MenuToolbar } from './menu-toolbar'
import { selectionRule } from './shared-menu'
import { StorePriceDialog } from './store-price-dialog'
import { useFind } from './use-find'

type Props = MenuView & { store: StoreView }

/** Sổ kho không đủ cho một phần, trong khi nhân viên chưa báo hết (docs/specs/INV-9). */
const SHORT = 'Kho báo hết với khách'

export function StoreMenuView({ store, ...view }: Props) {
  const tenant = useTenant()
  const maySetPrice = editsStorePrices(tenant)
  const mayReport = can(tenant, 'SOLD_OUT') && !tenant.supportUntil
  const menu = useGetStoreMenu(store.id)
  const report = useSoldOut(store.id)
  const withhold = useAction()
  const { find, filter, onFilter, clear, inputKey } = useFind(view)
  const [pricing, setPricing] = useState<Item | null>(null)
  if (menu.isPending) return <LoadingPage />
  if (menu.isError && !menu.data) {
    return <LoadError error={menu.error} retry={() => void menu.refetch()} />
  }

  const matches = (name: string) => searchKey(name).includes(find)
  const { categories, optionGroups } = menu.data
  const items = categories.flatMap((c) => c.items)
  const kept = (item: Item, categoryId: string) =>
    filter === 'all' ||
    (filter === 'sold-out'
      ? item.soldOut || item.shortOfStock
      : filter === 'own-price'
        ? item.hasStorePrice
        : filter === categoryId)
  const shown =
    view.search.view === 'options'
      ? optionGroups
          .map((g) => ({ ...g, options: g.options.filter((o) => matches(o.name)) }))
          .filter((g) => g.options.length > 0)
          .map((g) => ({
            id: g.id,
            title: g.name,
            note: selectionRule(g),
            rows: g.options.map((o) => (
              <Row
                key={o.id}
                name={o.name}
                soldOut={o.soldOut || o.withheld}
                note={
                  o.withheld
                    ? 'Không bán tại cửa hàng này'
                    : o.shortOfStock && !o.soldOut
                      ? SHORT
                      : undefined
                }
                {...(maySetPrice && {
                  more: {
                    label: o.withheld ? 'Bán lại ở đây' : 'Không bán ở đây',
                    icon: o.withheld ? Undo2 : EyeOff,
                    onClick: () =>
                      void withhold.run('Chưa đổi được', () =>
                        putOptionWithheld(store.id, o.id, { withheld: !o.withheld }),
                      ),
                  },
                })}
                {...(!o.withheld &&
                  mayReport && {
                    onReport: (soldOut: boolean) =>
                      report.mutate({ kind: 'option', id: o.id, soldOut }),
                  })}
              >
                <span className="tabular-nums">+{formatVnd(o.price)}</span>
              </Row>
            )),
          }))
      : categories
          .map((c) => ({ ...c, items: c.items.filter((i) => matches(i.name) && kept(i, c.id)) }))
          .filter((c) => c.items.length > 0)
          .map((c) => ({
            id: c.id,
            title: c.name,
            note: c.tickets
              ? 'Vé buffet'
              : c.ticketOnly
                ? 'Chỉ bán kèm vé'
                : c.hours
                  ? `Khách gọi được ${hoursLabel(c.hours)}`
                  : undefined,
            rows: c.items.map((item) => (
              <Row
                key={item.id}
                name={item.name}
                photo={item.photoId ?? null}
                kind={c.tickets ? 'ticket' : tileKind(item.goods)}
                soldOut={item.soldOut}
                note={
                  item.soldOutByOptions
                    ? 'Hết vì tùy chọn bắt buộc đã hết'
                    : item.soldOutPart
                      ? `Hết vì ${item.soldOutPart} không còn`
                      : item.notSoldOn.includes('DIRECT')
                        ? 'Không bán tại cửa hàng này'
                        : item.lacksOptionsOn.includes('DIRECT')
                          ? 'Không bán được: thiếu tùy chọn bắt buộc'
                          : item.shortOfStock && !item.soldOut
                            ? SHORT
                            : item.schedule
                              ? `Giá thường ${formatVnd(item.usualPrice)}, ${item.schedule}`
                              : item.hasStorePrice
                                ? `Giá chung ${formatVnd(item.sharedPrice)}`
                                : undefined
                }
                {...(mayReport &&
                  !item.soldOutByOptions &&
                  !item.soldOutPart && {
                    onReport: (soldOut: boolean) =>
                      report.mutate({ kind: 'item', id: item.id, soldOut }),
                  })}
              >
                <Price item={item} {...(maySetPrice && { onEdit: () => setPricing(item) })} />
              </Row>
            )),
          }))

  return (
    <>
      <PageHeader
        title={say('Thực đơn')}
        hint={say(
          'Gạt công tắc để báo hết món, khách và nhân viên thấy ngay. Bấm giá để đặt giá riêng cho cửa hàng này.',
        )}
      />
      <MenuToolbar
        key={inputKey}
        {...view}
        total={view.search.view === 'options' ? optionGroups.length : items.length}
        filter={filter}
        onFilter={onFilter}
        {...(view.search.view !== 'options' && {
          filters: [
            { key: 'all', label: 'Tất cả', count: items.length },
            {
              key: 'sold-out',
              label: 'Đang hết',
              icon: CircleOff,
              count: items.filter((i) => i.soldOut || i.shortOfStock).length,
            },
            {
              key: 'own-price',
              label: 'Giá riêng',
              icon: Tag,
              count: items.filter((i) => i.hasStorePrice).length,
            },
            ...categories.map((c) => ({ key: c.id, label: c.name, count: c.items.length })),
          ],
        })}
      />
      {shown.length > 0 ? (
        <PagedGroups
          groups={shown}
          label={say('thực đơn')}
          filter={`${filter}|${find}|${view.search.view ?? ''}`}
        >
          {(groups) =>
            groups.map((g) => (
              <Section key={g.id} id={g.id} title={g.title} note={g.note}>
                {g.rows}
              </Section>
            ))
          }
        </PagedGroups>
      ) : find || filter !== 'all' ? (
        <NothingFound onClear={clear} />
      ) : (
        <EmptyState
          icon={itemIcon()}
          title={view.search.view ? 'Chưa có tùy chọn nào.' : say('Chưa có món nào đang bán.')}
        />
      )}
      {pricing && (
        <StorePriceDialog store={store} item={pricing} onClose={() => setPricing(null)} />
      )}
    </>
  )
}

function Section(props: {
  id: string
  title: string
  note: string | undefined
  children: ReactNode
}) {
  return (
    <section aria-labelledby={props.id} className="pt-5 pb-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 pb-2">
        <h2 id={props.id} className="break-words display text-sm">
          {props.title}
        </h2>
        {props.note && <span className="text-muted-foreground">{props.note}</span>}
      </div>
      <ul className="grid grid-cols-1 gap-x-10 xl:grid-cols-2">{props.children}</ul>
    </section>
  )
}

function Row(props: {
  name: string
  /** Là món thì có hình; tùy chọn thì không truyền. */
  photo?: string | null
  kind?: ComponentProps<typeof FoodTile>['kind']
  soldOut: boolean
  note?: string | undefined
  onReport?: (soldOut: boolean) => void
  more?: MoreItem
  children: ReactNode
}) {
  const { name, soldOut, onReport } = props
  return (
    <li
      className={`flex min-h-15 items-center gap-3 border-t py-2 ${soldOut ? 'text-muted-foreground' : ''}`}
    >
      {props.photo !== undefined && (
        <FoodTile kind={props.kind ?? 'dish'} name={name} photoId={props.photo} quiet={soldOut} />
      )}
      <span className="min-w-0 flex-1">
        <ItemName className="font-normal" name={name} />
        {props.note && (
          <span className="line-clamp-2 text-muted-foreground text-xs">{props.note}</span>
        )}
      </span>
      {soldOut && !onReport && !props.more && <StatusPill tone="gone">Hết</StatusPill>}
      <span className="shrink-0 text-right">{props.children}</span>
      <span className="flex shrink-0 items-center justify-end">
        {onReport ? (
          <Switch
            aria-label={`Còn ${name}`}
            checked={!soldOut}
            onCheckedChange={(available) => onReport(!available)}
          />
        ) : (
          !soldOut && <span className="sr-only">Còn</span>
        )}
      </span>
      {props.more && <MoreMenu items={[props.more]} label={`Việc khác với ${name}`} />}
    </li>
  )
}

function Price({ item, onEdit }: { item: Item; onEdit?: () => void }) {
  const amount = (
    <span className="whitespace-nowrap font-medium tabular-nums">
      {formatVnd(item.price)}
      {perUnit(item.measure)}
    </span>
  )
  return onEdit ? (
    <Button variant="secondary" className="px-3" onClick={onEdit}>
      <span className="sr-only">Đổi giá {item.name}: </span>
      {amount}
      <Pencil aria-hidden className="text-muted-foreground max-md:hidden" />
    </Button>
  ) : (
    amount
  )
}

type Report = { kind: 'item' | 'option'; id: string; soldOut: boolean }

/** Đổi ngay trên màn hình vì đảo lại được; máy chủ từ chối thì trả về như cũ và báo. */
function useSoldOut(storeId: string) {
  const queries = useQueryClient()
  const key = getGetStoreMenuQueryKey(storeId)
  return useMutation({
    mutationKey: key,
    mutationFn: ({ kind, id, soldOut }: Report) =>
      (kind === 'item' ? putItemSoldOut : putOptionSoldOut)(storeId, id, { soldOut }),
    onMutate: async (change) => {
      await queries.cancelQueries({ queryKey: key })
      queries.setQueryData<StoreMenu>(key, (menu) => menu && applySoldOut(menu, change))
    },
    onError: (error, change) => {
      queries.setQueryData<StoreMenu>(
        key,
        (menu) => menu && applySoldOut(menu, { ...change, soldOut: !change.soldOut }),
      )
      toast.add({ type: 'error', title: 'Chưa báo được', description: errorText(error) })
    },
    // Còn lần bấm khác đang gửi thì chờ lần cuối, để màn hình không nhảy qua lại.
    onSettled: () =>
      queries.isMutating({ mutationKey: key }) === 1
        ? queries.invalidateQueries({ queryKey: key })
        : undefined,
  })
}

export function applySoldOut(menu: StoreMenu, { kind, id, soldOut }: Report): StoreMenu {
  const mark = <T extends { id: string; soldOut: boolean }>(list: T[]) =>
    list.map((entry) => (entry.id === id ? { ...entry, soldOut } : entry))
  return kind === 'item'
    ? { ...menu, categories: menu.categories.map((c) => ({ ...c, items: mark(c.items) })) }
    : { ...menu, optionGroups: menu.optionGroups.map((g) => ({ ...g, options: mark(g.options) })) }
}

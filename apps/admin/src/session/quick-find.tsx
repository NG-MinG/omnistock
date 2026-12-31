import { Autocomplete } from '@base-ui/react/autocomplete'
import { Dialog } from '@base-ui/react/dialog'
import { useNavigate } from '@tanstack/react-router'
import { type LucideIcon, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useGetFloor, useListOpenOrders, useListSettings, useListStores } from '@/api/generated/api'
import { DialogOverlay } from '@/components/ui/dialog'
import {
  fullLabel,
  MONEY,
  PART,
  type PartKey,
  partLabel,
  partOf,
  usableIn,
} from '@/features/settings/parts'
import { searchKey, shortElapsed } from '@/lib/format'
import { ORDER_KIND } from '@/lib/order-kind'
import { say, servesFood } from '@/lib/wording'
import { isShared, type Page } from './pages'
import { can } from './rights'
import { useMyPages } from './rules'
import { usePlaces } from './setting-map'
import { useTenant } from './tenant'

type Hit = {
  id: string
  label: string
  note?: string
  /** Tìm theo chữ này thay cho tên và ghi chú; đã bỏ dấu. */
  text?: string
  icon: LucideIcon
  go: () => void
}
const SETTINGS = '/shops/$tenantId/settings'
type HitGroup = { value: string; items: Hit[] }

/** Gõ vài chữ để tới bất kỳ mục, đơn hay bàn nào. Mở bằng nút hoặc Ctrl/⌘ K. */
export function QuickFind({ storeId }: { storeId: string | undefined }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
      e.preventDefault()
      setOpen((now) => !now)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-keyshortcuts="Control+K Meta+K"
        className="flex h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 text-muted-foreground md:min-w-0 md:flex-1 md:shrink outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring md:h-10 md:max-w-md md:bg-secondary"
      >
        <Search aria-hidden className="size-5 md:size-4.5" />
        <span className="min-w-0 flex-1 truncate text-left max-md:sr-only">Tìm nhanh</span>
        <kbd
          aria-hidden
          className="rounded-sm bg-card px-1.5 py-0.5 font-normal font-sans text-xs max-lg:hidden"
        >
          {/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'}
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <DialogOverlay />
        <Dialog.Popup
          aria-label="Tìm nhanh"
          className="fixed top-[12dvh] left-1/2 z-50 flex max-h-[70dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col overflow-hidden rounded-float bg-popover lift-3 outline-none transition-[opacity,scale] duration-200 ease-out starting:scale-98 starting:opacity-0 data-ending-style:opacity-0"
        >
          <Finder storeId={storeId} onDone={() => setOpen(false)} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Finder({ storeId, onDone }: { storeId: string | undefined; onDone: () => void }) {
  const [typed, setTyped] = useState('')
  const hits = useHits(storeId)
  const settings = useSettingHits(storeId)
  // Chưa gõ gì thì không bày cả trăm thiết lập ra.
  const groups = typed.trim().length < 2 ? hits : [...hits, ...settings]
  return (
    <Autocomplete.Root
      open
      inline
      items={groups}
      onValueChange={setTyped}
      autoHighlight="always"
      keepHighlight
      itemToStringValue={(hit: Hit) => hit.label}
      filter={(hit: Hit, typed: string) =>
        (hit.text ?? searchKey(`${hit.label} ${hit.note ?? ''}`)).includes(searchKey(typed))
      }
    >
      <div className="flex items-center gap-3 border-b px-4">
        <Search aria-hidden className="size-5 shrink-0 text-muted-foreground" />
        <Autocomplete.Input
          aria-label="Tìm mục, đơn, bàn, thiết lập"
          placeholder="Tìm mục, đơn, bàn, thiết lập"
          className="h-14 min-w-0 flex-1 bg-transparent text-base md:text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <Autocomplete.Empty className="px-4 py-8 text-center text-muted-foreground empty:hidden">
        Không có gì khớp.
      </Autocomplete.Empty>
      <Autocomplete.List className="overflow-y-auto overscroll-contain p-2 empty:hidden">
        {(group: HitGroup) => (
          <Autocomplete.Group key={group.value} items={group.items} className="pb-1">
            <Autocomplete.GroupLabel className="px-3 pt-2 pb-1 text-muted-foreground text-xs">
              {group.value}
            </Autocomplete.GroupLabel>
            <Autocomplete.Collection>
              {(hit: Hit) => (
                <Autocomplete.Item
                  key={hit.id}
                  value={hit}
                  onClick={() => {
                    onDone()
                    hit.go()
                  }}
                  className="flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-lg px-3 outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <hit.icon aria-hidden className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate font-normal">{hit.label}</span>
                  {hit.note && (
                    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                      {hit.note}
                    </span>
                  )}
                </Autocomplete.Item>
              )}
            </Autocomplete.Collection>
          </Autocomplete.Group>
        )}
      </Autocomplete.List>
    </Autocomplete.Root>
  )
}

/** Mọi thứ chỉnh được: mức ở Thiết lập, rồi thứ nằm ở màn khác (docs/specs/TEN-15). */
function useSettingHits(chosen: string | undefined): HitGroup[] {
  const tenant = useTenant()
  const navigate = useNavigate()
  const mine = useMyPages(chosen).some((p) => p.to === SETTINGS)
  const levels = useListSettings({ query: { enabled: mine } }).data ?? []
  const places = usePlaces(chosen)
  const food = servesFood(tenant.trade)
  const toPart = (part: PartKey, label: string, id: string): Hit => ({
    id,
    label,
    note: partLabel(part, food),
    text: searchKey(label),
    icon: PART[part].icon,
    go: () =>
      void navigate({ to: SETTINGS, params: { tenantId: tenant.id }, search: { part: part } }),
  })
  const items = [
    ...(mine
      ? [
          ...usableIn(levels, food, '').map((s) => toPart(partOf(s), fullLabel(s.name), s.name)),
          ...Object.entries(MONEY)
            .filter(([key]) => food || key !== 'service')
            .map(([key, label]) => toPart('money', label, key)),
          toPart('reasons', say('Lý do hủy món, giảm giá, trả hàng'), 'reasons'),
        ]
      : []),
    ...places.map(
      ({ key, label, page, icon, text, open }): Hit => ({
        id: `o-${key}`,
        label,
        note: page,
        text,
        icon,
        go: open,
      }),
    ),
  ]
  return [{ value: 'Thiết lập', items }]
}

/** Chỉ gọi khi hộp đang mở. Vai trò không thấy đơn hay bàn thì không hỏi máy chủ. */
function useHits(chosen: string | undefined): HitGroup[] {
  const tenant = useTenant()
  const navigate = useNavigate()
  const stores = useListStores()
  const storeId = chosen ?? stores.data?.[0]?.id ?? ''
  const pages = useMyPages(storeId)
  const sells = pages.some((p) => p.to === '/shops/$tenantId/orders')
  const query = { query: { enabled: sells && storeId !== '' } }
  const orders = useListOpenOrders(storeId, query)
  const floor = useGetFloor(storeId, query)
  const params = { tenantId: tenant.id }
  const search = storeId ? { store: storeId } : {}

  const toPage = (page: Page): Hit => ({
    id: page.to,
    label: page.label,
    note: page.group,
    icon: page.icon,
    go: () =>
      void navigate({
        to: page.to,
        params,
        search: isShared(page.to) ? {} : search,
      }),
  })
  const groups: HitGroup[] = [
    {
      value: 'Việc làm ngay',
      items:
        sells && can(tenant, 'ORDER')
          ? [
              {
                id: 'mang-di',
                label: 'Bán mang đi',
                icon: ShoppingBag,
                go: () => void navigate({ to: '/shops/$tenantId/takeaway', params, search }),
              },
            ]
          : [],
    },
    { value: 'Đi tới', items: pages.map(toPage) },
    {
      value: 'Đơn đang bán',
      items: (orders.data ?? []).map((o) => ({
        id: o.id,
        label: o.label,
        note: `#${o.number}`,
        icon: ORDER_KIND[o.kind].icon,
        go: () =>
          void navigate({
            to: '/shops/$tenantId/orders/$orderId',
            params: { ...params, orderId: o.id },
            search,
          }),
      })),
    },
    {
      value: 'Bàn có khách',
      items: (floor.data ?? []).flatMap((t) =>
        t.sessionId
          ? [
              {
                id: t.id,
                label: t.name,
                ...(t.openedAt && { note: shortElapsed(t.openedAt) }),
                icon: UtensilsCrossed,
                go: () =>
                  void navigate({
                    to: '/shops/$tenantId/tables/$sessionId',
                    params: { ...params, sessionId: t.sessionId ?? '' },
                    search,
                  }),
              },
            ]
          : [],
      ),
    },
  ]
  return groups.filter((g) => g.items.length > 0)
}

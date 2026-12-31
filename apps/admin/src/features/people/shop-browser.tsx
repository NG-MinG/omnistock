import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowDownUp, ChevronRight, LayoutGrid, Lock } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import type { MyTenant } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { NothingFound, SearchBox } from '@/components/list-toolbar'
import { SelectMenu } from '@/components/select-menu'
import { ShopLogo } from '@/components/shop-logo'
import { StatusPill } from '@/components/status-pill'
import { formatDigits } from '@/lib/format'
import { recentShops } from '@/lib/recent-shops'
import { useStored } from '@/lib/use-stored'
import { type FoundShop, findShops } from '@/session/find-shops'
import { roleName } from '@/session/tenant'
import {
  EVERY,
  fieldName,
  fieldOf,
  fieldsOf,
  isSort,
  SORTS,
  type Sort,
  sortShops,
} from './shop-order'

/** Vừa một hàng ở mọi cỡ màn hình. */
const RECENT = 3

/** Trang chọn cửa hàng: lĩnh vực ở thanh bên, cửa hàng vừa mở, rồi mọi cửa hàng với tìm và sắp xếp. */
export function ShopBrowser({ tenants, action }: { tenants: MyTenant[]; action: ReactNode }) {
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const [field, setField] = useState(EVERY)
  const [sort, setSort] = useStored<Sort>('sap-xep-quan', 'name', isSort)
  const [visits] = useState(recentShops)
  const fields = useMemo(() => fieldsOf(tenants), [tenants])
  const found = useMemo(() => {
    // Tìm trên mọi cửa hàng rồi mới lọc, để cửa hàng trùng tên ở lĩnh vực khác vẫn có mã phân biệt.
    const matched = findShops(sortShops(tenants, sort, visits), typed)
    return field === EVERY ? matched : matched.filter((t) => fieldOf(t) === field)
  }, [tenants, typed, field, sort, visits])
  const narrowed = !!typed.trim() || field !== EVERY
  const recent =
    narrowed || tenants.length <= RECENT
      ? []
      : visits.flatMap((id) => found.find((t) => t.id === id) ?? []).slice(0, RECENT)
  const byField = fields.length > 2
  // Ai cũng cùng một vai trò thì cột đó không nói thêm gì.
  const roles = new Set(tenants.filter((t) => t.kind !== 'PARTNER').map(roleName)).size > 1
  const groups =
    sort === 'field'
      ? fields.slice(1).map((f) => ({
          key: f.key,
          title: f.label,
          ...(f.icon && { icon: f.icon }),
          rows: found.filter((t) => fieldOf(t) === f.key),
        }))
      : [{ key: 'all', title: 'Cửa hàng', rows: found }]
  const columns: Column<FoundShop>[] = [
    {
      key: 'name',
      label: 'Cửa hàng',
      fixed: true,
      cell: (t) => (
        <span className="flex items-center gap-3.5">
          <ShopLogo tenant={t} className="size-9 rounded-paper text-base" />
          <span className="min-w-0">
            <Name shop={t} />
            {t.code && <Code>{t.code}</Code>}
          </span>
        </span>
      ),
    },
    { key: 'field', label: 'Lĩnh vực', cell: (t) => <Quiet>{fieldName(t)}</Quiet> },
    ...(roles
      ? [{ key: 'role', label: 'Vai trò', cell: (t: FoundShop) => <Quiet>{roleName(t)}</Quiet> }]
      : []),
    {
      key: 'open',
      label: 'Trạng thái',
      action: true,
      cell: (t) => (
        <span className="flex items-center justify-end gap-3">
          <State shop={t} />
          <Arrow />
        </span>
      ),
    },
  ]
  return (
    <div className={byField ? 'lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]' : ''}>
      {byField && (
        <aside className="hidden border-r lg:sticky lg:top-15 lg:block lg:h-[calc(100dvh-3.75rem)] lg:overflow-y-auto lg:px-3 lg:py-5">
          <h2 id="linh-vuc" className="px-3.5 pb-2 font-normal text-muted-foreground text-xs">
            Lĩnh vực
          </h2>
          <fieldset aria-labelledby="linh-vuc" className="grid gap-0.5">
            {fields.map(({ key, label, count, icon: Icon = LayoutGrid }) => (
              <button
                key={key}
                type="button"
                aria-pressed={field === key}
                onClick={() => setField(key)}
                className="group flex min-h-10 items-center gap-3 rounded-lg px-3.5 text-left text-secondary-foreground text-sm outline-none transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-tint aria-pressed:font-medium aria-pressed:text-tint-ink pointer-coarse:min-h-11"
              >
                <Icon
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground group-aria-pressed:text-primary"
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className="font-normal text-muted-foreground text-xs tabular-nums group-aria-pressed:text-tint-ink">
                  {formatDigits(count ?? 0)}
                </span>
              </button>
            ))}
          </fieldset>
        </aside>
      )}
      <main className={`panel pad w-full pt-5 pb-16 md:pt-7 ${byField ? '' : 'mx-auto max-w-5xl'}`}>
        <div className="flex min-h-11 items-center justify-between gap-3 pb-4">
          <h1 className="display text-2xl">Chọn cửa hàng</h1>
          {action}
        </div>
        {recent.length > 0 && (
          <section aria-labelledby="gan-day" className="pb-7">
            <h2 id="gan-day" className="display pb-3 text-base">
              Mở gần đây
            </h2>
            <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
              {recent.map((shop) => (
                <li key={shop.id}>
                  <RecentShop shop={shop} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="tat-ca">
          <h2 id="tat-ca" className="display pb-3 text-base">
            {typed.trim()
              ? 'Kết quả'
              : (fields.find((f) => f.key === field && field !== EVERY)?.label ??
                'Tất cả cửa hàng')}
            <span className="pl-2 font-normal text-muted-foreground text-sm tabular-nums">
              {formatDigits(found.length)}
            </span>
          </h2>
          <div className="flex flex-wrap items-center gap-2 pb-3 md:flex-nowrap md:gap-3">
            <SearchBox
              wide
              label="Tìm cửa hàng"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                const first = found[0]
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || !typed.trim() || !first)
                  return
                void navigate({ to: '/shops/$tenantId', params: { tenantId: first.id } })
              }}
            />
            <span aria-hidden className="w-full md:hidden" />
            {byField && (
              <SelectMenu
                label="Lĩnh vực"
                className="max-md:flex-1 lg:hidden"
                value={field}
                options={fields}
                onChange={setField}
              />
            )}
            <SelectMenu
              label="Sắp xếp"
              className="max-md:flex-1"
              value={sort}
              options={SORTS.map((s) => ({ ...s, icon: ArrowDownUp }))}
              onChange={setSort}
            />
          </div>
          {found.length > 0 ? (
            <DataTable
              label="Cửa hàng"
              filter={`${typed}|${field}|${sort}`}
              groups={groups}
              columns={columns}
              phone={(t) => (
                <span className="flex items-center gap-3">
                  <ShopLogo tenant={t} className="size-10 rounded-lg text-base" />
                  <span className="min-w-0 flex-1">
                    <Name shop={t} />
                    <span className="flex gap-2 text-muted-foreground text-xs">
                      <span className="truncate">{fieldName(t)}</span>
                      {roles && t.kind !== 'PARTNER' && (
                        <span className="shrink-0">{roleName(t)}</span>
                      )}
                      {t.code && <Code>{t.code}</Code>}
                    </span>
                  </span>
                  <State shop={t} />
                  <Arrow />
                </span>
              )}
            />
          ) : (
            <NothingFound
              onClear={() => {
                setTyped('')
                setField(EVERY)
              }}
            />
          )}
        </section>
      </main>
    </div>
  )
}

const Name = ({ shop }: { shop: FoundShop }) => (
  <Link to="/shops/$tenantId" params={{ tenantId: shop.id }} className={ROW_LINK} title={shop.name}>
    {shop.name}
  </Link>
)
const Code = ({ children }: { children: string }) => (
  <span className="shrink-0 text-muted-foreground text-xs tabular-nums">mã {children}</span>
)
const Quiet = ({ children }: { children: string }) => (
  <span className="text-muted-foreground">{children}</span>
)
const Arrow = () => (
  <ChevronRight
    aria-hidden
    className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
  />
)

/** Bình thường thì không nói gì. */
function State({ shop }: { shop: MyTenant }) {
  if (shop.suspended) {
    return (
      <StatusPill tone="gone" icon={Lock}>
        Tạm khóa
      </StatusPill>
    )
  }
  if (shop.trainingEndsAt) return <StatusPill tone="busy">Tập huấn</StatusPill>
  return null
}

/** Điện thoại: ba ô đứng, logo trên tên dưới, để vẫn vừa một hàng. */
const RecentShop = ({ shop }: { shop: FoundShop }) => (
  <Link
    to="/shops/$tenantId"
    params={{ tenantId: shop.id }}
    className="flex h-full items-center gap-3.5 rounded-tile bg-card p-3 outline-none transition-shadow duration-200 lift-1 hover:lift-2 focus-visible:ring-3 focus-visible:ring-ring max-sm:flex-col max-sm:gap-2 max-sm:text-center sm:p-4"
  >
    <ShopLogo tenant={shop} className="size-12 rounded-lg text-xl" />
    <span className="min-w-0 max-w-full flex-1">
      <span
        className="line-clamp-2 font-medium max-sm:text-sm max-sm:leading-snug sm:line-clamp-1"
        title={shop.name}
      >
        {shop.name}
      </span>
      <span className="block truncate text-muted-foreground text-xs max-sm:hidden">
        {shop.suspended ? 'Tạm khóa' : fieldName(shop)}
      </span>
    </span>
  </Link>
)

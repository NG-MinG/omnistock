import { QueryClientProvider } from '@tanstack/react-query'
import { Link, Outlet, useLocation, useRouteContext, useSearch } from '@tanstack/react-router'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { type MyTenant, useListMyTenants } from '@/api/generated/api'
import { LoadError, LoadingPage, NoAccess, SUSPENDED } from '@/components/page-states'
import { PlainPage } from '@/components/plain-page'
import { SecondFactorNotice } from '@/components/second-factor'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { PrintingProvider } from '@/features/printing/printing'
import type { StoreSearch } from '@/features/stores/store-scope'
import { closeDaysAt } from '@/lib/format'
import { newQueryClient } from '@/lib/query'
import { rememberShop } from '@/lib/recent-shops'
import { say, speakAs } from '@/lib/wording'
import { AccountMenu } from './account-menu'
import { ConnectionBar } from './connection-bar'
import { NewOrderMenu } from './new-order-menu'
import { canOpen, inAreas, isLong, isShared, type Page, splitForPhone } from './pages'
import { PendingCount } from './pending-count'
import { PlanBar, PlanNote } from './plan-bar'
import { QuickFind } from './quick-find'
import { can } from './rights'
import { useMyPages } from './rules'
import { HeaderSlot, ShellSlot } from './shell-slot'
import { ShopSwitcher } from './shop-switcher'
import { TenantProvider, TenantReloadProvider } from './tenant'
import { WebOrderBell } from './web-order-bell'

export function TenantShell({ tenantId }: { tenantId: string }) {
  const { account } = useRouteContext({ from: '__root__' })
  const tenants = useListMyTenants()
  // Khóa cache không có mã quán, nên mỗi quán phải có kho dữ liệu riêng.
  const [client] = useState(newQueryClient)

  if (tenants.isPending) return <LoadingPage />
  // Tải lại hỏng mà còn dữ liệu cũ thì vẫn làm việc tiếp.
  if (!tenants.data) {
    return <LoadError error={tenants.error} retry={() => void tenants.refetch()} />
  }
  const tenant = tenants.data.find((t) => t.id === tenantId)
  if (!tenant) {
    return (
      <PlainPage title={say('Bạn không làm ở quán này')}>
        <p className="pb-4 text-muted-foreground">
          {say('Đường dẫn sai, hoặc chủ quán đã ngừng quyền của bạn.')}
        </p>
        <Button onClick={() => location.assign('/')}>{say('Chọn quán khác')}</Button>
      </PlainPage>
    )
  }
  if (tenant.suspended) {
    return (
      <PlainPage title={SUSPENDED.title}>
        <p className="pb-4 text-muted-foreground">{SUSPENDED.detail}</p>
        <Button onClick={() => location.assign('/')}>Về trang đầu</Button>
      </PlainPage>
    )
  }
  if (tenant.role === 'OWNER' && !account.secondFactor) {
    return (
      <PlainPage title="Cần xác thực hai lớp">
        <SecondFactorNotice />
      </PlainPage>
    )
  }
  // Trước khi vẽ bất cứ màn nào bên trong; đổi ngành thì vẽ lại từ đầu nhờ `key`.
  speakAs(tenant.trade)
  closeDaysAt(tenant.dayClosesAt)
  return (
    <QueryClientProvider client={client}>
      <TenantProvider value={tenant}>
        <TenantReloadProvider value={tenants.refetch}>
          <PrintingProvider>
            <Frame
              key={`${tenant.trade}${tenant.dayClosesAt}`}
              tenant={tenant}
              tenants={tenants.data}
            />
          </PrintingProvider>
        </TenantReloadProvider>
      </TenantProvider>
    </QueryClientProvider>
  )
}

const WEB_ORDERS = '/shops/$tenantId/web-orders'

/** Thanh bên: các khu. Thanh trên: đang ở quán nào, tìm, tạo đơn, tài khoản. Đầu tấm: các trang của khu đang mở. */
function Frame({ tenant, tenants }: { tenant: MyTenant; tenants: MyTenant[] }) {
  const isShop = tenant.kind === 'SHOP' && !tenant.supportUntil
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [head, setHead] = useState<HTMLElement | null>(null)
  // Đang làm ở cửa hàng nào thì sang mục khác vẫn ở cửa hàng đó.
  const store = useSearch({ strict: false, select: (s) => (s as StoreSearch).store })
  const pages = useMyPages(store)
  const here = useLocation({ select: (l) => l.pathname })
  const page = pages.find((p) => here.startsWith(p.to.replace('$tenantId', tenant.id)))
  const areas = isLong(pages) ? inAreas(pages) : undefined
  const area = areas?.find((a) => a.name === page?.group)
  useEffect(() => rememberShop(tenant.id), [tenant.id])
  // Màn thấp, màn hẹp: mục đang mở có thể nằm ngoài tầm mắt.
  const side = useRef<HTMLElement>(null)
  const tabs = useRef<HTMLElement>(null)
  useEffect(() => {
    side.current?.querySelector('[data-here]')?.scrollIntoView({ block: 'nearest' })
    tabs.current
      ?.querySelector('[data-here]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [here])
  const to = { tenantId: tenant.id, store }
  const phone = splitForPhone(pages)

  return (
    <div className="min-h-dvh [--bar:3.75rem] md:grid md:grid-cols-[6rem_minmax(0,1fr)] print:block">
      <a
        href="#content"
        className="sr-only z-50 rounded-full bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Tới nội dung chính
      </a>
      <aside className="md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:bg-background print:hidden">
        <img
          src="/favicon.svg"
          alt=""
          width={36}
          height={36}
          className="mx-auto my-3 size-9 shrink-0 max-md:hidden"
        />
        <nav
          ref={side}
          aria-label="Chính"
          // Thanh cuộn chiếm bề ngang của thanh hẹp: giấu đi, vẫn cuộn được.
          className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] [scrollbar-width:none] md:static md:min-h-0 md:flex-1 md:flex-col md:gap-1 md:overflow-y-auto md:border-0 md:bg-transparent md:pt-1 md:pb-3"
        >
          {areas?.map(({ name, icon, counts, pages: [first, ...rest] }) =>
            first === undefined ? null : (
              // Khu chỉ có một trang thì gọi bằng chính tên trang đó.
              <PageLink
                key={name}
                {...to}
                page={first}
                {...(rest.length > 0 && { label: name, icon })}
                counts={counts ?? null}
                here={area?.name === name}
                className={`${RAIL_ITEM} max-md:hidden`}
              />
            ),
          )}
          {(areas ? phone.shown : inAreas(pages).flatMap((a) => a.pages)).map((p) => (
            <PageLink
              key={p.to}
              {...to}
              page={p}
              here={p === page}
              className={`${RAIL_ITEM} ${areas ? 'md:hidden' : phone.shown.includes(p) ? '' : 'max-md:hidden'}`}
            />
          ))}
          {phone.more.length > 0 && <MorePages pages={pages} {...to} />}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="group/bar flex h-(--bar) items-center gap-1 border-b bg-card px-2 md:sticky md:top-0 md:z-40 md:gap-3 md:px-4 print:hidden">
          <div className="flex min-w-0 items-center max-md:flex-1 max-md:group-has-[[data-store]:not(:empty)]/bar:flex-none md:w-44 xl:w-60">
            <ShopSwitcher tenant={tenant} tenants={tenants} />
          </div>
          <div
            ref={setSlot}
            data-store
            className="min-w-0 empty:hidden max-md:flex-1 md:w-40 md:shrink-0 lg:w-52"
          />
          {isShop && <QuickFind storeId={store} />}
          <span className="flex shrink-0 items-center gap-1 md:ml-auto md:gap-2">
            <PlanNote tenant={tenant} />
            {isShop && <NewOrderMenu tenant={tenant} store={store} />}
            <AccountMenu tenant={tenant} mayChange={tenants.length > 1} />
          </span>
        </header>
        <ConnectionBar />
        <PlanBar tenant={tenant} />
        {isShop && can(tenant, 'WEB_ORDER') && pages.some((p) => p.to === WEB_ORDERS) && (
          <WebOrderBell store={store} />
        )}
        <main
          id="content"
          tabIndex={-1}
          className="panel flex min-h-[calc(100dvh-var(--bar))] min-w-0 flex-col bg-card outline-none print:block print:p-0"
        >
          <div className="group/main md:flex md:flex-wrap md:items-center md:has-[[data-flat]]:flex-nowrap print:hidden">
            {area && area.pages.length > 1 && (
              <nav
                ref={tabs}
                aria-label={`Khu ${area.name}`}
                className="tabs flex min-w-0 flex-1 gap-1 scroll-px-4 overflow-x-auto py-2.5 pr-2 pl-(--pad) [scrollbar-width:none] max-md:hidden"
              >
                {area.pages.map((p) => (
                  <PageLink
                    key={p.to}
                    {...to}
                    page={p}
                    here={p === page}
                    plain
                    className={AREA_TAB}
                  />
                ))}
              </nav>
            )}
            <div
              ref={setHead}
              className="pad md:w-full md:has-[[data-flat]]:shrink-0 md:[.tabs+&]:has-[[data-flat]]:w-auto"
            />
          </div>
          <div className="work pad flex flex-1 flex-col pb-20 md:border-t md:pb-8 print:block print:border-0 print:p-0">
            <ShellSlot value={slot}>
              <HeaderSlot value={head}>
                {canOpen(tenant, here) ? <Outlet /> : <NoAccess />}
              </HeaderSlot>
            </ShellSlot>
          </div>
        </main>
      </div>
    </div>
  )
}

const FOCUS = 'outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset'

/** Biểu tượng trong viên thuốc, tên ở dưới: cùng một dáng ở thanh bên và thanh dưới của điện thoại. */
const RAIL_ITEM = `group/item relative flex min-h-15 flex-1 scroll-my-4 flex-col items-center justify-center gap-1 px-0.5 text-center text-secondary-foreground text-xs leading-tight md:mx-1.5 md:min-h-16 md:flex-none md:rounded-lg md:py-1.5 data-here:font-medium data-here:text-primary [&>svg]:box-content [&>svg]:rounded-full [&>svg]:px-4 [&>svg]:py-1 [&>svg]:transition-colors [&>svg]:duration-200 hover:[&>svg]:bg-tint data-here:[&>svg]:bg-primary data-here:[&>svg]:text-primary-foreground ${FOCUS}`

const AREA_TAB = `inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-secondary-foreground transition-colors hover:bg-secondary data-here:bg-tint data-here:font-medium data-here:text-tint-ink pointer-coarse:h-11 ${FOCUS}`

type PageLinkProps = Omit<ComponentProps<'a'>, 'href' | 'target'> & {
  page: Page
  tenantId: string
  store: string | undefined
  /** Tên và hình của cả khu, khi liên kết này đứng cho khu. */
  label?: string
  icon?: LucideIcon
  /** Trang có số việc chờ; `null`: khu này không có. */
  counts?: Page['to'] | null
  here?: boolean
  /** Chỉ có chữ. */
  plain?: boolean
}

function PageLink(props: PageLinkProps) {
  const {
    page,
    tenantId,
    store,
    label,
    icon: Icon = page.icon,
    counts,
    here,
    plain,
    ...rest
  } = props
  const search = store && !isShared(page.to) ? { store: store } : {}
  return (
    <Link
      {...rest}
      {...(here && { 'data-here': '', 'aria-current': 'true' as const })}
      to={page.to}
      params={{ tenantId }}
      search={search}
      activeOptions={{ includeSearch: false }}
    >
      {!plain && <Icon aria-hidden className="size-5 shrink-0" />}
      <span>{label ?? page.label}</span>
      {counts !== null && <PendingCount page={counts ?? page.to} storeId={store} />}
    </Link>
  )
}

/** Điện thoại: mọi mục, xếp theo khu như thanh bên của máy tính. */
function MorePages(props: { pages: Page[]; tenantId: string; store: string | undefined }) {
  const { pages, ...to } = props
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<button type="button" className={`${RAIL_ITEM} md:hidden`} />}>
        <Ellipsis aria-hidden className="size-5" />
        Thêm
        {/* Đơn web có hạn, nên nằm trong đây vẫn phải thấy. */}
        {splitForPhone(pages).more.some((p) => p.to === WEB_ORDERS) && (
          <PendingCount page={WEB_ORDERS} storeId={to.store} />
        )}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-5 overflow-y-auto rounded-t-float px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <SheetTitle className="display text-lg">Tất cả mục</SheetTitle>
        {inAreas(pages).map((area) => (
          <section key={area.name} aria-label={area.name}>
            <h3 className="pb-1.5 text-muted-foreground text-xs">{area.name}</h3>
            <div className="grid grid-cols-4 gap-2">
              {area.pages.map((page) => (
                <PageLink
                  key={page.to}
                  page={page}
                  {...to}
                  onClick={() => setOpen(false)}
                  className={`relative flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-lg bg-muted px-1 text-center text-xs leading-tight aria-[current=page]:bg-tint aria-[current=page]:text-tint-ink [&>svg]:text-primary ${FOCUS}`}
                />
              ))}
            </div>
          </section>
        ))}
      </SheetContent>
    </Sheet>
  )
}

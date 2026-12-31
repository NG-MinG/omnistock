import { Link, useLocation } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { Fragment, use } from 'react'
import type { StoreSearch } from '@/features/stores/store-scope'
import { pagesOf } from './pages'
import { TenantContext } from './tenant'

/** Trang con không có mục riêng ở thanh bên thì nằm dưới mục này. */
const PARENTS: Record<string, string> = {
  takeaway: 'orders',
  'chat-order': 'web-orders',
}

export type Crumb = { label: string; onClick: () => void }
type Props = { title: string; between?: Crumb[] | undefined }

/** Mục trên thanh bên mà trang này thuộc về. `top`: chính là mục đó, nên tên đã có ở hàng tab của khu. */
export function usePlace({ title, between = [] }: Props) {
  const tenant = use(TenantContext)
  const { pathname } = useLocation()
  if (!tenant) return undefined
  const [, , , part = '', deeper] = pathname.split('/')
  const key = PARENTS[part] ?? part
  const page = pagesOf(tenant).find((p) => p.to === `/shops/$tenantId/${key}`)
  if (!page) return undefined
  const top = key === part && !deeper && between.length === 0 && title === page.label
  return { page, top, tenantId: tenant.id }
}

/** Đang ở đâu và đường quay lên, ở trang nằm sâu hơn một mục. Điện thoại không đủ chỗ: đã có nút quay lại. */
export function Breadcrumbs({ title, between = [] }: Props) {
  const place = usePlace({ title, between })
  const { search } = useLocation()
  if (!place || place.top) return null
  const { page, tenantId } = place
  const store = (search as StoreSearch).store
  return (
    <nav aria-label="Đường dẫn" className="text-xs max-md:hidden">
      <ol className="flex min-w-0 items-center gap-1 text-muted-foreground">
        <li className="flex min-w-0">
          <Link
            to={page.to}
            params={{ tenantId }}
            search={store ? { store: store } : {}}
            className={LINK}
          >
            {page.label}
          </Link>
        </li>
        {between.map((c) => (
          <Fragment key={c.label}>
            <Step>
              <button type="button" onClick={c.onClick} className={LINK}>
                {c.label}
              </button>
            </Step>
          </Fragment>
        ))}
        <Step>
          <span aria-current="page" className="block truncate font-normal text-foreground">
            {title}
          </span>
        </Step>
      </ol>
    </nav>
  )
}

const LINK =
  'max-w-52 truncate rounded-sm outline-none underline-offset-4 hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring'

const Step = ({ children }: { children: React.ReactNode }) => (
  <li className="flex min-w-0 items-center gap-1">
    <ChevronRight aria-hidden className="size-3.5 shrink-0" />
    {children}
  </li>
)

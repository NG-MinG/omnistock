import { Link } from '@tanstack/react-router'
import { LayoutGrid, Plus, ScanBarcode, ShoppingBag } from 'lucide-react'
import type { MyTenant } from '@/api/generated/api'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { servesFood } from '@/lib/wording'
import { can } from './rights'
import { useMyPages } from './rules'

const WAYS = [
  {
    to: '/shops/$tenantId/tables',
    page: '/shops/$tenantId/tables',
    label: 'Khách ngồi bàn',
    icon: LayoutGrid,
    needs: 'TABLE',
  },
  {
    to: '/shops/$tenantId/takeaway',
    page: '/shops/$tenantId/orders',
    label: 'Khách mang đi',
    icon: ShoppingBag,
    needs: 'ORDER',
  },
  {
    to: '/shops/$tenantId/counter',
    page: '/shops/$tenantId/counter',
    label: 'Quét mã ở quầy',
    icon: ScanBarcode,
    needs: 'COUNTER',
  },
] as const

/** Bắt đầu một đơn từ bất kỳ trang nào. Vai trò không bán hàng thì không có. */
export function NewOrderMenu({ tenant, store }: { tenant: MyTenant; store: string | undefined }) {
  const pages = new Set<string>(useMyPages(store).map((p) => p.to))
  // Bán lẻ bán ở quầy; khách đặt trước thì quầy cũng giữ lại được.
  const ways = WAYS.filter(
    (w) =>
      can(tenant, w.needs) &&
      pages.has(w.page) &&
      (servesFood(tenant.trade) || w.page.endsWith('/counter')),
  )
  const [only, ...others] = ways
  if (!only) return null
  const search = store ? { store: store } : {}
  if (others.length === 0) {
    return (
      <Link
        to={only.to}
        params={{ tenantId: tenant.id }}
        search={search}
        className={buttonVariants({ variant: 'outline', className: 'max-md:hidden' })}
      >
        <Plus aria-hidden />
        Tạo đơn
      </Link>
    )
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="max-md:hidden" />}>
        <Plus aria-hidden />
        Tạo đơn
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 p-1.5">
        {ways.map(({ to, label, icon: Icon }) => (
          <DropdownMenuItem
            key={to}
            className="min-h-10 gap-3 px-2.5"
            render={<Link to={to} params={{ tenantId: tenant.id }} search={search} />}
          >
            <Icon aria-hidden />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

import { Link, useNavigate } from '@tanstack/react-router'
import { Check, LayoutGrid, Lock, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MyTenant } from '@/api/generated/api'
import { ShopLogo } from '@/components/shop-logo'
import { buttonVariants } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { formatDigits } from '@/lib/format'
import { recentShops } from '@/lib/recent-shops'
import { type FoundShop, findShops, SHOWN } from './find-shops'
import { roleName } from './tenant'

/** Vài cửa hàng gần nhất là đủ trong hộp thả; muốn xem kỹ thì sang trang chọn cửa hàng. */
const RECENT = 5

type Props = {
  tenants: MyTenant[]
  /** Cửa hàng đang mở, đánh dấu để khỏi bấm lại. */
  current: string
  onPicked: () => void
}

/** Hộp thả đổi cửa hàng nhanh. Gõ rồi Enter là vào cửa hàng đầu tiên. */
export function ShopFinder({ tenants, current, onPicked }: Props) {
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const found = useMemo(() => findShops(tenants, typed), [tenants, typed])
  const recent = useMemo(
    () =>
      recentShops()
        .flatMap((id) => found.find((t) => t.id === id) ?? [])
        .slice(0, RECENT),
    [found],
  )
  const showRecent = !typed && recent.length > 0 && tenants.length > recent.length
  const rest = showRecent ? found.filter((t) => !recent.includes(t)) : found
  const row = (shop: FoundShop) => (
    <li key={shop.id}>
      <ShopLink shop={shop} here={shop.id === current} onPicked={onPicked} />
    </li>
  )
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Tìm cửa hàng"
          placeholder="Tìm cửa hàng"
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            const first = found[0]
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || !typed.trim() || !first) return
            onPicked()
            void navigate({ to: '/shops/$tenantId', params: { tenantId: first.id } })
          }}
        />
      </InputGroup>
      <div className="grid min-h-0 gap-3 overflow-y-auto overscroll-contain">
        {showRecent && (
          <section aria-label="Mở gần đây">
            <h2 className={HEADING}>Mở gần đây</h2>
            <ul className={LIST}>{recent.map(row)}</ul>
          </section>
        )}
        {rest.length > 0 && (
          <section
            aria-label={typed ? 'Kết quả' : showRecent ? 'Cửa hàng khác' : 'Tất cả cửa hàng'}
          >
            <h2 className={HEADING}>
              {typed ? 'Kết quả' : showRecent ? 'Cửa hàng khác' : 'Tất cả cửa hàng'}
              <span className="pl-1.5 tabular-nums">{formatDigits(rest.length)}</span>
            </h2>
            <ul className={LIST}>{rest.slice(0, SHOWN).map(row)}</ul>
          </section>
        )}
        <p role="status" className="px-1 text-muted-foreground text-xs empty:hidden">
          {found.length === 0 && 'Không có cửa hàng nào khớp.'}
          {rest.length > SHOWN &&
            `Còn ${formatDigits(rest.length - SHOWN)} cửa hàng, gõ tên để tìm.`}
        </p>
      </div>
      <Link
        to="/"
        onClick={onPicked}
        className={buttonVariants({ variant: 'secondary', className: 'shrink-0' })}
      >
        <LayoutGrid aria-hidden />
        Xem chi tiết mọi cửa hàng
      </Link>
    </div>
  )
}

const LIST = 'grid grid-cols-[minmax(0,1fr)] gap-0.5'
const HEADING = 'px-1 pb-1.5 font-normal text-muted-foreground text-xs'

type LinkProps = {
  shop: FoundShop
  here: boolean
  onPicked: () => void
}

function ShopLink({ shop, here, onPicked }: LinkProps) {
  return (
    <Link
      to="/shops/$tenantId"
      params={{ tenantId: shop.id }}
      {...(here && { 'aria-current': 'true' as const })}
      onClick={onPicked}
      className="flex min-h-12 items-center gap-3 rounded-lg px-2 py-1.5 outline-none transition-colors duration-200 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset aria-[current=true]:bg-tint"
    >
      <ShopLogo tenant={shop} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium" title={shop.name}>
          {shop.name}
        </span>
        <span className="flex items-center gap-2 text-muted-foreground text-xs">
          {shop.suspended ? (
            <span className="flex items-center gap-1 text-gone-ink">
              <Lock aria-hidden className="size-3.5" />
              Tạm khóa
            </span>
          ) : (
            roleName(shop)
          )}
          {shop.code && <span className="shrink-0 tabular-nums">mã {shop.code}</span>}
        </span>
      </span>
      {here && <Check aria-hidden className="size-4.5 shrink-0 text-primary" />}
    </Link>
  )
}

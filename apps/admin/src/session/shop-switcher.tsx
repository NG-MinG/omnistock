import { ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import type { MyTenant } from '@/api/generated/api'
import { ShopLogo } from '@/components/shop-logo'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { say } from '@/lib/wording'
import { ShopFinder } from './shop-finder'
import { roleName } from './tenant'

/** Tên quán đang mở. Có quán khác thì bấm vào để tìm và đổi. */
export function ShopSwitcher({ tenant, tenants }: { tenant: MyTenant; tenants: MyTenant[] }) {
  const [open, setOpen] = useState(false)
  const name = (
    <>
      <ShopLogo tenant={tenant} />
      {/* Điện thoại không đủ chỗ cho hai tên: đã có tên cửa hàng thì quán chỉ còn logo. */}
      <span className="min-w-0 flex-1 text-left max-md:group-has-[[data-store]:not(:empty)]/bar:sr-only">
        <span className="display block truncate text-sm leading-snug" title={tenant.name}>
          {tenant.name}
        </span>
        <span className="hidden text-muted-foreground text-xs md:block">{roleName(tenant)}</span>
      </span>
    </>
  )
  const box = 'flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2'
  if (tenants.length < 2) return <div className={box}>{name}</div>
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={`${box} outline-none transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring data-popup-open:bg-secondary`}
      >
        {name}
        <ChevronsUpDown
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground max-md:group-has-[[data-store]:not(:empty)]/bar:-ml-1.5"
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={say('Đổi quán')}
        className="max-h-[min(34rem,calc(100dvh-5rem))] w-[min(23rem,calc(100vw-1rem))] p-3"
      >
        <ShopFinder tenants={tenants} current={tenant.id} onPicked={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

import { useNavigate } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import type { MyTenant } from '@/api/generated/api'
import { searchKey } from '@/lib/format'
import { say, servesFood } from '@/lib/wording'
import type { Page } from './pages'
import { MENU, PLACES, type Place, STAFF, STORES } from './places'
import { can } from './rights'
import { useMyPages } from './rules'
import { useTenant } from './tenant'

export type FoundPlace = {
  key: string
  label: string
  page: string
  icon: LucideIcon
  text: string
}

type Who = Pick<MyTenant, 'roles' | 'denied' | 'trade' | 'role'>

/** Những dòng người này mở được: vào được màn đích, có việc cần làm ở đó, phần đó đang dùng. */
export const placesFor = (who: Who, pages: Page[]): (Place & FoundPlace)[] =>
  PLACES.flatMap((p) => {
    const page = pages.find((one) => one.to === p.to)
    const allowed = p.needs ? can(who, ...p.needs) : who.role === 'OWNER'
    if (!page || !allowed || (p.food && !servesFood(who.trade))) return []
    const label = say(p.label)
    return [
      {
        ...p,
        label,
        page: page.label,
        icon: page.icon,
        text: searchKey(`${label} ${p.label} ${p.words ?? ''}`),
      },
    ]
  })

/** Dòng tìm được kèm cách mở nó ở cửa hàng đang chọn. */
export function usePlaces(storeId: string | undefined) {
  const tenant = useTenant()
  const navigate = useNavigate()
  return placesFor(tenant, useMyPages(storeId)).map(({ key, label, page, icon, text, ...p }) => ({
    key,
    label,
    page,
    icon,
    text,
    open: () =>
      void navigate({
        to: p.to,
        params: { tenantId: tenant.id },
        // Thực đơn, Cửa hàng, Nhân viên là của cả quán.
        search: {
          ...(storeId && ![MENU, STORES, STAFF].includes(p.to) && { store: storeId }),
          ...p.search,
        } as never,
      }),
  }))
}

import { createContext, useContext } from 'react'
import type { MyTenant, MyTenantRole } from '@/api/generated/api'
import { say, servesFood } from '@/lib/wording'
import { can } from './rights'

export const ROLE_NAMES: Record<MyTenantRole, string> = {
  get OWNER() {
    return say('Chủ quán')
  },
  MANAGER: 'Quản lý',
  CASHIER: 'Thu ngân',
  WAITER: 'Phục vụ',
  KITCHEN: 'Bếp',
  WAREHOUSE: 'Kho',
  DRIVER: 'Tài xế',
}

/** Người của đại lý không chia vai trò, nên gọi chung là đại lý. */
export const roleName = (
  tenant: Pick<MyTenant, 'kind' | 'role' | 'supportUntil'> & { roleName?: string | null },
) =>
  tenant.supportUntil
    ? 'Vào xem để hỗ trợ'
    : tenant.kind === 'PARTNER'
      ? 'Đại lý'
      : (tenant.roleName ?? ROLE_NAMES[tenant.role])

/** Có làm việc này không: một người có thể giữ nhiều việc (docs/specs/TEN-11). */
export const does = ({ roles }: Pick<MyTenant, 'roles'>, ...any: MyTenantRole[]) =>
  any.some((r) => roles.includes(r))

type Editor = Pick<MyTenant, 'roles' | 'denied' | 'supportUntil'>
/** Được sửa thứ dùng chung của quán. Đại lý vào xem mang vai trò quản lý nhưng chỉ đọc. */
export const editsMenu = (who: Editor) => !who.supportUntil && can(who, 'MENU')
/** Được đặt giá, kênh bán riêng của cửa hàng. */
export const editsStorePrices = (who: Editor) => !who.supportUntil && can(who, 'STORE_PRICE')

/** Vai trò mà người này được giao cho người khác. Chỉ để gọn màn hình, API vẫn tự kiểm. */
export function assignableRoles({ role, trade }: Pick<MyTenant, 'role' | 'trade'>): MyTenantRole[] {
  const all = (Object.keys(ROLE_NAMES) as MyTenantRole[]).filter(
    (r) => servesFood(trade) || (r !== 'WAITER' && r !== 'KITCHEN'),
  )
  if (role === 'OWNER') return all
  return role === 'MANAGER' ? all.filter((r) => r !== 'OWNER' && r !== 'MANAGER') : []
}

export const TenantContext = createContext<MyTenant | null>(null)
export const TenantProvider = TenantContext.Provider

const ReloadContext = createContext<() => Promise<unknown>>(async () => {})
export const TenantReloadProvider = ReloadContext.Provider

/** Danh sách quán nằm ngoài kho dữ liệu của từng quán, nên đổi logo xong phải gọi riêng. */
export const useReloadTenant = () => useContext(ReloadContext)

export function useTenant(): MyTenant {
  const tenant = useContext(TenantContext)
  if (!tenant) throw new Error('Màn hình này phải nằm trong một quán')
  return tenant
}

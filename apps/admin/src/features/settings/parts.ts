import {
  CircleX,
  Contact,
  FileCheck,
  Globe,
  LayoutGrid,
  type LucideIcon,
  MessageSquareText,
  Package,
  ShoppingBag,
  TriangleAlert,
  UserCheck,
  Wallet,
} from 'lucide-react'
import type { SettingView, SettingViewName } from '@/api/generated/api'
import { searchKey } from '@/lib/format'
import { ownOf, type Scope } from './draft'
import { labelOf, SETTING_TEXT } from './setting-text'

export const PARTS = [
  'features',
  'selling',
  'web',
  'cancel',
  'staff',
  'reasons',
  'money',
  'invoices',
  'customers',
  'stock',
  'alerts',
] as const
export type PartKey = (typeof PARTS)[number]

type Part = { label: string; icon: LucideIcon; detail?: string }
export const PART: Record<PartKey, Part> = {
  features: {
    label: 'Phần đang dùng',
    icon: LayoutGrid,
    detail: 'Tắt thì mục đó rời khỏi menu. Dữ liệu còn nguyên.',
  },
  selling: { label: 'Bán hàng', icon: ShoppingBag },
  web: { label: 'Đơn web', icon: Globe },
  cancel: { label: 'Hủy hàng', icon: CircleX },
  staff: { label: 'Quyền nhân viên', icon: UserCheck },
  reasons: {
    label: 'Lý do',
    icon: MessageSquareText,
    detail: 'Nhân viên bấm chọn, khỏi gõ tay.',
  },
  money: { label: 'Tiền và ngày bán', icon: Wallet },
  invoices: { label: 'Hóa đơn', icon: FileCheck },
  customers: { label: 'Khách hàng', icon: Contact },
  stock: { label: 'Kho', icon: Package },
  alerts: { label: 'Cảnh báo', icon: TriangleAlert },
}

const PART_OF: Record<SettingView['group'], PartKey> = {
  FEATURE: 'features',
  SELLING: 'selling',
  WEB_ORDER: 'web',
  INVOICE: 'invoices',
  APPROVAL: 'cancel',
  STAFF: 'staff',
  CUSTOMER: 'customers',
  STOCK: 'stock',
  ALERT: 'alerts',
}
export const partOf = (s: SettingView): PartKey => PART_OF[s.group]

export const partLabel = (p: PartKey) => PART[p].label

export const usableIn = (all: SettingView[], scope: Scope) =>
  all.filter((s) => !(scope && s.shopWide))

/** "Từ" hay "Xét trong" đứng một mình không nói gì: kèm tên công tắc của nó. */
export function fullLabel(name: SettingViewName) {
  const { under } = SETTING_TEXT[name]
  return under ? `${labelOf(under)}: ${labelOf(name)}` : labelOf(name)
}
/** Đứng ngoài trang Thiết lập thì "Kho: Tắt" khó hiểu: nói rõ đó là mục trên menu. */
export const levelLabel = (name: SettingViewName) =>
  name.startsWith('SHOW_') ? `Mục ${labelOf(name)}` : fullLabel(name)
export const settingKey = (name: SettingViewName) => searchKey(fullLabel(name))

/** Đặt riêng mà vẫn đúng mặc định thì không tính là đã chỉnh. */
export function isEdited(s: SettingView, scope: Scope) {
  const own = ownOf(s, scope)
  return own !== null && own !== s.standard
}

export const MONEY = {
  close: 'Giờ chốt ngày',
  discount: 'Mức giảm giá',
  rounding: 'Làm tròn tiền mặt',
} as const

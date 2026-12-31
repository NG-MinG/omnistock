import {
  Armchair,
  CalendarClock,
  CircleX,
  Contact,
  FileCheck,
  Globe,
  LayoutGrid,
  type LucideIcon,
  MessageSquareText,
  Package,
  QrCode,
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
  'tables',
  'bookings',
  'qr',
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

type Part = { label: string; icon: LucideIcon; food?: true; detail?: string }
export const PART: Record<PartKey, Part> = {
  features: {
    label: 'Phần đang dùng',
    icon: LayoutGrid,
    detail: 'Tắt thì mục đó rời khỏi menu. Dữ liệu còn nguyên.',
  },
  tables: { label: 'Bàn và bếp', icon: Armchair, food: true },
  bookings: { label: 'Đặt bàn', icon: CalendarClock, food: true },
  qr: { label: 'Khách quét QR', icon: QrCode, food: true },
  web: { label: 'Đơn web', icon: Globe },
  cancel: { label: 'Hủy món', icon: CircleX },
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
  KITCHEN: 'tables',
  TABLES: 'tables',
  QR: 'qr',
  GUEST_BOOKING: 'bookings',
  WEB_ORDER: 'web',
  INVOICE: 'invoices',
  APPROVAL: 'cancel',
  STAFF: 'staff',
  CUSTOMER: 'customers',
  STOCK: 'stock',
  ALERT: 'alerts',
}
export const partOf = (s: SettingView): PartKey =>
  s.name.startsWith('BOOKING_') ? 'bookings' : PART_OF[s.group]

export const partLabel = (p: PartKey, food: boolean) =>
  p === 'cancel' && !food ? 'Hủy hàng' : PART[p].label

/** Bán lẻ không có bàn, bếp. */
const FOOD_ONLY: SettingViewName[] = [
  'SHOW_TABLES',
  'SHOW_KITCHEN',
  'SHOW_BOOKINGS',
  'SHOW_BUFFET',
  'KITCHEN_CANCELS',
  'ALERT_TICKETS_SHORT',
  'ALERT_TICKETS_SHORT_AMOUNT',
]
export const usableIn = (all: SettingView[], food: boolean, scope: Scope) =>
  all.filter(
    (s) =>
      (food || (!PART[partOf(s)].food && !FOOD_ONLY.includes(s.name))) && !(scope && s.shopWide),
  )

/** "Từ" hay "Xét trong" đứng một mình không nói gì: kèm tên công tắc của nó. */
export function fullLabel(name: SettingViewName) {
  const { under } = SETTING_TEXT[name]
  return under ? `${labelOf(under)}: ${labelOf(name)}` : labelOf(name)
}
/** Đứng ngoài trang Thiết lập thì "Bàn: Tắt" khó hiểu: nói rõ đó là mục trên menu. */
export const levelLabel = (name: SettingViewName) =>
  name.startsWith('SHOW_') ? `Mục ${labelOf(name)}` : fullLabel(name)
export const settingKey = (name: SettingViewName) => searchKey(fullLabel(name))

/** Đặt riêng mà vẫn đúng mặc định của ngành thì không tính là đã chỉnh. */
export function isEdited(s: SettingView, scope: Scope) {
  const own = ownOf(s, scope)
  return own !== null && own !== s.standard
}

export const MONEY = {
  close: 'Giờ chốt ngày',
  discount: 'Mức giảm giá',
  service: 'Phí dịch vụ',
  rounding: 'Làm tròn tiền mặt',
} as const

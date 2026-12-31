import type { PartnerShop } from '@/api/generated/api'
import { businessDay, shiftDay } from '@/lib/format'

export const STAGES = ['OWNER', 'MENU', 'SHIFT', 'SALE'] as const
export type Stage = (typeof STAGES)[number] | 'SELLING' | 'QUIET'

/** Bấy nhiêu ngày không bán thì coi là nghỉ (docs/specs/PAR-1, quyết định 4). */
const QUIET_DAYS = 7

/** Mốc đầu tiên quán chưa đạt; đã bán thì là đang bán hay nghỉ bán. */
export function stageOf(shop: PartnerShop, today = businessDay()): Stage {
  if (shop.firstSoldAt) {
    return (shop.lastSoldOn ?? '') < shiftDay(today, -QUIET_DAYS) ? 'QUIET' : 'SELLING'
  }
  if (!shop.ownerJoinedAt) return 'OWNER'
  if (!shop.menuAddedAt) return 'MENU'
  return shop.shiftOpenedAt ? 'SALE' : 'SHIFT'
}

/** Sáu việc của một cửa hàng mới; bán lẻ không có bàn (docs/specs/PAR-4, quy tắc 8). */
export const stepsOf = (shop: PartnerShop) => [
  { label: 'Chủ cửa hàng nhận lời', at: shop.ownerJoinedAt },
  { label: 'Có hàng bán', at: shop.menuAddedAt },
  ...(shop.trade === 'RETAIL' ? [] : [{ label: 'Có bàn', at: shop.tablesAddedAt }]),
  { label: 'Có nhân viên', at: shop.staffJoinedAt },
  { label: 'Mở ca đầu tiên', at: shop.shiftOpenedAt },
  { label: 'Bán đơn đầu tiên', at: shop.firstSoldAt },
]

export const isDue = (shop: PartnerShop, today = businessDay()) =>
  !!shop.followUpOn && shop.followUpOn <= today

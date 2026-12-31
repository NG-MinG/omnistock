import type { CommissionLineState } from '@/api/generated/api'
import type { Tone } from '@/components/status-pill'

/** Nói với đại lý vì sao một khoản hoa hồng đã hay chưa trả được (docs/specs/PAR-3). */
export const COMMISSION_STATE: Record<CommissionLineState, { label: string; tone: Tone }> = {
  HELD: { label: 'Đang giữ', tone: 'plain' },
  NOT_SELLING: { label: 'Chờ cửa hàng bán', tone: 'attention' },
  SHOP_SUSPENDED: { label: 'Cửa hàng bị khóa', tone: 'attention' },
  READY: { label: 'Chờ trả', tone: 'busy' },
  PAID: { label: 'Đã trả', tone: 'plain' },
  VOIDED: { label: 'Đã hủy', tone: 'gone' },
  TO_CLAW_BACK: { label: 'Sẽ trừ lại', tone: 'attention' },
  CLAWED_BACK: { label: 'Đã trừ lại', tone: 'gone' },
}

/** Khoản không còn tính cho đại lý: số tiền gạch ngang. */
export const isGone = (state: CommissionLineState) =>
  state === 'VOIDED' || state === 'TO_CLAW_BACK' || state === 'CLAWED_BACK'

export type CommissionStage = 'ALL' | 'WAITING' | 'READY' | 'PAID' | 'GONE'

/** Tám trạng thái gom thành năm nút lọc. */
export const COMMISSION_STAGES: {
  key: CommissionStage
  label: string
  states: CommissionLineState[]
}[] = [
  { key: 'ALL', label: 'Tất cả', states: Object.keys(COMMISSION_STATE) as CommissionLineState[] },
  { key: 'WAITING', label: 'Chưa tới hạn', states: ['HELD', 'NOT_SELLING', 'SHOP_SUSPENDED'] },
  { key: 'READY', label: 'Chờ trả', states: ['READY'] },
  { key: 'PAID', label: 'Đã trả', states: ['PAID'] },
  { key: 'GONE', label: 'Hủy, trừ lại', states: ['VOIDED', 'TO_CLAW_BACK', 'CLAWED_BACK'] },
]

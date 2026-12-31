import {
  BrickWall,
  Handshake,
  type LucideIcon,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Store,
} from 'lucide-react'
import type { MyTenant } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'

export type Line = NonNullable<MyTenant['line']>

/** Phải khớp với máy chủ (docs/specs/TEN-8). */
const LINES: Record<Line, { label: string; icon: LucideIcon }> = {
  GROCERY: { label: 'Tạp hóa, siêu thị nhỏ', icon: ShoppingBasket },
  FASHION: { label: 'Thời trang, giày dép', icon: Shirt },
  COSMETICS: { label: 'Mỹ phẩm, mẹ và bé', icon: Sparkles },
  ELECTRONICS: { label: 'Điện thoại, điện máy', icon: Smartphone },
  MATERIALS: { label: 'Vật liệu, nội thất', icon: BrickWall },
  OTHER: { label: 'Bán lẻ khác', icon: Store },
}
export const LINE_OPTIONS = (Object.keys(LINES) as Line[]).map((value) => ({
  value,
  ...LINES[value],
}))
/** Cửa hàng có từ trước có thể chưa chọn ngành. */
export const lineName = ({ line }: { line?: Line | null }) =>
  line ? LINES[line].label : 'Chưa chọn ngành'

export const fieldIcon = ({ kind, line }: Pick<MyTenant, 'kind' | 'line'>) =>
  kind === 'PARTNER' ? Handshake : line ? LINES[line].icon : Store

type Props = { value: Line | ''; onChange: (line: Line) => void }

/** Ngành để phân loại cửa hàng; không đổi dữ liệu, không đổi mục nào. */
export const TradeChoice = (props: Props) => (
  <ChoiceGrid legend="Ngành hàng" options={LINE_OPTIONS} {...props} />
)

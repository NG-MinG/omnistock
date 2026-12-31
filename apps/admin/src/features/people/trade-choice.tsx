import {
  BrickWall,
  Coffee,
  Handshake,
  Layers,
  type LucideIcon,
  MicVocal,
  Scissors,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Store,
  UtensilsCrossed,
} from 'lucide-react'
import type { MyTenant, MyTenantTrade } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'

export type Line = NonNullable<MyTenant['line']>

/** Nhóm ngành quyết định câu chữ, Bàn và Bếp; phải khớp với máy chủ (docs/specs/TEN-8). */
const LINES: Record<Line, { label: string; trade: MyTenantTrade; icon: LucideIcon }> = {
  GROCERY: { label: 'Tạp hóa, siêu thị nhỏ', trade: 'RETAIL', icon: ShoppingBasket },
  FASHION: { label: 'Thời trang, giày dép', trade: 'RETAIL', icon: Shirt },
  COSMETICS: { label: 'Mỹ phẩm, mẹ và bé', trade: 'RETAIL', icon: Sparkles },
  ELECTRONICS: { label: 'Điện thoại, điện máy', trade: 'RETAIL', icon: Smartphone },
  MATERIALS: { label: 'Vật liệu, nội thất', trade: 'RETAIL', icon: BrickWall },
  SERVICES: { label: 'Salon, spa, sửa chữa', trade: 'RETAIL', icon: Scissors },
  OTHER: { label: 'Bán lẻ khác', trade: 'RETAIL', icon: Store },
  MIXED: { label: 'Vừa ăn uống vừa bán hàng', trade: 'BOTH', icon: Layers },
  EATERY: { label: 'Quán ăn, nhà hàng', trade: 'FOOD', icon: UtensilsCrossed },
  CAFE: { label: 'Cà phê, trà sữa', trade: 'FOOD', icon: Coffee },
  KARAOKE: { label: 'Karaoke, bida', trade: 'FOOD', icon: MicVocal },
}
export const LINE_OPTIONS = (Object.keys(LINES) as Line[]).map((value) => ({
  value,
  ...LINES[value],
}))
const TRADES: Record<MyTenantTrade, string> = {
  FOOD: 'Ăn uống',
  RETAIL: 'Bán lẻ',
  BOTH: 'Cả hai',
}

export const tradeOf = (line: Line) => LINES[line].trade
/** Quán có từ trước có thể chưa chọn ngành cụ thể. */
export const lineName = ({ line, trade }: Pick<MyTenant, 'line' | 'trade'>) =>
  line ? LINES[line].label : TRADES[trade]

const TRADE_ICONS: Record<MyTenantTrade, LucideIcon> = {
  FOOD: UtensilsCrossed,
  RETAIL: Store,
  BOTH: Layers,
}
export const fieldIcon = ({ kind, line, trade }: Pick<MyTenant, 'kind' | 'line' | 'trade'>) =>
  kind === 'PARTNER' ? Handshake : line ? LINES[line].icon : TRADE_ICONS[trade]

type Props = { value: Line | ''; onChange: (line: Line) => void }

/** Ngành đổi câu chữ và mục hiện sẵn; không đụng dữ liệu. */
export const TradeChoice = (props: Props) => (
  <ChoiceGrid legend="Ngành hàng" options={LINE_OPTIONS} {...props} />
)

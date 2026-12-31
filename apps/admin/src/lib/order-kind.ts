import { Bike, type LucideIcon, ScanBarcode, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import type { OrderListEntry } from '@/api/generated/api'

export type OrderKind = OrderListEntry['kind']

export const ORDER_KIND: Record<OrderKind, { label: string; icon: LucideIcon }> = {
  DINE_IN: { label: 'Tại bàn', icon: UtensilsCrossed },
  TAKEAWAY: { label: 'Mang đi', icon: ShoppingBag },
  DELIVERY: { label: 'Giao hàng', icon: Bike },
  COUNTER: { label: 'Tại quầy', icon: ScanBarcode },
}

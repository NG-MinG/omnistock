import { type LucideIcon, Tags, Utensils } from 'lucide-react'
import { say } from './wording'

/** Hình đại diện cho "món" ở quán ăn, "hàng" ở nơi bán lẻ. */
export const itemIcon = (): LucideIcon => (say('món') === 'món' ? Utensils : Tags)

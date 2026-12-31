import {
  Globe,
  type LucideIcon,
  MessageCircle,
  MessagesSquare,
  Package,
  ShoppingBag,
  Store,
  Truck,
  Video,
} from 'lucide-react'
import type { OrderViewChannel } from '@/api/generated/api'
import facebook from '@/assets/logo-kenh/facebook.webp'
import lazada from '@/assets/logo-kenh/lazada.webp'
import shopee from '@/assets/logo-kenh/shopee.webp'
import tiktok from '@/assets/logo-kenh/tiktok.webp'
import zalo from '@/assets/logo-kenh/zalo.webp'

export type SalesChannel = OrderViewChannel

type Channel = {
  value: SalesChannel
  label: string
  icon: LucideIcon
  /** Lớp nền của dấu kênh (`ChannelMark`) và phần của kênh trên thanh chia. */
  mark: string
  /** Logo thật của hãng, nguồn ở `assets/logo-kenh/NGUON.md`. Kênh của chính cửa hàng thì không có. */
  logo?: string
  group: '' | 'Nhắn tin' | 'Sàn'
}

/** Sàn thu tiền của khách rồi trả sau; Zalo, Facebook thì khách trả thẳng (docs/specs/CHN-0). */
const ALL: Channel[] = [
  {
    value: 'DIRECT',
    label: 'Tại cửa hàng',
    icon: Store,
    mark: 'bg-ch-shop',
    group: '',
  },
  { value: 'WEB', label: 'Web', icon: Globe, mark: 'bg-ch-web', group: '' },
  {
    value: 'ZALO',
    label: 'Zalo',
    icon: MessageCircle,
    mark: 'bg-ch-zalo',
    logo: zalo,
    group: 'Nhắn tin',
  },
  {
    value: 'FACEBOOK',
    label: 'Facebook',
    icon: MessagesSquare,
    mark: 'bg-ch-facebook',
    logo: facebook,
    group: 'Nhắn tin',
  },
  {
    value: 'SHOPEE',
    label: 'Shopee',
    icon: ShoppingBag,
    mark: 'bg-ch-shopee',
    logo: shopee,
    group: 'Sàn',
  },
  {
    value: 'TIKTOK_SHOP',
    label: 'TikTok Shop',
    icon: Video,
    mark: 'bg-ch-tiktok',
    logo: tiktok,
    group: 'Sàn',
  },
  {
    value: 'LAZADA',
    label: 'Lazada',
    icon: Package,
    mark: 'bg-ch-lazada',
    logo: lazada,
    group: 'Sàn',
  },
]

export const CHANNELS = ALL

/** Đơn web do khách tự gửi, người bán không tự gõ (docs/specs/ORD-3). */
export const TYPED_CHANNELS = ALL.filter((c) => c.value !== 'WEB')

export const channelOf = (channel: SalesChannel): Channel =>
  ALL.find((c) => c.value === channel) ?? (ALL[0] as Channel)

/** Bên đang giữ tiền hộ cửa hàng: sàn, hoặc đơn vị giao hàng. */
export const holderOf = (h: {
  channel?: SalesChannel | null
  courier?: string | null
}): Pick<Channel, 'label' | 'icon' | 'mark' | 'logo'> =>
  h.channel
    ? channelOf(h.channel)
    : { label: h.courier ?? 'Đơn vị giao hàng', icon: Truck, mark: 'bg-ch-courier' }

/** Bán theo giá tại cửa hàng, chỉ chọn được bán hay không. */
export const atShop = (channel: SalesChannel) => channel === 'DIRECT'

export const isMarketplace = (channel: SalesChannel) => channelOf(channel).group === 'Sàn'

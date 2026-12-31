import {
  Bike,
  Globe,
  type LucideIcon,
  MessageCircle,
  MessagesSquare,
  Package,
  QrCode,
  ShoppingBag,
  Store,
  Truck,
  Video,
} from 'lucide-react'
import type { OrderViewChannel } from '@/api/generated/api'
import facebook from '@/assets/logo-kenh/facebook.webp'
import grabfood from '@/assets/logo-kenh/grabfood.webp'
import lazada from '@/assets/logo-kenh/lazada.webp'
import shopee from '@/assets/logo-kenh/shopee.webp'
import shopeefood from '@/assets/logo-kenh/shopeefood.webp'
import tiktok from '@/assets/logo-kenh/tiktok.webp'
import zalo from '@/assets/logo-kenh/zalo.webp'
import { say } from './wording'

export type SalesChannel = OrderViewChannel

type Channel = {
  value: SalesChannel
  label: string
  icon: LucideIcon
  /** Lớp nền của dấu kênh (`ChannelMark`) và phần của kênh trên thanh chia. */
  mark: string
  /** Logo thật của hãng, nguồn ở `assets/logo-kenh/NGUON.md`. Kênh của chính quán thì không có. */
  logo?: string
  group: '' | 'Nhắn tin' | 'Sàn'
}

/** Sàn thu tiền của khách rồi trả sau; Zalo, Facebook thì khách trả thẳng (docs/specs/CHN-0). */
const ALL: Channel[] = [
  {
    value: 'DIRECT',
    get label() {
      return say('Tại quán')
    },
    icon: Store,
    mark: 'bg-ch-shop',
    group: '',
  },
  { value: 'QR', label: 'Khách quét QR', icon: QrCode, mark: 'bg-ch-qr', group: '' },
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
  {
    value: 'GRABFOOD',
    label: 'GrabFood',
    icon: Bike,
    mark: 'bg-ch-grab',
    logo: grabfood,
    group: 'Sàn',
  },
  {
    value: 'SHOPEEFOOD',
    label: 'ShopeeFood',
    icon: Bike,
    mark: 'bg-ch-food',
    logo: shopeefood,
    group: 'Sàn',
  },
]

const FOOD_ONLY: SalesChannel[] = ['QR', 'GRABFOOD', 'SHOPEEFOOD']

export const channelsFor = (food: boolean) =>
  food ? ALL : ALL.filter((c) => !FOOD_ONLY.includes(c.value))

/** Đơn web, đơn QR do khách tự gửi, người bán không tự gõ (docs/specs/ORD-3). */
export const typedChannelsFor = (food: boolean) =>
  channelsFor(food).filter((c) => c.value !== 'WEB' && c.value !== 'QR')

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

/** Bán theo giá tại quán, chỉ chọn được bán hay không. */
export const atShop = (channel: SalesChannel) => channel === 'DIRECT' || channel === 'QR'

export const isMarketplace = (channel: SalesChannel) => channelOf(channel).group === 'Sàn'

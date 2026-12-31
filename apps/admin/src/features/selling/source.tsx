import type { Buffet, StoreMenu } from '@/api/generated/api'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Input } from '@/components/ui/input'
import { channelOf, isMarketplace, type SalesChannel, typedChannelsFor } from '@/lib/channels'
import { servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { withTickets } from './buffet'

/** Đơn tới từ đâu: kênh, mã trên sàn, tên gọi khách. */
export type Source = { channel: SalesChannel; code: string; guest: string }

export const AT_SHOP: Source = { channel: 'DIRECT', code: '', guest: '' }

/** Cùng quy tắc với máy chủ. */
const CODE = /^[A-Za-z0-9][A-Za-z0-9._/-]{2,29}$/

export function sourceProblem({ channel, code }: Source): string | undefined {
  if (!isMarketplace(channel)) return undefined
  if (!code.trim()) return `Nhập mã đơn trên ${channelOf(channel).label}`
  return CODE.test(code.trim())
    ? undefined
    : 'Mã đơn gồm 3 tới 30 chữ, số, không dấu, không khoảng trắng'
}

export const sourceBody = ({ channel, code, guest }: Source) => ({
  channel,
  ...(isMarketplace(channel)
    ? { channelCode: code.trim() }
    : guest.trim() && { guest: guest.trim() }),
})

/**
 * Chỉ các món và tùy chọn bán ở kênh, với giá của kênh. Món chưa đặt giá kênh thì giữ giá tại quán.
 * `buffet`: vé của bàn đang gọi món; nơi khác không có vé nên không có món chỉ bán kèm vé.
 */
export function menuOn(all: StoreMenu, channel: SalesChannel, buffet?: Buffet | null): StoreMenu {
  const menu = withTickets(all, buffet)
  const sold = new Set(
    menu.categories.flatMap((c) =>
      c.items
        .filter((i) => !i.notSoldOn.includes(channel) && !i.lacksOptionsOn.includes(channel))
        .map((i) => i.id),
    ),
  )
  const optionGroups = menu.optionGroups.map((g) => ({
    ...g,
    options: g.options.filter((o) => !o.notSoldOn.includes(channel)),
  }))
  // Nhóm bắt buộc mà các tùy chọn của kênh đều hết thì món hết ở kênh này.
  const lacking = new Set(
    optionGroups
      .filter((g) => g.options.filter((o) => !o.soldOut).length < g.minSelect)
      .map((g) => g.id),
  )
  return {
    ...menu,
    optionGroups,
    products: menu.products.map((p) => ({
      ...p,
      variants: p.variants.filter((v) => sold.has(v.itemId)),
    })),
    categories: menu.categories.map((c) => ({
      ...c,
      items: c.items.flatMap((found) => {
        if (!sold.has(found.id)) return []
        const out = found.optionGroupIds.some((id) => lacking.has(id))
        const i = out ? { ...found, soldOut: true } : found
        const own = i.channelPrices.find((p) => p.channel === channel)
        // Giá riêng của kênh là giá thường ở kênh đó, trừ khi có lịch đang đổi giá.
        const usualPrice = own && !own.schedule ? own.price : i.usualPrice
        return own ? { ...i, price: own.price, schedule: own.schedule ?? null, usualPrice } : i
      }),
    })),
  }
}

type Props = {
  source: Source
  onChange: (source: Source) => void
  /** Đơn đã nằm trên máy chủ thì không đổi được nữa. */
  locked?: boolean
  /** Bán tại chỗ cũng hỏi tên, vì phải gọi khách tới lấy. */
  asksGuest?: boolean
}

export function SourceFields({ source, onChange, locked = false, asksGuest = false }: Props) {
  const { trade } = useTenant()
  const market = isMarketplace(source.channel)
  const guest = !market && (asksGuest || source.channel !== 'DIRECT')
  return (
    <div className={`grid gap-3 ${market || guest ? 'grid-cols-2' : ''}`}>
      <LabeledField label="Bán qua">
        {(c) => (
          <PickOne
            {...c}
            options={typedChannelsFor(servesFood(trade))}
            value={source.channel}
            disabled={locked}
            onChange={(channel) => onChange({ ...source, channel, code: '' })}
          />
        )}
      </LabeledField>
      {market && (
        <LabeledField label="Mã đơn trên sàn" required>
          {(c) => (
            <Input
              placeholder={
                source.channel === 'GRABFOOD' || source.channel === 'SHOPEEFOOD'
                  ? 'GF-123'
                  : '241224ABC123'
              }
              {...c}
              value={source.code}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={locked}
              onChange={(e) => onChange({ ...source, code: e.target.value })}
            />
          )}
        </LabeledField>
      )}
      {guest && (
        <LabeledField label="Tên gọi khách">
          {(c) => (
            <Input
              placeholder="Anh Nam, áo xanh"
              {...c}
              value={source.guest}
              maxLength={40}
              autoComplete="off"
              disabled={locked}
              onChange={(e) => onChange({ ...source, guest: e.target.value })}
            />
          )}
        </LabeledField>
      )}
    </div>
  )
}

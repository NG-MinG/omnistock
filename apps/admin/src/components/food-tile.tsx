import { foodIcon } from '@omnistock/shared/food-icon'
import { Package, Scissors, Ticket } from 'lucide-react'
import { useState } from 'react'
import { itemIcon } from '@/lib/item-icon'
import { samplePhoto } from '@/lib/sample-photo'
import { useTenant } from '@/session/tenant'

type Kind = 'dish' | 'stock' | 'service' | 'ticket'

type Props = {
  name: string
  photoId?: string | null | undefined
  kind?: Kind
  quiet?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** Khung riêng, thay cho `size`. */
  box?: string
}

/** Hình cho thứ chưa có ảnh: món nấu, hàng trong kho, hay dịch vụ. */
export const tileKind = (goods: { service?: boolean | null } | null | undefined): Kind =>
  goods ? (goods.service ? 'service' : 'stock') : 'dish'

const BOX = { sm: 'size-9 rounded-paper', md: 'size-12 rounded-lg', lg: 'size-16 rounded-tile' }
const ICON = { sm: 'size-4.5', md: 'size-5.5', lg: 'size-6' }

export const photoUrl = (tenantId: string, photoId: string, size: 'small' | 'large' = 'small') =>
  `/api/v1/public/photos/${tenantId}/${photoId}/${size}`

/** Ảnh của món, nguyên liệu. Chưa có thì ảnh mẫu theo tên, tên lạ thì biểu tượng. */
export function FoodTile({ name, photoId, kind = 'dish', quiet, size = 'md', box }: Props) {
  const tenant = useTenant()
  const [broken, setBroken] = useState<string>()
  const own = photoId && broken !== photoId
  const src = own
    ? photoUrl(tenant.id, photoId)
    : kind === 'ticket'
      ? undefined
      : samplePhoto(name)?.small
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={48}
        height={48}
        loading="lazy"
        {...(own && { onError: () => setBroken(photoId) })}
        className={`shrink-0 bg-secondary object-cover ${box ?? BOX[size]} ${quiet ? 'opacity-60 grayscale' : ''}`}
      />
    )
  }
  const Icon =
    kind === 'ticket'
      ? Ticket
      : kind === 'service'
        ? Scissors
        : (foodIcon(name) ?? (kind === 'dish' ? itemIcon() : Package))
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center ${box ?? BOX[size]} ${quiet ? 'bg-secondary text-muted-foreground' : 'bg-tint text-primary'}`}
    >
      <Icon className={box ? 'size-5.5 sm:size-[min(2.25rem,60%)]' : ICON[size]} />
    </span>
  )
}

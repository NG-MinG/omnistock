import { foodIcon } from '@omnistock/shared/food-icon'
import { Package } from 'lucide-react'
import { useState } from 'react'

type Props = {
  tenantId: string
  photoId: string | null | undefined
  size: 'small' | 'large'
  className: string
  /** Hiện trọn ảnh trên nền trắng, dùng cho logo. */
  whole?: boolean
  /** Tên mặt hàng: chưa có ảnh hay tải hỏng thì hiện hình gợi nhớ theo tên. Không có thì ẩn hẳn. */
  name?: string
}

/** Ảnh mặt hàng, logo. */
export function Photo({ tenantId, photoId, size, className, whole, name }: Props) {
  const [broken, setBroken] = useState<string>()
  if (!photoId || broken === photoId) {
    if (!name) return null
    const Icon = foodIcon(name) ?? Package
    return (
      <span aria-hidden className={`grid place-items-center bg-tint text-primary ${className}`}>
        <Icon className="size-[min(2.5rem,50%)]" strokeWidth={1.5} />
      </span>
    )
  }
  return (
    <img
      src={`/api/v1/public/photos/${tenantId}/${photoId}/${size}`}
      alt=""
      width={size === 'small' ? 320 : 1200}
      height={size === 'small' ? 320 : 900}
      loading="lazy"
      onError={() => setBroken(photoId)}
      className={`${whole ? 'bg-white object-contain' : 'bg-secondary object-cover'} ${className}`}
    />
  )
}

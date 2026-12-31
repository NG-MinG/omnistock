import { useState } from 'react'
import type { MyTenant } from '@/api/generated/api'
import { photoUrl } from '@/components/food-tile'

type Props = { tenant: MyTenant; className?: string }

const TONES = [
  'bg-who-1 text-who-1-ink',
  'bg-who-2 text-who-2-ink',
  'bg-who-3 text-who-3-ink',
  'bg-who-4 text-who-4-ink',
  'bg-who-5 text-who-5-ink',
] as const

/** Mỗi lĩnh vực một sắc cố định, để lướt qua là nhận ra nhóm. */
const TONE_OF: Partial<Record<NonNullable<MyTenant['line']>, 0 | 1 | 2 | 3 | 4>> = {
  CAFE: 2,
  KARAOKE: 3,
  GROCERY: 2,
  FASHION: 3,
  COSMETICS: 3,
  ELECTRONICS: 1,
  MATERIALS: 4,
  SERVICES: 1,
  MIXED: 4,
}
const toneOf = ({ kind, line }: MyTenant) =>
  TONES[kind === 'PARTNER' ? 4 : ((line && TONE_OF[line]) ?? 0)]

/** Logo hiện trọn trên nền trắng. Chưa có hay tải hỏng thì hiện chữ cái đầu của tên quán. */
export function ShopLogo({ tenant, className = 'size-8 rounded-paper text-sm' }: Props) {
  const [broken, setBroken] = useState<string>()
  const { logoId } = tenant
  if (logoId && broken !== logoId) {
    return (
      <img
        src={photoUrl(tenant.id, logoId)}
        alt=""
        width={64}
        height={64}
        onError={() => setBroken(logoId)}
        className={`shrink-0 border bg-white object-contain ${className}`}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={`display grid shrink-0 place-items-center ${toneOf(tenant)} ${className}`}
    >
      {tenant.name.trim()[0]?.toUpperCase()}
    </span>
  )
}

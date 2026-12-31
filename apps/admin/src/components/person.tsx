import { useQuery } from '@tanstack/react-query'
import { httpFile } from '@/api/http'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { initials } from '@/lib/initials'
import { toDataUrl } from '@/lib/photo'

type Props = {
  name: string
  size?: 'default' | 'sm' | 'lg'
  quiet?: boolean
  /** Nhân viên có ảnh: chỉ người quản lý họ mới tải được (TEN-7). */
  photo?: StaffPhoto | undefined
}

export type StaffPhoto = { userId: string; photoId: string }

const SHADES = [
  'bg-who-1 text-who-1-ink',
  'bg-who-2 text-who-2-ink',
  'bg-who-3 text-who-3-ink',
  'bg-who-4 text-who-4-ink',
  'bg-who-5 text-who-5-ink',
]

/** Cùng tên thì cùng sắc ở mọi màn, nên mắt quen dần với từng người. */
function shadeOf(name: string) {
  let sum = 0
  for (const letter of name.normalize('NFC')) sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) >>> 0
  return SHADES[sum % SHADES.length]
}

/** Ảnh, hoặc hai chữ cái đầu trên nền màu riêng, để nhận ra người khi lướt mắt. */
export function PersonIcon({ name, size = 'default', quiet, photo }: Props) {
  const src = useStaffPhoto(photo)
  return (
    <Avatar size={size} aria-hidden className="after:hidden">
      {src ? (
        <img
          src={src}
          alt=""
          className={`size-full rounded-full object-cover ${quiet ? 'opacity-60 grayscale' : ''}`}
        />
      ) : (
        // Chữ vẽ bằng CSS: chỉ là hình, không phải tên của nút chứa nó.
        <AvatarFallback
          data-initials={initials(name)}
          className={`before:content-[attr(data-initials)] font-medium text-xs uppercase group-data-[size=lg]/avatar:text-sm group-data-[size=sm]/avatar:text-[0.625rem] ${quiet ? 'bg-secondary text-muted-foreground' : shadeOf(name)}`}
        />
      )}
    </Avatar>
  )
}

/** Đường ảnh kín cần mã đăng nhập nên không đặt thẳng vào `<img>` được. */
export function useStaffPhoto(photo: StaffPhoto | undefined) {
  const { data } = useQuery({
    queryKey: ['staff-photo', photo?.userId, photo?.photoId],
    queryFn: async ({ signal }) =>
      toDataUrl(await httpFile(`/api/v1/members/${photo?.userId}/photo/small`, signal)),
    enabled: !!photo,
    staleTime: Number.POSITIVE_INFINITY, // đổi ảnh là đổi mã
  })
  return data
}

/** Người làm, trong một ô của bảng. */
export function Person({ name }: { name: string }) {
  return (
    <span className="flex max-w-40 items-center gap-2" title={name}>
      <PersonIcon name={name} size="sm" />
      <span className="truncate">{name}</span>
    </span>
  )
}

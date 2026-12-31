import { Info, Lock, LogIn, type LucideIcon, SearchX, TriangleAlert, WifiOff } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { ApiError } from '@/api/http'
import { SecondFactorNotice } from '@/components/second-factor'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { isUnreachable } from '@/lib/connection'
import { errorText, needsSecondFactor } from '@/lib/form'
import { say } from '@/lib/wording'
import { signIn } from '@/session/session'

type MessageProps = {
  title: string
  icon?: LucideIcon
  detail?: ReactNode
  action?: ReactNode
}

/** Cả màn chỉ có một điều để nói: hình, một câu, một việc làm tiếp. */
export function Message({ title, icon: Icon = Info, detail, action }: MessageProps) {
  return (
    <div
      className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center"
      role="status"
    >
      <span className="grid size-16 place-items-center rounded-full bg-tint text-primary">
        <Icon aria-hidden className="size-8" />
      </span>
      <h1 className="display text-lg">{title}</h1>
      {detail && <p className="text-balance text-muted-foreground">{detail}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}

type Shape = 'list' | 'rows' | 'tiles' | 'lanes' | 'figures' | 'detail'

/**
 * Khung xương đúng hình của màn sắp hiện, để lúc có dữ liệu thì bố cục không nhảy.
 * `detail` là một đơn, một bàn: hai ngăn. `rows` dùng bên trong phiếu; các hình khác có cả đầu trang. Hiện chậm 200 ms để mạng nhanh không bị nháy.
 */
export function LoadingPage({ shape = 'list' }: { shape?: Shape }) {
  return (
    <div className="fade-in animate-in fill-mode-both delay-200" aria-busy>
      <span className="sr-only">Đang tải</span>
      {shape !== 'rows' && (
        <div className="bleed pad flex min-h-15 items-center justify-between border-b md:min-h-18">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      )}
      {shape === 'figures' && (
        <div className="bleed grid grid-cols-3 border-b lg:grid-cols-4">
          {['w-40', 'w-24', 'w-24', 'w-24'].map((width, i) => (
            <div
              key={i}
              className={`pad flex flex-col gap-3 py-5 ${i === 0 ? 'max-lg:col-span-3' : ''}`}
            >
              <Skeleton className="h-4 w-16" />
              <Skeleton className={`h-7 max-w-full ${width}`} />
            </div>
          ))}
        </div>
      )}
      {(shape === 'list' || shape === 'tiles') && (
        <div className="bleed pad flex gap-2 border-b py-3">
          <Skeleton className="h-10 w-56 rounded-lg" />
          {['w-20', 'w-24', 'w-20'].map((width, i) => (
            <Skeleton key={i} className={`h-9 rounded-full max-md:hidden ${width}`} />
          ))}
        </div>
      )}
      {shape === 'tiles' && (
        <div className="grid grid-cols-2 gap-2.5 py-5 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-30 rounded-tile" />
          ))}
        </div>
      )}
      {shape === 'lanes' && (
        <div className="grid grid-cols-1 gap-4 py-4 md:grid-cols-3">
          {['h-40', 'h-52', 'h-36'].map((height) => (
            <Skeleton key={height} className={`rounded-tile ${height}`} />
          ))}
        </div>
      )}
      {shape === 'detail' && (
        <div className="split lg:grid lg:grid-cols-[minmax(0,1fr)_23rem]">
          <div>
            {[60, 45, 52, 38].map((width) => (
              <div key={width} className="flex h-18 items-center justify-between gap-6 border-b">
                <Skeleton className="h-4" style={{ width: `${width}%` }} />
                <Skeleton className="h-4 w-20 shrink-0" />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4 py-5 lg:border-l">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-48 max-w-full" />
            <Skeleton className="h-12 rounded-lg" />
          </div>
        </div>
      )}
      {(shape === 'list' || shape === 'rows' || shape === 'figures') &&
        [70, 50, 62, 44, 56].map((width) => (
          <div key={width} className="flex h-14 items-center gap-3 border-b last:border-b-0">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1">
              <Skeleton className="h-4" style={{ width: `${width}%` }} />
            </span>
            <Skeleton className="h-4 w-20 shrink-0" />
          </div>
        ))}
    </div>
  )
}

export function NotFoundPage() {
  return (
    <Message
      icon={SearchX}
      title="Không tìm thấy trang này"
      detail="Đường dẫn sai hoặc mục này không còn."
      action={<Button onClick={() => location.assign('/')}>Về trang đầu</Button>}
    />
  )
}

/** Không nêu lý do: người đang đọc có thể là kẻ chiếm tài khoản của quán (TEN-5). */
export const SUSPENDED = {
  icon: Lock,
  get title() {
    return say('Quán đang tạm khóa')
  },
  get detail() {
    return say('Liên hệ Omnistock để mở lại. Đơn, tiền và kho của quán vẫn còn nguyên.')
  },
}

export const NoAccess = () => (
  <Message
    icon={Lock}
    title="Bạn không có quyền xem phần này"
    detail={say('Cần dùng phần này thì nhờ chủ quán đổi vai trò cho bạn.')}
  />
)

const RETRY = 5_000

/** Chưa kịp có số liệu nào thì đã mất kết nối. Tự thử lại, người dùng không phải bấm. */
function Offline({ retry }: { retry: () => void }) {
  const latest = useRef(retry)
  useEffect(() => {
    latest.current = retry
  })
  useEffect(() => {
    const again = () => latest.current()
    const timer = setInterval(again, RETRY)
    addEventListener('online', again)
    return () => {
      clearInterval(timer)
      removeEventListener('online', again)
    }
  }, [])
  return (
    <Message
      icon={WifiOff}
      title="Chưa kết nối được máy chủ"
      detail="Kiểm tra Wi-Fi hoặc 4G. Trang tự mở ra khi có kết nối."
      action={<Button onClick={retry}>Thử lại ngay</Button>}
    />
  )
}

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  if (error instanceof ApiError && error.status === 401) {
    return (
      <Message
        icon={LogIn}
        title="Phiên đăng nhập đã hết"
        action={<Button onClick={() => signIn()}>Đăng nhập lại</Button>}
      />
    )
  }
  if (needsSecondFactor(error)) {
    // Vừa được giao vai trò chủ quán trong lúc đang làm.
    return (
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 py-16">
        <h2 className="font-medium text-lg">Cần xác thực hai lớp</h2>
        <SecondFactorNotice />
      </div>
    )
  }
  if (error instanceof ApiError && error.code === 'TENANT_SUSPENDED')
    return <Message {...SUSPENDED} />
  if (error instanceof ApiError && error.status === 403) return <NoAccess />
  if (isUnreachable(error)) return <Offline retry={retry} />
  return (
    <Message
      icon={TriangleAlert}
      title="Chưa tải được"
      detail={errorText(error)}
      action={<Button onClick={retry}>Thử lại</Button>}
    />
  )
}

export const RouteErrorPage = ({ error, reset }: { error: unknown; reset: () => void }) => (
  <LoadError error={error} retry={reset} />
)

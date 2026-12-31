import { ApiError, request, send } from '@omnistock/shared/request'
import { watched } from '@/lib/connection'

export { ApiError }

type Session = { token: () => Promise<string>; tenantId: () => string | null }
let session: Session | undefined
export const configureHttp = (s: Session) => {
  session = s
}

export async function http<T>(url: string, init: RequestInit = {}): Promise<T> {
  return watched(request<T>(url, await signed(init)))
}

/** Tệp cần đăng nhập mới xem được, nên thẻ `<img>` không tự tải nổi. */
export async function httpFile(url: string, signal: AbortSignal): Promise<Blob> {
  return (await watched(send(url, await signed({ signal })))).blob()
}

async function signed(init: RequestInit): Promise<RequestInit> {
  if (!session) throw new Error('Chưa cấu hình phiên đăng nhập')
  // Đọc cửa hàng trước khi chờ token: trong lúc chờ, người dùng có thể đã chuyển cửa hàng.
  const tenantId = session.tenantId()
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${await session.token()}`)
  if (tenantId) headers.set('X-Tenant-ID', tenantId)

  return { ...init, headers }
}

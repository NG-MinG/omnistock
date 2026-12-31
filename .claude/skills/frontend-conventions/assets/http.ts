export type FieldError = { field: string; message: string }

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: FieldError[] = [],
  ) {
    super(message)
  }
}

type Session = { token: () => Promise<string>; tenantId: () => string | null }
let session: Session | undefined
export const configureHttp = (s: Session) => {
  session = s
}

export async function http<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (!session) throw new Error('Chưa cấu hình phiên đăng nhập')
  // Đọc quán trước khi chờ token: trong lúc chờ, người dùng có thể đã chuyển quán.
  const tenantId = session.tenantId()
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${await session.token()}`)
  if (tenantId) headers.set('X-Tenant-ID', tenantId)

  let res: Response
  try {
    res = await fetch(url, { ...init, headers })
  } catch (e) {
    if (init.signal?.aborted) throw e
    throw new ApiError(0, 'NETWORK', 'Không kết nối được. Kiểm tra mạng rồi thử lại.')
  }
  if (res.ok) {
    const body = await res.text() // 204, hoặc 200 khi gửi lại, có thể rỗng
    return (body ? JSON.parse(body) : undefined) as T
  }

  // 401 và 403 có thể không có body
  const p = await res.json().catch(() => ({}))
  const fallback = res.status === 403 ? 'Bạn không có quyền làm việc này.' : 'Có lỗi xảy ra. Thử lại sau.'
  throw new ApiError(res.status, p.code ?? `HTTP_${res.status}`, p.detail ?? fallback, p.errors ?? [])
}

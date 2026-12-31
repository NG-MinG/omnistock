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

/** Gọi API cùng tên miền, nhận JSON. */
export async function request<T>(url: string, init: RequestInit): Promise<T> {
  const body = await (await send(url, init)).text() // 204, hoặc 200 khi gửi lại, có thể rỗng
  return (body ? JSON.parse(body) : undefined) as T
}

/** Mọi thất bại thành ApiError với câu tiếng Việt hiện được. */
export async function send(url: string, init: RequestInit): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (e) {
    if (init.signal?.aborted) throw e
    throw new ApiError(0, 'NETWORK', 'Không kết nối được. Kiểm tra mạng rồi thử lại.')
  }
  if (res.ok) return res

  // 401 và 403 có thể không có body
  const p = await res.json().catch(() => ({}))
  const fallback =
    res.status === 403 ? 'Bạn không có quyền làm việc này.' : 'Có lỗi xảy ra. Thử lại sau.'
  throw new ApiError(
    res.status,
    p.code ?? `HTTP_${res.status}`,
    p.detail ?? fallback,
    p.errors ?? [],
  )
}

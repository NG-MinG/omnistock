import { request } from '@omnistock/shared/request'
import type { Visit } from '@/visit'

let visit: Visit | undefined
export const configureHttp = (v: Visit) => {
  visit = v
}

const HEADERS = { table: 'X-Table-Code', shop: 'X-Shop-Code', bill: 'X-Bill-Code' }

/** Mã bàn, mã cửa hàng, mã phiếu đi trong header, không nằm trong đường dẫn, để không vào log máy chủ. */
export async function http<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (!visit) throw new Error('Chưa đọc mã trong đường dẫn')
  const headers = new Headers(init.headers)
  headers.set(HEADERS[visit.place], visit.code)
  headers.set('X-Guest-Key', visit.key)
  return request<T>(url, { ...init, headers })
}

/** Chỉ nhận đường dẫn trong ứng dụng, để đăng nhập xong không bị đưa sang trang lạ. */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value) return '/'
  try {
    const url = new URL(value, location.origin)
    if (url.origin !== location.origin || url.pathname.startsWith('//')) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

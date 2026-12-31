const KEY = 'xem.quan-gan-day'
const MOST = 20

/** Cửa hàng mở gần đây trên máy này, mới nhất trước. Chỉ giữ mã cửa hàng, không giữ tên, giờ hay dữ liệu. */
export function recentShops(): string[] {
  try {
    return (localStorage.getItem(KEY) ?? '').split(',').filter(Boolean)
  } catch {
    return [] // trình duyệt chặn lưu
  }
}

export function rememberShop(id: string) {
  try {
    const next = [id, ...recentShops().filter((s) => s !== id)].slice(0, MOST)
    localStorage.setItem(KEY, next.join(','))
  } catch {
    // Không nhớ được thì chỉ mất mục "Mở gần đây".
  }
}

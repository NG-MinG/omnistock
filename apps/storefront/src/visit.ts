export type Visit = { place: 'table' | 'shop' | 'bill'; code: string; key: string }

/**
 * Phần sau dấu # của đường dẫn trong QR: `#<mã>` là bàn, `#shop=<mã>` là trang đặt hàng, `#bill=<mã>` là
 * phiếu cần lấy hóa đơn. Khóa điện thoại nằm ở localStorage để mở lại trang vẫn thấy đơn của mình. Mỗi bàn, mỗi cửa hàng một khóa
 * khác, nên không nối được một người qua nhiều quán. Khóa bàn chỉ giữ bàn sau cùng: khách rời bàn là
 * hết dùng; khóa cửa hàng giữ lại để khách quen còn xem được đơn cũ.
 */
export function readVisit(hash: string, storage: Storage | undefined): Visit | null {
  const [, named, code] = /^#(shop=|bill=)?([A-Za-z0-9_-]{43})$/.exec(hash) ?? []
  if (!code) return null
  const place = named === 'shop=' ? 'shop' : named ? 'bill' : 'table'
  const stored = place === 'table' ? 'omnistock.ban' : `omnistock.${place}.${code}`
  try {
    const known: unknown = JSON.parse(storage?.getItem(stored) ?? 'null')
    if (isKnown(known) && known.code === code) return { place, code, key: known.key }
  } catch {
    // Dữ liệu cũ hỏng, hoặc trình duyệt chặn lưu: tạo khóa mới.
  }
  const key = crypto.randomUUID()
  try {
    storage?.setItem(stored, JSON.stringify({ code, key }))
  } catch {
    // Không lưu được thì vẫn gọi món được tới khi đóng trang.
  }
  return { place, code, key }
}

const isKnown = (value: unknown): value is { code: string; key: string } =>
  typeof value === 'object' &&
  value !== null &&
  'code' in value &&
  'key' in value &&
  typeof value.code === 'string' &&
  typeof value.key === 'string'

/** Một số trình duyệt ném lỗi ngay khi đọc `localStorage`. */
export function safeStorage(): Storage | undefined {
  try {
    return localStorage
  } catch {
    return undefined
  }
}

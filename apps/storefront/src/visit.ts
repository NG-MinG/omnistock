export type Visit = { place: 'shop' | 'bill'; code: string; key: string }

/**
 * Phần sau dấu # của đường dẫn trong QR: `#shop=<mã>` là trang đặt hàng (có thể kèm `&from=`, `&item=`), `#bill=<mã>` là
 * phiếu cần lấy hóa đơn. Khóa điện thoại nằm ở localStorage để mở lại trang vẫn thấy đơn của mình. Mỗi cửa hàng một khóa
 * khác, nên không nối được một người qua nhiều cửa hàng.
 */
export function readVisit(hash: string, storage: Storage | undefined): Visit | null {
  const [, shop, , code] =
    /^#(?:(shop)=(?=[^&]+(?:&|$))|(bill)=(?=[^&]+$))([A-Za-z0-9_-]{43})(?:&.*)?$/.exec(hash) ?? []
  if (!code) return null
  const place = shop ? 'shop' : 'bill'
  const stored = `omnistock.${place}.${code}`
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
    // Không lưu được thì vẫn đặt hàng được tới khi đóng trang.
  }
  return { place, code, key }
}

export type ShopLink = {
  /** Trống là đường dẫn thường. */
  channel?: 'FACEBOOK' | 'ZALO'
  /** Mặt hàng trong bài đăng. */
  item?: string
}

const CHANNELS = { facebook: 'FACEBOOK', zalo: 'ZALO' } as const
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/

/** Phần theo sau mã trang: `&from=facebook&item=<mặt hàng>`. Chữ lạ thì bỏ qua, trang vẫn mở. */
export function readShopLink(hash: string): ShopLink {
  const extra = new URLSearchParams(hash.slice(hash.indexOf('&') + 1 || hash.length))
  const from = extra.get('from')
  const item = extra.get('item')
  return {
    ...(from &&
      Object.hasOwn(CHANNELS, from) && { channel: CHANNELS[from as 'facebook' | 'zalo'] }),
    ...(item && UUID.test(item) && { item }),
  }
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

/** Nơi liên hệ, đọc lúc đóng gói. Chưa có thì trang nói thẳng là chưa có, không bịa số. */
const env = (name: string) => process.env[name]?.trim() || undefined

export const phone = env('CONTACT_PHONE')
/** Địa chỉ trang Zalo: https://zalo.me/… */
export const zalo = env('CONTACT_ZALO')
export const email = env('CONTACT_EMAIL')
/** Tên pháp nhân và địa chỉ, hiện ở chân trang khi có. */
export const company = env('CONTACT_COMPANY')
export const address = env('CONTACT_ADDRESS')

export const telHref = phone && `tel:${phone.replace(/[^\d+]/g, '')}`
export const reachable = Boolean(phone || zalo || email)
/** Đích của mọi nút đăng ký: form ở cuối trang đầu. */
export const contactUrl = '/#contact'
export const isPublic = process.env.SITE_INDEX === 'true'

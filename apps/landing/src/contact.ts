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
/** Gửi đăng ký thẳng vào hệ thống (docs/specs/LND-1). Tắt thì form chỉ soạn tin để tự gửi. */
export const keepsRequests = process.env.PILOT_FORM === 'true'
/** Ngày của lời đồng ý trong form. Đổi câu chữ thì đổi ngày, để biết ai đã đồng ý bản nào. */
export const consentVersion = '2026-12-28'
export const isPublic = process.env.SITE_INDEX === 'true'

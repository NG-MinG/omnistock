/** Đích của nút đăng ký. Chỉ đọc lúc đóng gói; máy cá nhân chưa có thì trỏ xuống cuối trang. */
export const contactUrl = process.env.CONTACT_URL ?? '#contact'
export const isPublic = process.env.SITE_INDEX === 'true'

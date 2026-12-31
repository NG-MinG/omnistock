/** Sáu đơn mẫu, mỗi nghề một đơn, mỗi đơn một kênh. Số liệu là ví dụ. */
export const sales = [
  { what: 'Áo thun cỡ M', where: 'Shopee', price: '189.000' },
  { what: '2 bún bò Huế', where: 'Bàn 5', price: '110.000' },
  { what: 'Mì, nước suối', where: 'Tại quầy', price: '64.000' },
  { what: 'Kem chống nắng', where: 'Facebook', price: '245.000' },
  { what: '3 cà phê sữa', where: 'GrabFood', price: '87.000' },
  { what: 'Cắt, gội', where: 'Zalo', price: '120.000' },
] as const

/** Cứ 50 khung hình có một đơn vào sổ; hết sáu đơn thì phim quay lại đầu, không thấy chỗ nối. */
export const STEP = 50
export const LOOP = STEP * sales.length

export const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 4

/** Số đơn đã vào, phần lẻ là đơn đang trượt vào chỗ. Bắt đầu bằng khoảng đứng yên để khung đầu trùng ảnh tĩnh. */
export const countAt = (frame: number) => Math.floor(frame / STEP) + ease(((frame % STEP) - 26) / 24)

export const saleAt = (i: number) => sales[((i % sales.length) + sales.length) % sales.length] ?? sales[0]

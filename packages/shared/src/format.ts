const VND = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

/** Dùng dấu trừ thật (−), rộng bằng chữ số, để cột tiền thẳng hàng. */
export const formatVnd = (amount: number) => VND.format(amount).replace('-', '−')

const KM = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Quãng đường giao, "2,4 km". Chỉ để đọc: phí tính theo số mét. */
export const formatKm = (metres: number) => `${KM.format(metres / 1000)} km`

/** Để tìm "tra sua" ra "Trà sữa". */
export const searchKey = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().trim()

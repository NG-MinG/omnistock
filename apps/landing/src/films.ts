import cashier from './films/cashier.json'
import cashierCover from './films/cashier.webp'
import guest from './films/guest.json'
import guestCover from './films/guest.webp'
import kitchen from './films/kitchen.json'
import kitchenCover from './films/kitchen.webp'
import manager from './films/manager.json'
import managerCover from './films/manager.webp'
import overview from './films/buffet-service.json'
import overviewCover from './films/buffet-service.webp'
import waiter from './films/waiter.json'
import waiterCover from './films/waiter.webp'

/** Phim hướng dẫn quán buffet, dựng ở apps/studio. `id` là tên tệp phim và đường dẫn. */
export const films = [
  {
    ...{ id: 'buffet-service', role: 'Cả quán', film: overview, cover: overviewCover },
    title: 'Một ca tối ở quán buffet',
    about: 'chủ quán khai vé, phục vụ bán vé, khách quét QR gọi món, bếp nấu, thu tiền và đóng ca',
    guide: 'buffet-tickets',
  },
  {
    ...{ id: 'waiter', role: 'Phục vụ', film: waiter, cover: waiterCover },
    title: 'Việc của người phục vụ',
    about: 'đón khách, bán vé, ghi món, mang món, hủy món, chuyển bàn, gộp bàn và kiểm bill',
    guide: 'table-service',
  },
  {
    ...{ id: 'cashier', role: 'Thu ngân', film: cashier, cover: cashierCover },
    title: 'Việc của thu ngân',
    about: 'mở ca, thu tiền, tách bill, giảm giá, hoàn tiền, bán mang đi và đóng ca',
    guide: 'payments-and-shifts',
  },
  {
    ...{ id: 'kitchen', role: 'Bếp', film: kitchen, cover: kitchenCover },
    title: 'Việc của bếp',
    about: 'đọc phiếu, nấu, báo xong, trả lời hủy món, báo hết món và ghi nguyên liệu bỏ đi',
    guide: 'table-service',
  },
  {
    ...{ id: 'manager', role: 'Quản lý', film: manager, cover: managerCover },
    title: 'Việc của quản lý',
    about: 'khai vé, thêm bàn, mã QR, mời nhân viên, duyệt việc, xem cảnh báo và báo cáo',
    guide: 'buffet-tickets',
  },
  {
    ...{ id: 'guest', role: 'Khách', film: guest, cover: guestCover },
    title: 'Khách tự gọi món',
    about: 'quét mã, xem vé, gọi món, theo dõi món, gọi nhân viên và xin tính tiền',
    guide: 'qr-ordering',
  },
].map((f) => ({ ...f, href: `/guides/${f.id}-film/`, minutes: Math.round(f.film.seconds / 60) }))

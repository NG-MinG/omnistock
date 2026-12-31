import cafe from '../scenes/cafe.webp'
import cosmetics from '../scenes/cosmetics.webp'
import fashion from '../scenes/fashion.webp'
import grocery from '../scenes/grocery.webp'
import noodle from '../scenes/noodle.webp'
import salon from '../scenes/salon.webp'

/**
 * Sáu tiệm theo đúng thứ tự trên dãy phố. Mỗi ý đều đã chạy: docs/06-lo-trinh.md, docs/11-nghiep-vu-da-nganh.md.
 * `sale` là đơn mẫu được ghi vào cuộn bill khi máy quay tới tiệm đó.
 */
export const trades = [
  {
    id: 'grocery',
    name: 'Tạp hóa',
    photo: grocery,
    alt: 'Két trái cây đỏ, rổ mây và hộp sữa trên quầy tạp hóa tường vàng',
    points: [
      'Quét mã vạch, bán theo ký, mua nhiều tự ra giá sỉ',
      'Nhắc hàng sắp hết hạn theo từng đợt nhập',
      'Nợ nhà cung cấp nào, bao nhiêu, ngày nào phải trả',
    ],
    guide: ['retail', 'Xem cách bán lẻ'],
    sale: ['Tại quầy', 'Mì, nước suối', '64.000'],
  },
  {
    id: 'noodle',
    name: 'Quán ăn',
    photo: noodle,
    alt: 'Tô bún bò, ly cà phê sữa đá và chanh trên bàn gỗ',
    points: [
      'Khách quét mã ở bàn để gọi, món hiện trên màn hình bếp',
      'Hủy món bếp đã nấu thì phải có người duyệt',
      'Bán một tô, kho tự trừ thịt, bún theo công thức',
    ],
    guide: ['table-service', 'Xem cách bán tại bàn'],
    sale: ['Bàn 5', '2 bún bò Huế', '110.000'],
  },
  {
    id: 'cafe',
    name: 'Cà phê',
    photo: cafe,
    alt: 'Phin cà phê sữa đang nhỏ giọt cạnh ly cà phê đá',
    points: [
      'Mỗi ly chọn cỡ, đường, đá và topping',
      'Giờ vàng tự vào giá, hết giờ tự về giá cũ',
      'Ly mang đi và đơn GrabFood ghi chung một sổ',
    ],
    guide: ['scheduled-prices', 'Xem cách đặt giờ vàng'],
    sale: ['GrabFood', '3 cà phê sữa', '87.000'],
  },
  {
    id: 'fashion',
    name: 'Thời trang',
    photo: fashion,
    alt: 'Chồng quần áo gấp gọn và túi giấy trước tường xanh nhạt',
    points: [
      'Mỗi cỡ, mỗi màu có mã vạch và số tồn riêng',
      'Đổi cỡ, trả hàng theo đúng bill cũ, tiền chênh tự tính',
      'Giá trên Shopee, TikTok Shop đặt khác giá tại tiệm',
    ],
    guide: ['returns', 'Xem cách đổi trả'],
    sale: ['Shopee', 'Áo thun cỡ M', '189.000'],
  },
  {
    id: 'cosmetics',
    name: 'Mỹ phẩm',
    photo: cosmetics,
    alt: 'Chai dưỡng thể, lọ serum và hũ kem trên mặt đá hồng',
    points: [
      'Biết lô nào sắp hết hạn, tra được theo số lô',
      'Khách quen tích điểm, lên hạng, dùng voucher',
      'Có trang đặt hàng riêng để gửi cho khách',
    ],
    guide: ['loyalty', 'Xem cách giữ khách quen'],
    sale: ['Facebook', 'Kem chống nắng', '245.000'],
  },
  {
    id: 'salon',
    name: 'Salon, spa',
    photo: salon,
    alt: 'Ghế cắt tóc bọc da đen trước gương và tường xanh rêu',
    points: [
      'Lịch hẹn theo từng thợ, không xếp trùng hai khách',
      'Cắt, gội và chai dầu gội nằm chung một bill',
      'Hoa hồng từng thợ tự tính theo việc đã làm',
    ],
    guide: ['appointments', 'Xem cách ghi lịch hẹn'],
    sale: ['Zalo', 'Cắt, gội', '120.000'],
  },
] as const

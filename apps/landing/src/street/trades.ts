import cafe from '../scenes/cafe.webp'
import cosmetics from '../scenes/cosmetics.webp'
import fashion from '../scenes/fashion.webp'
import grocery from '../scenes/grocery.webp'
import noodle from '../scenes/noodle.webp'
import salon from '../scenes/salon.webp'

/**
 * Sáu tiệm theo đúng thứ tự khi cuộn trang. Mỗi ý đều đã chạy: docs/06-lo-trinh.md, docs/11-nghiep-vu-da-nganh.md.
 */
export const trades = [
  {
    id: 'grocery',
    name: 'Tạp hóa',
    photo: grocery,
    alt: 'Đĩa trái cây trên bục đá, chai dầu, chai sữa và lọ hạt trước tường vàng',
    points: [
      'Quét mã vạch, bán theo ký, mua nhiều tự ra giá sỉ',
      'Nhắc hàng sắp hết hạn theo từng đợt nhập',
      'Nợ nhà cung cấp nào, bao nhiêu, ngày nào phải trả',
    ],
    guide: ['retail', 'Xem cách bán lẻ'],
  },
  {
    id: 'noodle',
    name: 'Quán ăn',
    photo: noodle,
    alt: 'Tô bún bò viền vàng trên đĩa đồng, ly cà phê sữa đá và chanh trước tường đỏ',
    points: [
      'Khách quét mã ở bàn để gọi, món hiện trên màn hình bếp',
      'Hủy món bếp đã nấu thì phải có người duyệt',
      'Bán một tô, kho tự trừ thịt, bún theo công thức',
    ],
    guide: ['orders-and-takeaway', 'Xem cách bán mang đi'],
  },
  {
    id: 'cafe',
    name: 'Cà phê',
    photo: cafe,
    alt: 'Phin cà phê sữa trên bục đá, bánh sừng bò, ly cà phê đá và hạt cà phê rang',
    points: [
      'Mỗi ly chọn cỡ, đường, đá và topping',
      'Giờ vàng tự vào giá, hết giờ tự về giá cũ',
      'Ly mang đi và đơn GrabFood ghi chung một sổ',
    ],
    guide: ['scheduled-prices', 'Xem cách đặt giờ vàng'],
  },
  {
    id: 'fashion',
    name: 'Thời trang',
    photo: fashion,
    alt: 'Túi xách da xanh trên bục đá trắng, chồng áo len và chai nước hoa',
    points: [
      'Mỗi cỡ, mỗi màu có mã vạch và số tồn riêng',
      'Đổi cỡ, trả hàng theo đúng bill cũ, tiền chênh tự tính',
      'Giá trên Shopee, TikTok Shop đặt khác giá tại tiệm',
    ],
    guide: ['returns', 'Xem cách đổi trả'],
  },
  {
    id: 'cosmetics',
    name: 'Mỹ phẩm',
    photo: cosmetics,
    alt: 'Chai nước hoa giữa bục đá hồng, quanh đó là serum, son, kem và sữa dưỡng thể',
    points: [
      'Biết lô nào sắp hết hạn, tra được theo số lô',
      'Khách quen tích điểm, lên hạng, dùng voucher',
      'Có trang đặt hàng riêng để gửi cho khách',
    ],
    guide: ['loyalty', 'Xem cách giữ khách quen'],
  },
  {
    id: 'salon',
    name: 'Salon, spa',
    photo: salon,
    alt: 'Máy sấy tóc trắng viền đồng trên bục đá xanh, cạnh gương tròn, kéo và lược',
    points: [
      'Lịch hẹn theo từng thợ, không xếp trùng hai khách',
      'Cắt, gội và chai dầu gội nằm chung một bill',
      'Hoa hồng từng thợ tự tính theo việc đã làm',
    ],
    guide: ['group-prices', 'Xem giá theo nhóm khách'],
  },
] as const

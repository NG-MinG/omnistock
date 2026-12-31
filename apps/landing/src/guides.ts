/**
 * Hướng dẫn nằm ở docs/huong-dan, viết một nơi cho cả kho mã lẫn trang này.
 * Ở đây chỉ có thứ riêng của web: đường dẫn, lời giới thiệu, ảnh bìa, vai trò.
 */
export const guides = [
  {
    file: '1-mo-quan-nhan-su',
    slug: 'getting-started',
    summary: 'Nhận lời mời, bật đăng nhập hai lớp, mời nhân viên và chia quyền.',
    cover: '1-7-nhan-vien',
  },
  {
    file: '2-thuc-don',
    slug: 'menu',
    summary: 'Thêm món có ảnh, tùy chọn, giá riêng từng cửa hàng, báo hết món, combo, giờ bán.',
    cover: '2-1-thuc-don',
  },
  {
    file: '3-ban-tai-ban',
    slug: 'table-service',
    summary: 'Mở bàn, gọi món, bếp nấu, hủy món, chuyển bàn, gộp bàn và tách bill.',
    cover: '3-7-ban-dang-an',
  },
  {
    file: '4-khach-quet-qr',
    slug: 'qr-ordering',
    summary: 'In mã QR cho bàn, khách tự gọi món, nhân viên xác nhận.',
    cover: '4-5-nhan-vien-xac-nhan',
  },
  {
    file: '5-thu-tien-ca',
    slug: 'payments-and-shifts',
    summary: 'Mở ca, thu tiền, hoàn tiền, giảm giá, phí dịch vụ, phụ thu bàn, đếm két và đóng ca.',
    cover: '5-8-trong-ngay',
  },
  {
    file: '6-canh-bao-bao-tin',
    slug: 'alerts-and-tips',
    summary: 'Nhân viên báo tin, chủ quán xem việc lạ, tra lại ai đã làm gì.',
    cover: '6-2-canh-bao',
  },
  {
    file: '7-kho',
    slug: 'stock',
    summary: 'Nhập, xuất, kiểm kê, chuyển kho, hạn dùng; bán món thì nguyên liệu tự trừ.',
    cover: '7-6-xuat-nhap',
  },
  {
    file: '9-don-hang-mang-di',
    slug: 'orders-and-takeaway',
    summary: 'Bán mang đi, giao khách, tìm và xem lại đơn các ngày.',
    cover: '9-2-dang-ban',
  },
  {
    file: '10-bao-cao',
    slug: 'reports',
    summary: 'Tuần này bán ra sao, món nào chạy, ca nào lệch tiền.',
    cover: '10-1-tong-quan',
  },
  {
    file: '11-nhap-hang',
    slug: 'purchasing',
    summary: 'Đặt và nhận hàng, đang nợ ai bao nhiêu, món nào còn lãi.',
    cover: '11-4-cong-no',
  },
  {
    file: '12-ban-le',
    slug: 'retail',
    summary: 'Hàng nhiều cỡ, màu; quét mã vạch, in tem, thu tiền ở quầy.',
    cover: '12-5-quay',
  },
  {
    file: '13-doi-tra-hang',
    slug: 'returns',
    summary: 'Khách trả hàng, đổi cỡ, đổi màu; tiền chênh và kho tự tính.',
    cover: '13-2-hang-tra',
  },
  {
    file: '14-dai-ly',
    slug: 'partners',
    summary: 'Dành cho đại lý: mở quán cho khách, biết quán nào đang cần giúp.',
    cover: '14-1-danh-sach',
  },
  {
    file: '15-khach-no',
    slug: 'customer-credit',
    summary: 'Ghi nợ cho khách quen có mức tối đa, thu nợ vào ca, biết ai quá hạn.',
    cover: '15-4-danh-sach',
  },
  {
    file: '16-uu-dai',
    slug: 'loyalty',
    summary: 'Khách quen tích điểm, lên hạng; voucher có số lượt và mức giảm tối đa.',
    cover: '16-7-danh-sach',
  },
  {
    file: '17-kenh-ban',
    slug: 'sales-channels',
    summary: 'Ghi đơn Shopee, TikTok Shop, GrabFood; biết sàn còn nợ và đã giữ lại bao nhiêu.',
    cover: '17-2-san-con-no',
  },
  {
    file: '18-dat-ban',
    slug: 'bookings',
    summary: 'Ghi khách gọi giữ bàn, thấy ngay trên sơ đồ bàn, nhận khách khi tới.',
    cover: '18-1-lich-dat-ban',
  },
  {
    file: '19-dat-hang-qua-web',
    slug: 'online-orders',
    summary: 'Khách tự đặt qua đường dẫn riêng, tài xế giao và thu tiền, thu ngân nhận lại.',
    cover: '19-5-nhan-don',
  },
  {
    file: '20-tien-coc',
    slug: 'deposits',
    summary: 'Nhận cọc tiền mặt, trừ vào bill, trả lại hoặc giữ khi khách bỏ.',
    cover: '20-2-dang-giu-coc',
  },
  {
    file: '21-don-vi-giao-hang',
    slug: 'couriers',
    summary: 'Gửi hàng qua hãng chuyển phát, biết họ còn giữ tiền của đơn nào.',
    cover: '21-3-doi-soat',
  },
  {
    file: '22-tap-huan',
    slug: 'staff-training',
    summary: 'Cho nhân viên mới tập bán ở chỗ riêng, không lẫn vào doanh thu.',
    cover: '22-3-dang-tap',
  },
  {
    file: '23-thiet-lap',
    slug: 'settings',
    summary: 'Trả lời vài câu là đặt xong; trả về bản trước khi đặt sai; chép sang cửa hàng mới.',
    cover: '23-1-phan-dang-dung',
  },
  {
    file: '24-gia-theo-lich',
    slug: 'scheduled-prices',
    summary: 'Giờ vàng, giá cuối tuần, phụ thu ngày lễ: tới giờ tự đổi, hết giờ tự về giá cũ.',
    cover: '24-3-danh-sach',
  },
  {
    file: '25-lich-hen',
    slug: 'appointments',
    summary: 'Ghi khách hẹn ai, lúc mấy giờ, để không xếp hai khách cho cùng một người.',
    cover: '25-1-lich-hen',
  },
  {
    file: '26-gia-theo-nhom-khach',
    slug: 'group-prices',
    summary: 'Thợ, đại lý, khách quen có giá riêng; thu ngân chỉ cần chọn đúng khách.',
    cover: '26-5-gia-doi',
  },
  {
    file: '27-nguoi-lam-hoa-hong',
    slug: 'staff-commission',
    summary: 'Chọn người làm khi tính tiền, cuối tháng biết mỗi người được bao nhiêu.',
    cover: '27-3-bao-cao',
  },
  {
    file: '28-bao-gia-giao-nhieu-chuyen',
    slug: 'quotes',
    summary: 'Báo giá, in đưa khách, giao từng chuyến theo đúng giá đã hứa.',
    cover: '28-5-con-lai',
  },
  {
    file: '29-phieu-in',
    slug: 'printing',
    summary: 'In bill, phiếu bếp, phiếu ca; tự sắp mẫu in và xem lại ai đã in gì.',
    cover: '29-6-mau-in',
  },
  {
    file: '30-hoa-don',
    slug: 'invoices',
    summary: 'Ghi yêu cầu xuất hóa đơn, để khách tự điền, theo dõi đơn chưa có hóa đơn.',
    cover: '30-5-danh-sach',
  },
  {
    file: '31-ve-buffet',
    slug: 'buffet-tickets',
    summary:
      'Bán vé theo đầu người, món trong vé không tính tiền, máy đếm giờ và nhắc bàn thiếu vé.',
    cover: '31-3-ban-co-ve',
  },
] as const

/** Vai trò và những mục cần đọc: tên bài, hoặc "tên bài#số mục". */
export const roles = [
  {
    name: 'Chủ quán mới bắt đầu',
    read: [
      'getting-started',
      'menu',
      'table-service#1',
      'qr-ordering#1',
      'staff-training',
      'settings',
    ],
  },
  {
    name: 'Chủ quán, quản lý hằng ngày',
    read: [
      'payments-and-shifts#6',
      'alerts-and-tips',
      'table-service#6',
      'orders-and-takeaway#4',
      'stock#5',
      'reports',
      'purchasing',
      'retail',
      'customer-credit',
      'loyalty',
      'sales-channels',
      'bookings',
      'online-orders',
      'deposits',
      'couriers',
      'appointments#2',
      'group-prices',
      'staff-commission',
      'quotes',
      'printing#3',
      'invoices',
      'buffet-tickets',
    ],
  },
  {
    name: 'Thu ngân',
    read: [
      'payments-and-shifts',
      'payments-and-shifts#7',
      'orders-and-takeaway',
      'retail#4',
      'table-service#9',
      'customer-credit#2',
      'loyalty#2',
      'sales-channels#1',
      'bookings',
      'online-orders#3',
      'online-orders#6',
      'deposits',
      'couriers#2',
      'appointments#3',
      'group-prices#3',
      'staff-commission#2',
      'quotes#3',
      'printing',
      'invoices#1',
      'buffet-tickets#2',
    ],
  },
  {
    name: 'Phục vụ',
    read: [
      'table-service#2',
      'table-service#5',
      'qr-ordering#3',
      'orders-and-takeaway#1',
      'table-service#8',
      'buffet-tickets#2',
    ],
  },
  { name: 'Tài xế', read: ['online-orders#5'] },
  { name: 'Bếp', read: ['table-service#4', 'menu#4', 'stock#4'] },
  {
    name: 'Thủ kho',
    read: ['stock#3', 'stock#4', 'stock#9', 'stock#10', 'purchasing#2', 'retail#5'],
  },
  { name: 'Đại lý', read: ['partners'] },
] as const

export const pathOf = (slug: string) => `/guides/${slug}/`
/** "4-bếp-nấu" thành "section-4": địa chỉ chỉ dùng tiếng Anh, và không đổi khi sửa chữ của mục. */
const NAMED: Record<string, string> = { 'quy-trình': 'workflow', 'hay-gặp': 'faq' }
export const anchorOf = (heading: string, position: number) => {
  const no = /^(\d+)-/.exec(heading)?.[1]
  return no ? `section-${no}` : (NAMED[heading] ?? `topic-${position + 1}`)
}
/** "4. Bếp nấu" thành "Bếp nấu". */
export const plain = (heading: string) => heading.replace(/^\d+\. /, '')

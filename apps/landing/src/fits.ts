/** Ngành nào dùng được tới đâu, rút gọn từ `docs/11-nghiep-vu-da-nganh.md` mục 2. Sửa ở đó trước. */
export const fits = [
  {
    name: 'Tạp hóa, siêu thị nhỏ',
    has: 'mã vạch, bán theo kg, thùng và lẻ, giá sỉ, khách nợ, hạn dùng',
    lacks: 'bán khi mất mạng, nối thẳng với cân',
  },
  {
    name: 'Quán ăn, nhà hàng',
    has: 'sơ đồ bàn, khách quét QR gọi món, bếp theo khu, tách bill, đặt bàn',
    lacks: 'in phiếu ra máy in bếp',
  },
  {
    name: 'Nhà hàng buffet',
    has: 'vé theo đầu người, món theo vé, đếm giờ ăn, nhắc bàn thiếu vé',
    lacks: 'giới hạn số phần theo đầu người, phụ thu đồ thừa',
  },
  {
    name: 'Cà phê, trà sữa',
    has: 'cỡ và topping, giờ vàng, mang đi, tích điểm',
    lacks: 'in tem dán ly',
  },
  { name: 'Karaoke, bida', has: 'tính giờ, giá theo khung giờ và ngày lễ, phụ thu, gọi thêm món' },
  {
    name: 'Thời trang, giày dép',
    has: 'cỡ và màu, in tem, đổi trả, giá sỉ, ghi đơn sàn',
    lacks: 'nối sàn để đơn tự về',
  },
  { name: 'Mỹ phẩm, mẹ và bé', has: 'hạn dùng, số lô, giá theo nhóm khách, hạng khách, voucher' },
  {
    name: 'Điện thoại, điện máy',
    has: 'serial và hạn bảo hành theo đơn, tiền cọc, khách nợ',
    lacks: 'phiếu nhận máy bảo hành, sửa chữa',
  },
  {
    name: 'Vật liệu, nội thất',
    has: 'giá thợ và đại lý, bán theo mét, khách nợ có hạn mức, giao nhiều chuyến',
    lacks: 'đơn vị m², m³, tổng nợ theo công trình',
  },
  {
    name: 'Salon, spa',
    has: 'lịch hẹn theo người làm, hoa hồng, bán kèm hàng, hạng khách',
    lacks: 'thẻ nhiều buổi',
  },
  { name: 'Nhà thuốc', lacks: 'đơn thuốc và liên thông dữ liệu dược, nên chưa hợp để dùng' },
  { name: 'Ngành khác' },
] as { name: string; has?: string; lacks?: string }[]

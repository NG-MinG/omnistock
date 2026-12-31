# 6. Cảnh báo, báo tin và nhật ký

## Quy trình

| Bước | Ai làm |
|---|---|
| Hệ thống thấy việc lạ, tạo cảnh báo | Tự động |
| Báo chuyện thấy ở quán | Mọi nhân viên |
| Xem, hỏi người liên quan, kiểm tra đơn | Chủ quán, quản lý |
| Ghi kết luận | Chủ quán, quản lý |
| Tra lại ai đã làm gì | Chủ quán |

**Khi nào có cảnh báo**

| Cảnh báo | Khi |
|---|---|
| Hủy món sau khi in tạm tính | Một đơn hủy tổng cộng từ 100.000đ sau khi đã đưa bill |
| Hủy nhiều hơn hẳn người khác | Trong 7 ngày, tỷ lệ đơn có hủy của một người từ 3 lần mức giữa của cửa hàng. Chỉ xét khi đủ người và đủ đơn để so |
| Giảm giá sau khi in tạm tính | Bill của một bàn giảm thêm từ 100.000đ sau khi đã đưa bill. Chủ quán tự giảm thì không báo |
| Hao hụt kho nhiều | Trong 30 ngày, một nguyên liệu mất từ 10% trở lên, gồm hàng xuất bỏ và kiểm kê thiếu. Chỉ xét khi đã bán từ 50 phần |
| Một khách tích điểm quá dày | Một khách tích điểm ở từ 3 bill trong một ngày, tại một cửa hàng. Có thể là khách quen thật, hoặc ai đó tích vào số mình |
| Một khách mua giá nhóm quá dày | Một khách có từ 3 bill theo giá nhóm trong một ngày. Có thể khách lấy hàng nhiều lần, hoặc ai đó chọn tên khách sỉ khi bán cho khách lẻ. Hỏi lại khách là rõ |
| Dừng giờ lâu trước khi đóng bàn | Trong 7 ngày, một người có từ 3 lượt dừng giờ mà từ 30 phút sau bàn mới đóng. Có thể khách ngồi ăn thêm, hoặc vẫn đang chơi mà không tính tiền |
| Trừ cọc vào bill khác | Cọc của khách đặt bàn bị trừ từ 100.000đ vào bill không phải của khách đó. Mở bàn cho khách đặt thì nhớ chọn **Khách đặt** ([bài 18](18-dat-ban.md#3-khách-tới)), nếu không máy sẽ báo nhầm |
| Đóng bàn thiếu vé buffet | Số vé ít hơn số khách đã ghi, thiếu từ 100.000đ. Có thể khách về trước, hoặc có vé chưa bán. Xem [bài 31](31-ve-buffet.md#6-thu-tiền-đóng-bàn) |
| Đơn nhập từ file sàn quá rẻ | Trong một lần nhập, có đơn rẻ hơn giá kênh từ 30%. Có thể sàn đang khuyến mại, hoặc file bị sửa: so với trang bán hàng của sàn. Xem [bài 17](17-kenh-ban.md#6-nhập-đơn-shopee-tiktok-shop-từ-file) |
| Khách báo bill sai | Khách ở bàn bấm **Bill này sai?** trên điện thoại. Xem [bài 4](4-khach-quet-qr.md#5-khách-báo-bill-sai) |
| Ca hay lệch tiền | Ca lệch từ 50.000đ, lần thứ 3 trong 5 ca gần nhất của một người |

**Quy tắc**
- Cảnh báo chỉ nêu việc lạ, **không có nghĩa là ai đó gian lận**. Hỏi trước khi kết luận.
- Quản lý không thấy cảnh báo có mình trong đó. Chủ quán thấy tất cả.
- Báo tin chỉ chủ quán đọc được, quản lý không đọc được.
- Các mức tiền trên là mức ban đầu, chưa đổi riêng cho từng quán được.

## 1. Nhân viên báo tin
Vào **Báo tin**.

![Báo tin cho chủ quán](anh/6-1-bao-tin.png)

1. Viết điều bạn thấy: ngày, giờ, bàn nào.
2. Bấm **Gửi cho chủ quán**.

Tên bạn **không** hiện, trừ khi bật **Cho chủ quán biết tên tôi**. Quán ít người thì chủ vẫn có thể đoán ra. Hệ thống có lưu người gửi để chống phá. Mỗi người gửi tối đa 10 tin một ngày.

## 2. Chủ quán xem cảnh báo
Vào **Cảnh báo**. Hiện chưa có thông báo qua Zalo hay email, nên mỗi ngày mở xem một lần.

![Danh sách cảnh báo](anh/6-2-canh-bao.png)

1. Tin nhân viên gửi, có thể giấu tên.
2. Việc hệ thống thấy: số tiền, ai xin và ai duyệt, đơn nào. Bấm tên bàn để xem đơn. Với "Hủy món nhiều hơn người khác", hai thanh so tỉ lệ của người đó với mức thường gặp ở quán.
3. **Ghi kết luận** sau khi đã tìm hiểu. Hộp này có câu mô tả đầy đủ sự việc.

> Nhân viên hiện bằng tên bạn đặt ở mục **Nhân viên**. Chưa đặt thì hiện phần trước chữ @ của email. Hai người trùng tên thì hiện kèm email.

## 3. Ghi kết luận

![Ghi kết luận](anh/6-3-ket-luan.png)

1. Chọn: đúng là có vấn đề, không có vấn đề, hoặc chưa rõ.
2. Ghi đã tìm hiểu được gì.
3. Bấm **Ghi kết luận**. Không sửa lại được, và tên bạn được lưu.

## 4. Xem ai đã làm gì
Vào **Quản lý → Nhật ký**. Chỉ chủ quán thấy mục này. Dùng khi muốn biết ai đổi giá, ai duyệt hủy món, ai sửa quyền.

![Nhật ký](anh/6-4-nhat-ky.png)

1. Chọn một người, kể cả người đã ngừng.
2. Chọn nhóm việc: tiền và ca, đơn, thực đơn, kho, nhân viên...
3. Chọn ngày, mỗi lần nhiều nhất ba tháng. Đây là ngày theo lịch, không theo giờ chốt ngày của quán.
4. Mỗi dòng ghi giờ, việc, giá trị cũ → mới và người làm. Bấm vào để xem đủ.

![Một việc trong nhật ký](anh/6-5-mot-viec.png)

1. Mọi điều được ghi lại lúc đó.
2. Việc gắn với một đơn thì có nút **Mở đơn**.

**Cần biết**
- Không ai sửa hay xóa được dòng nào, kể cả chủ quán.
- Tên khách không hiện ở đây. **Ngoài quán** là người của Omnistock hoặc đại lý.
- Đăng nhập, đăng xuất chưa được ghi.
- Hãy báo cho nhân viên biết quán có lưu nhật ký.

*Đặc tả: [RSK-4](../specs/RSK-4-xem-nhat-ky.md) · [Kết quả kiểm thử](../kiem-thu/80-nhat-ky-loi-moi.md) · [RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md) · [Kết quả kiểm thử](../kiem-thu/6-canh-bao-bao-tin.md)*

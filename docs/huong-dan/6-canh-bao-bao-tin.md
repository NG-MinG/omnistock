# 6. Cảnh báo, báo tin và nhật ký

## Quy trình

| Bước | Ai làm |
|---|---|
| Hệ thống thấy việc lạ, tạo cảnh báo | Tự động |
| Báo chuyện thấy ở cửa hàng | Mọi nhân viên |
| Xem, hỏi người liên quan, kiểm tra đơn | Chủ cửa hàng, quản lý |
| Ghi kết luận | Chủ cửa hàng, quản lý |
| Tra lại ai đã làm gì | Chủ cửa hàng |

**Khi nào có cảnh báo**

| Cảnh báo | Khi |
|---|---|
| Hủy hàng sau khi in tạm tính | Một đơn hủy tổng cộng từ 100.000đ sau khi đã đưa bill |
| Hủy nhiều hơn hẳn người khác | Trong 7 ngày, tỷ lệ đơn có hủy của một người từ 3 lần mức giữa của chi nhánh. Chỉ xét khi đủ người và đủ đơn để so |
| Giảm giá sau khi in tạm tính | Một bill giảm thêm từ 100.000đ sau khi đã đưa bill. Chủ cửa hàng tự giảm thì không báo |
| Hao hụt kho nhiều | Trong 30 ngày, một mặt hàng mất từ 10% trở lên, gồm hàng xuất bỏ và kiểm kê thiếu. Chỉ xét khi đã bán từ 50 phần |
| Một khách tích điểm quá dày | Một khách tích điểm ở từ 3 bill trong một ngày, tại một chi nhánh. Có thể là khách quen thật, hoặc ai đó tích vào số mình |
| Một khách mua giá nhóm quá dày | Một khách có từ 3 bill theo giá nhóm trong một ngày. Có thể khách lấy hàng nhiều lần, hoặc ai đó chọn tên khách sỉ khi bán cho khách lẻ. Hỏi lại khách là rõ |
| Trừ cọc vào bill khác | Cọc của một khách bị trừ từ 100.000đ vào bill không phải của khách đó. Xem [bài 20](20-tien-coc.md) |
| Đơn nhập từ file sàn quá rẻ | Trong một lần nhập, có đơn rẻ hơn giá kênh từ 30%. Có thể sàn đang khuyến mại, hoặc file bị sửa: so với trang bán hàng của sàn. Xem [bài 17](17-kenh-ban.md#6-nhập-đơn-shopee-tiktok-shop-từ-file) |
| Ca hay lệch tiền | Ca lệch từ 50.000đ, lần thứ 3 trong 5 ca gần nhất của một người |

**Quy tắc**
- Cảnh báo chỉ nêu việc lạ, **không có nghĩa là ai đó gian lận**. Hỏi trước khi kết luận.
- Quản lý không thấy cảnh báo có mình trong đó. Chủ cửa hàng thấy tất cả.
- Báo tin chỉ chủ cửa hàng đọc được, quản lý không đọc được.
- Các mức tiền trên là mức ban đầu, chưa đổi riêng cho từng cửa hàng được.

## 1. Nhân viên báo tin
Vào **Báo tin**.

![Báo tin cho chủ cửa hàng](anh/6-1-bao-tin.png)

1. Viết điều bạn thấy: ngày, giờ, đơn nào.
2. Bấm **Gửi cho chủ cửa hàng**.

Tên bạn **không** hiện, trừ khi bật **Cho chủ cửa hàng biết tên tôi**. Cửa hàng ít người thì chủ vẫn có thể đoán ra. Hệ thống có lưu người gửi để chống phá. Mỗi người gửi tối đa 10 tin một ngày.

## 2. Chủ cửa hàng xem cảnh báo
Vào **Cảnh báo**. Hiện chưa có thông báo qua Zalo hay email, nên mỗi ngày mở xem một lần.

![Danh sách cảnh báo](anh/6-2-canh-bao.png)

1. Tin nhân viên gửi, có thể giấu tên.
2. Việc hệ thống thấy: số tiền, ai xin và ai duyệt, đơn nào. Bấm tên đơn để xem. Với "Hủy hàng nhiều hơn người khác", hai thanh so tỉ lệ của người đó với mức thường gặp ở cửa hàng.
3. **Ghi kết luận** sau khi đã tìm hiểu. Hộp này có câu mô tả đầy đủ sự việc.

> Nhân viên hiện bằng tên bạn đặt ở mục **Nhân viên**. Chưa đặt thì hiện phần trước chữ @ của email. Hai người trùng tên thì hiện kèm email.

## 3. Ghi kết luận

![Ghi kết luận](anh/6-3-ket-luan.png)

1. Chọn: đúng là có vấn đề, không có vấn đề, hoặc chưa rõ.
2. Ghi đã tìm hiểu được gì.
3. Bấm **Ghi kết luận**. Không sửa lại được, và tên bạn được lưu.

## 4. Xem ai đã làm gì
Vào **Quản lý → Nhật ký**. Chỉ chủ cửa hàng thấy mục này. Dùng khi muốn biết ai đổi giá, ai duyệt hủy hàng, ai sửa quyền.

![Nhật ký](anh/6-4-nhat-ky.png)

1. Chọn một người, kể cả người đã ngừng.
2. Chọn nhóm việc: tiền và ca, đơn, danh sách hàng, kho, nhân viên...
3. Chọn ngày, mỗi lần nhiều nhất ba tháng. Đây là ngày theo lịch, không theo giờ chốt ngày của cửa hàng.
4. Mỗi dòng ghi giờ, việc, giá trị cũ → mới và người làm. Bấm vào để xem đủ.

![Một việc trong nhật ký](anh/6-5-mot-viec.png)

1. Mọi điều được ghi lại lúc đó.
2. Việc gắn với một đơn thì có nút **Mở đơn**.

**Cần biết**
- Không ai sửa hay xóa được dòng nào, kể cả chủ cửa hàng.
- Tên khách không hiện ở đây. **Ngoài cửa hàng** là người của Omnistock hoặc đại lý.
- Đăng nhập, đăng xuất chưa được ghi.
- Hãy báo cho nhân viên biết cửa hàng có lưu nhật ký.

*Đặc tả: [RSK-4](../specs/RSK-4-xem-nhat-ky.md) · [Kết quả kiểm thử](../kiem-thu/80-nhat-ky-loi-moi.md) · [RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md) · [Kết quả kiểm thử](../kiem-thu/6-canh-bao-bao-tin.md)*

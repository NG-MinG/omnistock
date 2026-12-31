# 21. Gửi hàng qua đơn vị giao hàng

Hãng chuyển phát, xe ôm quen, chành xe: họ thu tiền của khách, giữ vài ngày rồi trả bạn, trừ phí. Omnistock ghi họ đang giữ tiền của đơn nào, để bạn đòi đủ.

## Quy trình

| Bước | Ai làm |
|---|---|
| Thêm đơn vị giao hàng | Chủ cửa hàng, quản lý |
| Gửi đơn đi, ghi mã vận đơn | Chủ cửa hàng, quản lý, thu ngân |
| Ghi đã giao, tiền họ thu hộ | Chủ cửa hàng, quản lý, thu ngân, đang mở ca |
| Đối soát khi họ trả tiền | Chủ cửa hàng, quản lý |

**Quy tắc**
- Tiền thu hộ tính là đã bán nhưng không vào ngăn tiền, nên không làm lệch ca.
- Mỗi mã vận đơn chỉ ghi được một lần với một đơn vị.
- Omnistock chưa tự tạo vận đơn, chưa theo dõi đường đi. Bạn vẫn tạo đơn gửi ở trang của đơn vị giao hàng.

## 1. Thêm đơn vị giao hàng

![Đơn vị giao hàng](anh/21-1-don-vi-giao.png)

1. Vào **Kênh bán**, mở phần **Đơn vị giao**.
2. Bấm **Thêm đơn vị**, ghi tên và số điện thoại.
3. Cột cuối là tiền họ đang giữ. Không gửi nữa thì bấm vào tên, tắt **Còn gửi hàng**; tiền còn giữ vẫn đối soát được.

## 2. Gửi đơn bán qua Zalo, Facebook, điện thoại
Chọn hàng ở **Quầy**, bấm **…**, chọn **Gửi đơn vị giao hàng**.

![Ghi thu hộ](anh/21-2-ghi-thu-ho.png)

1. Chọn **Giao hàng thu hộ**.
2. Chọn đơn vị giao hàng.
3. Gõ hoặc quét mã vận đơn. Chưa có mã thì để trống, nhưng lúc đối soát phải tìm bằng tên khách.
4. Bấm **Ghi thu hộ**.

Đơn mang đi thì bấm **Thu** ở trang của đơn, rồi làm như trên.

## 3. Gửi đơn khách đặt qua web
Ở **Đơn web**, bấm **Giao đi**, chọn đơn vị giao hàng thay cho tài xế, ghi mã vận đơn. Khi họ báo khách đã nhận, bấm **Đã giao**: đơn xong, tiền chuyển sang phần **Đang giữ tiền**.

Khách không nhận hàng thì mở đơn, ghi **Không giao được** như khi giao bằng tài xế.

## 4. Đối soát khi họ trả tiền
Vào **Kênh bán**, bấm vào đơn vị vừa trả tiền.

![Đối soát](anh/21-3-doi-soat.png)

1. Dán cả cột mã vận đơn chép từ bảng họ gửi, hoặc gõ một mã.
2. Bấm **Chọn cả**, hoặc chọn từng đơn.
3. Nhập số tiền thật nhận được.
4. Xem phần họ giữ lại. Cao hơn phí đã thỏa thuận thì kiểm lại.
5. Bấm **Đối soát**.

Ghi nhầm thì mở **Đã đối soát**, bấm **Hủy** và ghi lý do.

## Hay gặp

| Gặp | Làm |
|---|---|
| Đơn chờ quá 15 ngày có nhãn vàng. Đổi số ngày ở **Thiết lập → Cảnh báo** | Gọi đơn vị giao hàng hỏi mã đó: đã giao chưa, trả tiền lần nào |
| Báo mã vận đơn đã dùng | Có người ghi mã đó rồi. Tìm ở **Đơn hàng** |
| Khách trả hàng sau khi họ đã thu tiền | Bấm **Đổi, trả hàng**. Duyệt xong thì trừ vào tiền họ còn giữ, không đưa tiền mặt |
| Khách đã trả trước cho bạn | Thu tiền mặt như thường, không ghi thu hộ |
| Đơn vị giao hàng muốn mức phí từng đơn | Chưa làm được. Omnistock chỉ ghi tổng họ giữ lại mỗi lần trả |

*Đặc tả: [PAY-7](../specs/PAY-7-don-vi-giao-hang.md) · [Kết quả kiểm thử](../kiem-thu/45-don-vi-giao-hang.md)*

# 25. Lịch hẹn theo người làm

Cho salon, spa, tiệm sửa chữa: ghi khách hẹn ai, lúc mấy giờ, làm gì, để không xếp hai khách cho cùng một người.

## Quy trình

| Bước | Ai làm |
|---|---|
| Thêm, đổi tên, cho ngừng người làm | Chủ, quản lý |
| Ghi, sửa, hủy lịch; ghi khách tới; tính tiền | Thêm thu ngân |

**Quy tắc**
- Một người làm không nhận hai khách chồng giờ. Khách trước xong lúc nào, khách sau vào ngay lúc đó được.
- Lịch hẹn không giữ giá. Tiền tính theo giá lúc bán ở Quầy.
- Khách đã tới, đã hủy hoặc không tới thì số điện thoại chỉ còn 3 số cuối.

Mục **Lịch hẹn** có sẵn khi chọn ngành **Salon, spa, sửa chữa**. Ngành khác muốn dùng thì bật ở **Thiết lập**, xem [bài 23](23-thiet-lap.md).

## 1. Xem lịch
Vào **Lịch hẹn**. Mỗi người làm một nhóm; người còn trống ghi **Chưa có khách**.

![Lịch hẹn trong ngày](anh/25-1-lich-hen.png)

1. Chọn ngày, xem trước được 180 ngày.
2. **Người làm** để sửa danh sách thợ, kỹ thuật viên.
3. **Ghi lịch** để ghi khách mới. Muốn sửa thì bấm vào tên khách.
4. **Khách tới** khi khách bước vào.
5. **…** để hủy, hoặc ghi **Khách không tới** khi đã quá giờ hẹn.

## 2. Khai người làm

![Người làm](anh/25-2-nguoi-lam.png)

1. Bấm **Thêm người** rồi gõ tên. Người làm không cần tài khoản đăng nhập.
2. Tắt công tắc khi người đó nghỉ hẳn. Lịch cũ vẫn giữ tên.
3. Bấm **Lưu**.

## 3. Ghi lịch

![Ghi lịch hẹn](anh/25-3-ghi-lich.png)

1. Chọn ngày, giờ và thời gian làm.
2. Chọn người làm, hoặc để **Chọn sau**.
3. Thêm các dịch vụ khách muốn. Dịch vụ lấy từ danh mục hàng, xem [bài 12](12-ban-le.md).
4. Nhập tên khách, số điện thoại để gọi lại.
5. Bấm **Ghi lịch**.

## 4. Khách tới và tính tiền
Bấm **Khách tới**. Làm xong thì tính tiền.

![Khách đã tới](anh/25-4-khach-da-toi.png)

1. Bấm **Tính tiền**.

![Quầy có sẵn dịch vụ](anh/25-5-quay-co-san.png)

1. Các dịch vụ đã có trong giỏ. Thêm bớt nếu khách làm khác lịch, rồi thu tiền như mọi khách khác.

## Hay gặp

| Gặp | Làm |
|---|---|
| Báo người làm đã có khách | Chọn người khác, đổi giờ, hoặc rút ngắn **Làm trong** |
| Một khách cần hai người làm | Ghi hai lịch, mỗi người một lịch |
| Không tắt được một người | Người đó còn lịch chưa tới. Chuyển khách sang người khác trước |
| Lỡ ghi hủy hoặc không tới | Không đảo lại được. Ghi lịch mới, hoặc bán thẳng ở Quầy |
| Báo lịch này đã tính tiền | Lịch đã có đơn, thường là quầy khác vừa thu. Bấm **Xem đơn** ở lịch đó. Đơn đã hủy thì tính lại được |
| Khách làm xong về mất, chưa thu | Lọc **Chưa tính tiền** để thấy khách đã tới mà chưa có đơn |

Thợ nghỉ hôm nào thì đặt trong phiếu **Người làm**, xem [bài 27](27-nguoi-lam-hoa-hong.md#1-đặt-mức-hoa-hồng).

*Đặc tả: [SVC-1](../specs/SVC-1-lich-hen.md) · [Kết quả kiểm thử](../kiem-thu/61-lich-hen.md)*

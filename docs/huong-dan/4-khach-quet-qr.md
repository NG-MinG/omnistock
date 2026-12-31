# 4. Khách quét QR gọi món

## Quy trình

| Bước | Ai làm |
|---|---|
| Tạo, in và dán mã | Chủ quán, quản lý |
| Quét mã, chọn món, gửi | Khách |
| Nhìn đúng khách ngồi đúng bàn, xác nhận | Phục vụ, thu ngân, quản lý, chủ quán |
| Gọi thêm | Khách, thường xuống thẳng bếp |
| Xin tính tiền | Khách; nhân viên tới thu |
| Báo bill sai | Khách; chủ quán xem ở **Cảnh báo** |

**Quy tắc**
- **Lượt đầu của mỗi điện thoại phải chờ nhân viên xác nhận.** Ai cũng chụp được mã QR mang về, nên cần người nhìn tận mắt.
- Điện thoại đã xác nhận thì gọi tiếp thẳng xuống bếp, tới khi đóng bàn.
- Vẫn phải xác nhận lại khi: một món trên 10 phần, một lượt trên 1.000.000đ, đã gửi 5 lượt trong 10 phút, hoặc bàn đã in tạm tính.
- Món ngoài [giờ bán](2-thuc-don.md#6-chỉ-bán-theo-giờ) thì khách xem được mà không gọi được.
- Khách không trả tiền trên điện thoại. Trang này không bao giờ hỏi mật khẩu, mã OTP hay số thẻ.

## 1. In mã QR cho bàn
> **Chưa in hàng loạt lúc này.** Địa chỉ trang gọi món chưa chốt; đổi địa chỉ là mã đã in hết dùng.

Vào **Bàn → Sắp xếp bàn → Mã QR**, bấm **Tạo mã** cho các bàn chưa có.

![Mã QR của các bàn](anh/4-1-ma-qr.png)

1. **In**: in mọi mã. Dán đúng mã vào đúng bàn.
2. **Đổi mã**: dùng khi mã bị lộ hoặc bị phá. Mã cũ hết dùng ngay, phải in và dán lại.

Mỗi ngày nhìn qua mã trên bàn xem có bị dán đè mã lạ không.

## 2. Khách chọn món và gửi

**Chọn món**

<img src="anh/4-2-khach-chon-mon.png" alt="Khách chọn món" width="250">

1. Tìm món theo tên: bấm hình kính lúp ở đầu thực đơn.
2. Bấm vào món để xem kỹ: ảnh lớn, mô tả, tùy chọn.
3. Bấm **+** để thêm ngay một phần; đã thêm rồi thì có nút **−** để bớt. Món phải chọn cỡ, chọn vị thì nút **+** mở phần chọn.
4. Bấm **Xem món đã chọn**. Lỡ tải lại trang thì món đang chọn vẫn còn.

Quán đã thêm [ảnh món](2-thuc-don.md) thì nhóm đó hiện thành thẻ ảnh lớn. Trên máy tính bảng nằm ngang và máy tính, món đã chọn hiện sẵn bên phải.

**Xem kỹ một món**

<img src="anh/4-8-khach-xem-mon.png" alt="Khách xem kỹ một món" width="250">

1. Ghi chú cho riêng món này.
2. Chọn số phần.
3. Bấm **Thêm món**.

**Gửi cho quán**

<img src="anh/4-3-khach-gui.png" alt="Khách gửi món" width="250">

1. Ghi chú nếu cần.
2. Bấm **Gửi cho quán**.

**Chờ xác nhận**

<img src="anh/4-4-khach-cho.png" alt="Khách chờ xác nhận" width="250">

Bếp **chưa làm** cho tới khi nhân viên xác nhận.

## 3. Nhân viên xác nhận
Vào **Bàn**. Lượt mới hiện ở **Khách đang chờ**.

![Nhân viên xác nhận lượt gọi](anh/4-5-nhan-vien-xac-nhan.png)

1. Nhìn bàn đó có khách thật không, đọc lại món, rồi bấm **Mở bàn, gửi bếp**. Tên bạn được ghi vào lượt này.
2. Bàn trống hoặc khách nói không gọi thì bấm **Không nhận**.

Lượt chờ quá 30 phút sẽ hết hiệu lực, khách phải gửi lại.

## 4. Khách gọi thêm, xin tính tiền

<img src="anh/4-6-khach-xin-tinh-tien.png" alt="Khách xin tính tiền" width="300">

1. **Gọi nhân viên**: cần giúp. Nút ở đầu mọi trang, sau khi bàn đã mở.
2. **Xin tính tiền**: muốn trả tiền.
3. **Gọi thêm**: thêm đúng món đó, đúng tùy chọn, vào phần món sắp gọi. Khách vẫn phải bấm gửi. Món đã hết hoặc ngoài giờ bán thì không có nút này.

Ba vạch dưới mỗi món cho biết món tới đâu: **Chờ bếp**, **Đang nấu**, **Sắp mang ra**. Món đã ra bàn chuyển xuống **Đã mang ra**.

![Khách gọi nhân viên](anh/4-7-khach-goi.png)

Nhân viên tới bàn rồi mới bấm **Đã tới** (1). Sau đó [thu tiền](5-thu-tien-ca.md#2-thu-tiền) như thường.

## 5. Khách báo bill sai
Khách thấy đúng số trong máy trên điện thoại của mình. Bàn đóng rồi, khách còn xem được số tiền quán đã ghi thêm 2 giờ. Thấy khác thì bấm **Bill này sai?** ở mục **Đã gọi**.

<img src="anh/4-9-khach-bao-bill.png" alt="Khách báo bill sai" width="250">

1. Số tiền trong máy.
2. Chọn chỗ sai: bị đòi khác số, có món không gọi, tài khoản nhận tiền không phải của quán, hoặc chuyện khác.
3. Ghi số bị đòi nếu nhớ.
4. Bấm **Báo chủ quán**. Mỗi bill báo một lần.

Chủ quán xem ở **Cảnh báo**:

![Chủ quán xem lời khách báo](anh/4-10-chu-quan-xem.png)

1. Số trong máy cạnh số khách nói bị đòi.
2. Mở đơn để xem ai gọi, ai hủy, ai thu.
3. Hỏi rõ rồi bấm **Ghi kết luận**.

Phục vụ, thu ngân không thấy lời báo. Quản lý từng làm gì trên bill đó cũng không thấy. Lời báo không tự đổi bill hay hoàn tiền.

Khách chỉ báo được khi điện thoại đã được xác nhận ở mục 3. Nên để khách tự gọi ít nhất một lượt, và dặn họ xem lại số tiền trên điện thoại trước khi trả.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Khách báo mã không dùng được | Mã đã đổi hoặc bàn đã tắt. In mã mới cho bàn |
| Người thứ hai cùng bàn cũng phải chờ | Đúng quy định: mỗi điện thoại xác nhận một lần |
| Xác nhận bị từ chối, nêu tên món | Món vừa hết. Báo khách chọn món khác |
| Trang của khách ghi 0 ₫ dù họ đã trả | Các món đã bị hủy trước khi đóng bàn. Mở đơn xem ai xin hủy, ai duyệt |
| Khách đổi bàn | Nhân viên bấm **Chuyển bàn**. Khách gọi tiếp được, không cần quét lại |

*Đặc tả: [DIN-2](../specs/DIN-2-khach-quet-qr-goi-mon.md), [RSK-3](../specs/RSK-3-khach-bao-bill-sai.md) · [Kết quả kiểm thử](../kiem-thu/4-khach-quet-qr.md), [phần 46](../kiem-thu/46-khach-bao-bill-sai.md)*

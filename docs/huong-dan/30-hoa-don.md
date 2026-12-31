# 30. Hóa đơn

## Quy trình

| Việc | Làm ở đâu | Ai làm |
|---|---|---|
| Ghi yêu cầu lấy hóa đơn | Trên đơn, nút **Lấy hóa đơn** | Chủ, quản lý, thu ngân |
| Tự điền thông tin | Quét mã QR trên phiếu | Khách |
| Xuất hóa đơn | Phần mềm hóa đơn của cửa hàng | Kế toán |
| Ghi số hóa đơn, tải bảng kê | Mục **Hóa đơn** | Chủ, quản lý |

**Quy tắc**
- **Omnistock chưa xuất hóa đơn.** Bạn vẫn xuất ở phần mềm hóa đơn đang dùng, rồi ghi số vào đây để theo dõi.
- Mỗi đơn có một yêu cầu. Bill tách thì mỗi bill một yêu cầu.
- Đơn thu đủ tiền và đã đóng thì mới vào **Chờ xuất**. Ghi trước cũng được, máy giữ lại tới lúc đó.
- Số tiền lấy từ đơn, không gõ tay được.
- Đơn chưa có hóa đơn luôn hiện, không ẩn được.

## 1. Khách xin hóa đơn

![Nút Lấy hóa đơn](anh/30-1-lay-hoa-don.png)

1. Mở đơn, bấm **Lấy hóa đơn**. Đơn chưa đóng thì nút này nằm trong **…**.

![Thông tin người mua](anh/30-2-thong-tin.png)

1. Chọn **Đơn vị** hay **Cá nhân**. Cá nhân chỉ cần họ tên.
2. Nhập mã số thuế, tên, địa chỉ, email. Khách quen đã có thông tin trong hồ sơ thì máy điền sẵn.
3. Bấm **Ghi yêu cầu**.

Ghi sai thì mở lại yêu cầu ngay trên đơn, bấm **…** rồi chọn **Sửa thông tin** hoặc **Hủy yêu cầu**.

## 2. Để khách tự điền
Mặc định tắt. Chủ cửa hàng bật ở **Thiết lập**, phần **Hóa đơn**.

![Bật cho khách tự điền](anh/30-8-thiet-lap.png)

1. Bật **Khách tự điền thông tin hóa đơn**.
2. Chọn số giờ khách còn điền được sau khi trả tiền.

Từ đó tạm tính và phiếu thanh toán có thêm mã QR:

<img src="anh/30-3-ma-tren-phieu.png" alt="Phiếu thanh toán có mã QR lấy hóa đơn" width="300">

Khách quét mã bằng điện thoại, không cần cài gì:

<img src="anh/30-4-khach-tu-dien.png" alt="Khách điền thông tin hóa đơn trên điện thoại" width="300">

1. Khách chọn đơn vị hay cá nhân, điền thông tin.
2. Bấm **Gửi cho chi nhánh**. Muốn sửa thì mở lại mã trên chính điện thoại đó, bấm **Điền lại**.

Người khác nhặt được phiếu thì chỉ thấy bill đã có thông tin, không đọc được thông tin đó.

## 3. Xuất rồi ghi số
Vào **Tiền**, chọn **Hóa đơn**.

![Danh sách hóa đơn](anh/30-5-danh-sach.png)

1. **Chờ xuất**: khách đã xin, chưa ghi số.
2. **Chưa có hóa đơn**: đơn đã bán mà chưa ai ghi yêu cầu. Bấm vào để mở đơn.
3. Tải bảng kê các yêu cầu để nhập sang phần mềm hóa đơn.
4. Bấm tên người mua để xem đủ thông tin.

![Một yêu cầu](anh/30-6-chi-tiet.png)

1. Xuất xong ở phần mềm hóa đơn thì bấm **Ghi số hóa đơn**.
2. **Chép** thông tin người mua để dán sang phần mềm hóa đơn.

![Ghi số hóa đơn](anh/30-7-ghi-so.png)

1. Ký hiệu, máy nhớ cho lần sau.
2. Số hóa đơn.
3. Ngày ghi trên hóa đơn.
4. Bấm **Ghi số**.

Ghi nhầm thì mở lại ở **Đã ghi số**, bấm **…**, chọn **Đính chính số hóa đơn** và ghi lý do. Số cũ vẫn còn trong lịch sử.

## Hay gặp
- **Nhãn "Đơn đã đổi"**: đơn có hoàn tiền sau khi ghi yêu cầu. Xem lại đơn, hỏi kế toán trước khi xuất.
- **Báo số đã ghi cho hóa đơn khác**: trùng ký hiệu và số. Xem lại trên phần mềm hóa đơn.
- **Phiếu không có mã QR**: chưa bật ở Thiết lập, hoặc lúc in máy không lấy được mã. In lại là có.
- **Trong ngày** cũng ghi số đơn chưa có hóa đơn, bấm vào là tới danh sách.

*Đặc tả: [EIN-1](../specs/EIN-1-quan-ly-hoa-don.md) · Kết quả kiểm thử: [phần 78](../kiem-thu/78-hoa-don.md)*

# 9. Đơn hàng và bán mang đi

## Quy trình bán mang đi

| Bước | Ai làm |
|---|---|
| Chọn hàng, ghi tên khách, lưu đơn | Nhân viên bán hàng, thu ngân, quản lý |
| Thu tiền | Thu ngân, quản lý |
| Giao khách, đơn tự đóng | Nhân viên bán hàng, thu ngân, quản lý |

**Quy tắc**
- Mang đi phải **thu đủ tiền mới giao được**.
- Mỗi đơn có một số trong ngày, bắt đầu từ 1 và chạy liên tục, chung cho đơn ở quầy, mang đi và giao tận nơi. Đơn hủy vẫn giữ số của nó.
- Giao xong thì đơn đóng, không sửa được nữa. Khách trả lại thì làm theo [bài 13. Đổi, trả hàng](13-doi-tra-hang.md).
- Muốn thu tiền thì phải đang mở ca ([bài 5](5-thu-tien-ca.md)).

## 1. Bán mang đi
Vào **Đơn hàng**, bấm **Bán mang đi**.

![Chọn hàng mang đi](anh/9-1-ban-mang-di.png)

1. Bấm mặt hàng. Bấm lần nữa là thêm một cái.
2. Ghi tên gọi khách nếu cần. Không ghi thì gọi khách bằng số đơn.
3. Bấm **Lưu đơn**. Hộp thu tiền tự mở; khách chưa trả thì bấm **Bỏ qua**, thu sau.

## 2. Xem đơn đang bán

![Đơn đang bán](anh/9-2-dang-ban.png)

1. Tìm theo số đơn, tên khách hoặc người mở đơn.
2. Lọc theo việc cần làm: cần giao, chờ thu, chờ duyệt.
3. Chỉ xem một loại: tại quầy, mang đi hay giao tận nơi.
4. Thu tiền ngay từ danh sách. Bấm vào chỗ khác của hàng để mở đơn.

Bấm tên cột để sắp xếp. Trên máy tính, hai nút ở cuối hàng công cụ đổi giữa **Danh sách** và **Theo chặng**, tức mỗi chặng một cột.

## 3. Giao khách

![Đơn đã giao](anh/9-3-da-giao.png)

1. Thu đủ tiền thì đơn tự giao và đóng.
2. Khách mang hàng tới trả thì bấm **Đổi, trả hàng** ở đây.

Chủ cửa hàng tắt **Thu đủ thì tự giao và đóng đơn** ở [Thiết lập](23-thiet-lap.md) thì phải tự bấm **Giao khách**. Hàng phải ghi serial và đơn giao tận nơi cũng vậy.

## 4. Xem lại đơn các ngày
Thu ngân và quản lý bấm **Theo ngày**.

![Đơn theo ngày](anh/9-4-theo-ngay.png)

1. Lùi, tiến từng ngày. Bấm vào ngày để mở lịch.
2. Bấm **Tổng** để xếp theo số tiền. Bấm lần nữa để đảo thứ tự.

Lọc **Có giảm, hoàn** để chỉ xem đơn có giảm giá hoặc hoàn tiền. Trên máy tính, nút cuối hàng công cụ cho chọn cột cần xem.

## 5. Tìm đơn khi khách mất bill
Thu ngân và quản lý dùng khi khách mang hàng tới mà không còn bill.

![Tìm đơn theo hàng](anh/9-5-tim-theo-mon.png)

1. Bấm **Tìm theo hàng**. Ở màn **Quầy**, nút **Khách trả hàng** cũng mở phần này.
2. Quét hàng khách mang tới, hoặc gõ tên. Không cần dấu, gõ thiếu cũng được: "ao den l".
3. Tìm trong 30 hay 90 ngày qua.
4. Đối chiếu ngày và số lượng với lời khách. Bấm vào hàng để mở đơn.
5. Đúng đơn thì bấm nút mũi tên **Đổi, trả** ở cuối dòng, rồi làm theo [bài 13](13-doi-tra-hang.md).

Chỉ tìm được đơn bán ở chi nhánh đang chọn. Nhiều đơn giống nhau thì hỏi thêm khách mua lúc mấy giờ, trả bao nhiêu tiền; bấm **Tổng** để xếp theo số tiền.

## 6. Tìm nhanh từ bất kỳ đâu
Bấm **Tìm nhanh**, hoặc phím Ctrl K (máy Mac: ⌘ K). Gõ vài chữ, không cần dấu: số đơn, tên khách, hay tên mục như "kho". Bấm Enter để mở.

*Đặc tả: [ORD-1](../specs/ORD-1-don-mang-di-va-so-don.md), [ORD-8](../specs/ORD-8-tim-don-theo-mon.md) · [Kết quả kiểm thử](../kiem-thu/13-don-hang-mang-di.md)*

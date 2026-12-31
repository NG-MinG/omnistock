---
name: money-and-orders
description: Quy tắc đúng đắn cho đơn hàng, thanh toán, hoàn tiền, tồn kho, ca thu ngân, voucher, điểm, hoa hồng và hóa đơn điện tử của Omnistock. Dùng khi viết hoặc sửa bất kỳ code nào tính tiền, đổi trạng thái đơn, trừ kho, xác nhận chuyển khoản, đóng ca, đồng bộ đơn POS offline hoặc phát hành hóa đơn.
---

# Tiền và đơn hàng

Đọc `docs/08-nghiep-vu-chuan.md` trước: thứ tự tính tiền, ba trục trạng thái, bỏ/hủy/hoàn, ca, kho. File này chỉ nói cách code.

## Tiền
- `bigint` VND trong database, `long` trong Java. Không `double`/`float`. Tỷ lệ dùng `BigDecimal` và làm tròn ở **một** hàm chung.
- Phân bổ giảm giá theo dòng: tổng các dòng phải đúng bằng tổng đơn; phần lẻ dồn vào dòng lớn nhất.
- Server tính lại tất cả. Client chỉ gửi ID, số lượng, mã voucher.
- Đơn chụp lại tên, giá, thuế suất. Không join sang giá hiện tại để hiện đơn cũ.
- Thuế suất và ngưỡng là dữ liệu có ngày hiệu lực, không viết trong code.

## Ghi nhận
- Không xóa, không sửa giao dịch. Hoàn, hủy, điều chỉnh là bản ghi mới tham chiếu bản gốc, có lý do, người làm, người duyệt.
- Tổng hoàn không vượt số đã trả: kiểm trong transaction có khóa dòng gốc.
- Mọi lệnh ghi có khóa chống trùng, ràng buộc duy nhất trong database. Gửi lại cùng khóa trả kết quả cũ; cùng khóa mà khác nội dung trả lỗi.
- Đổi trạng thái qua một hàm máy trạng thái, có điều kiện trạng thái cũ, ghi `order_event`.

## Tranh chấp
- Sửa bản ghi thường: `@Version`, xung đột trả 409. Quy tắc trên nhiều dòng: `@Lock(PESSIMISTIC_WRITE)` theo thứ tự cố định.
- Kho online và voucher: `@Modifying` một câu `UPDATE ... WHERE còn đủ`, kiểm số dòng bị ảnh hưởng. Không đọc rồi mới ghi.
- Khóa nhiều SKU theo thứ tự cố định.
- Không gọi mạng trong transaction. Hết giờ chờ nghĩa là **chưa biết**: hỏi lại trạng thái, không coi là thất bại.

## Chuyển khoản
Chỉ ghi "đã trả" từ tín hiệu đã xác thực của ngân hàng/cổng thanh toán, khớp mã đơn **và** số tiền **và** tài khoản nhận. Thiếu, thừa, không khớp: đưa vào hàng chờ xử lý, không tự đoán.

## Hóa đơn
- Tách khỏi giao dịch bán: lỗi nhà cung cấp không được chặn thu tiền. Đưa vào hàng đợi, theo dõi tới khi gửi xong.
- Trước khi thử lại, hỏi nhà cung cấp hóa đơn đó đã phát hành chưa.
- Hóa đơn máy tính tiền sai: lập hóa đơn thay thế. Thời điểm lập và ca trả hàng còn chờ kế toán (L3, L4 trong `docs/04`): không tự đặt quy tắc.

## Test bắt buộc
Gửi đúp cùng khóa · 20 luồng tranh món cuối · hoàn hai lần song song · webhook trả tiền tới trước khi đơn commit · đơn offline gửi lại · tổng dòng bằng tổng đơn với dữ liệu ngẫu nhiên.

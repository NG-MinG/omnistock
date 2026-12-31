# DIN-4 (tiếp): Khách tự đặt bàn qua web

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (dữ liệu cá nhân, đường công khai, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Khách muốn giữ bàn phải gọi điện đúng lúc quán đang đông. Quán đã có trang đặt hàng riêng ([ORD-3](ORD-3-web-dat-hang-va-giao.md)) và lịch đặt bàn ([DIN-4](DIN-4-dat-ban-truoc.md)), chỉ thiếu chỗ nối hai thứ.

## Phạm vi
Làm: khách gửi yêu cầu đặt bàn từ trang của cửa hàng; quán xác nhận hoặc từ chối; khách xem kết quả và tự hủy.

Không làm: tự xác nhận theo số bàn trống (chưa có số ghế của bàn); cho khách thấy bàn nào trống (đối thủ và người phá đoán được quán đông hay vắng); tiền cọc (PAY-7); nhắn tin cho khách (CHN-5).

## Quy tắc
1. Chủ, quản lý bật **Nhận đặt bàn** ở trang đặt hàng. Mặc định tắt. Độc lập với việc đang nhận đơn hay tạm nghỉ.
2. Khách gửi tên, số điện thoại, số khách 1–30, giờ tới, ghi chú. Giờ tới nằm trong giờ nhận đơn của trang, trước ít nhất 60 phút, trong 30 ngày.
3. Yêu cầu **chưa giữ bàn nào**. Nhân viên có quyền ghi đặt bàn mở ra, chọn bàn hoặc để sau rồi lưu: lúc đó mới thành lần đặt. Từ lúc này theo đúng quy tắc của DIN-4.
4. Từ chối thì khách thấy "Cửa hàng không nhận được". Tới giờ mà quán chưa trả lời thì yêu cầu hết hạn.
5. Khách tự hủy được khi còn chờ hoặc đã xác nhận, trước giờ hẹn. Quán thấy "Khách hủy".
6. Mỗi điện thoại hoặc số điện thoại có tối đa 2 lần đặt còn hiệu lực; mỗi cửa hàng tối đa 50 yêu cầu chờ.

## Quyền
Trả lời yêu cầu: chủ, quản lý, thu ngân. Phục vụ xem được, số điện thoại đã che. Bật tắt: chủ, quản lý.

## Tiêu chí chấp nhận
- AC1. Trang chưa bật → 409 `BOOKING_NOT_OFFERED`. Sai mã → 404.
- AC2. Gửi lại cùng mã, cùng nội dung → một yêu cầu; khác nội dung hoặc máy khác → 409 `BOOKING_REUSED`.
- AC3. Sớm hơn 60 phút, xa hơn 30 ngày, ngoài giờ → 409 `TIME_NOT_AVAILABLE`. Lần đặt thứ ba từ một máy, hoặc cùng số điện thoại từ máy khác → 409 `TOO_MANY_WAITING`.
- AC4. Yêu cầu chờ không chặn bàn, không hiện trên sơ đồ, không hiện trong lịch ngày; hiện ở danh sách chờ trả lời.
- AC5. Quán lưu với bàn đã có khách đặt chồng giờ → 409 `TABLE_BOOKED`, yêu cầu vẫn chờ. Lưu được → khách thấy đã giữ chỗ. Hai người cùng lưu → một lần được nhận.
- AC6. Không nhận khách vào bàn khi chưa xác nhận → 409 `BOOKING_ENDED`. Từ chối → khách thấy kết quả; số điện thoại đã che.
- AC7. Khách hủy lần đã giữ → bàn nhả ngay. Hủy lại → không đổi. Đã tới giờ hẹn hoặc đã ngồi → 409. Máy khác hủy → 404.
- AC8. Khách chỉ thấy lần đặt gửi từ máy mình, không thấy tên bàn hay tên nhân viên.
- AC9. Lần đặt từ web xong quá 30 ngày → xóa tên, ghi chú.
- AC10. Tenant khác, cửa hàng khác → 404. Bếp, kho, tài xế → 403.

## Lạm dụng
- **Đặt phá:** không giữ bàn khi chưa có người xác nhận; giới hạn theo máy, số điện thoại, cửa hàng, địa chỉ mạng. Số điện thoại **chưa xác thực**: quán gọi lại đoàn đông.
- **Đoán mã, xem lần đặt của người khác:** như ORD-3.
- **Nhân viên** lấy số điện thoại: như DIN-4.
- **Partner, tenant khác:** RLS chặn.

## Dữ liệu và API
Migration V39: `table_booking` thêm trạng thái `REQUESTED`, cột `guest_hash`; `web_shop.booking`. Module `webshop` lo mã trang, giờ mở; module `dining` giữ bảng và quy tắc, mở ra qua `GuestBookings`.

Công khai: `GET /api/v1/public/shop/bookings`, `PUT …/bookings/{id}`, `PUT …/bookings/{id}/cancelled`. Nhân viên: `GET /api/v1/stores/{storeId}/bookings/requested`; xác nhận và từ chối dùng `PUT bookings/{id}` và `PUT bookings/{id}/ended` đang có.

Khách tự hủy không có người dùng nên không ghi nhật ký; `ended_by` trống cho biết việc đó.

## Dữ liệu cá nhân
Như ORD-3: chỉ để giữ bàn, xóa sau 30 ngày, trang ghi rõ.

## Câu hỏi còn mở
- 60 phút, 30 ngày, 30 khách là giả định, cần hỏi quán thật.

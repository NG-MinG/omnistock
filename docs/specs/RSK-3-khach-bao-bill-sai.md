# RSK-3: Khách báo "bill này sai"

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (không đổi tiền, đơn; đường ghi công khai)

## Vấn đề
Khách bị đòi khác số trong máy, bị tính món không gọi, hoặc trả tiền xong thì nhân viên hủy món rồi bỏ túi (F-01, F-03, F-05). Khách là người duy nhất biết mình đã trả bao nhiêu, nhưng chỉ nói được với chính người thu tiền. Bàn đóng xong thì điện thoại của khách không còn thấy gì.

## Phạm vi
Làm: điện thoại đã được nhân viên xác nhận vẫn thấy tổng bill trong 2 giờ sau khi bàn đóng; nút báo bill sai lúc bàn đang mở hoặc trong 2 giờ đó; cảnh báo cho chủ quán.

Không làm: đơn khách đặt qua web (khách đã có số điện thoại cửa hàng và thấy đơn của mình), trả lời khách, tự hoàn tiền, QR trên phiếu tạm tính giấy, báo qua Zalo.

## Quy tắc
1. Chỉ điện thoại **đã được nhân viên xác nhận** trong đúng lượt ngồi đó mới thấy bill và báo được. Mã QR chụp mang về không báo được.
2. Sau khi bàn đóng, khách thấy **số tiền quán đã ghi** và giờ đóng, trong 2 giờ. Bàn bị hủy hết món thì hiện 0 ₫: đó chính là điều khách cần thấy.
3. Khách chọn một trong bốn: bị đòi khác số trên màn hình (ghi được số bị đòi), có món không gọi, tài khoản nhận tiền không phải của quán, chuyện khác (bắt buộc ghi). Lời ghi tối đa 300 ký tự.
4. Mỗi lượt ngồi báo **một lần**, kể cả nhiều điện thoại. Không sửa, không rút.
5. Máy chủ tự ghi tổng tiền tại lúc báo; khách không gửi số đó lên.
6. Báo xong thành cảnh báo "Khách báo bill sai" kèm bàn, số tiền trong máy, số bị đòi. Người liên quan là mọi nhân viên từng thao tác trên các bill của bàn. **Quản lý có tên trong đó không thấy**; chủ quán luôn thấy. Phục vụ, thu ngân không xem được cảnh báo.
7. Đây là lời của khách, chưa phải kết luận. Không tự đổi bill, không khóa ai.

## Tiêu chí chấp nhận
- AC1. Điện thoại đã xác nhận, bàn đang mở, báo bị đòi 80.000 khi bill 50.000 → chủ quán thấy cảnh báo: bàn, 50.000, 80.000, lời ghi. Bill không đổi.
- AC2. Đóng bàn → điện thoại đó thấy tổng và giờ đóng, báo được. Quá 2 giờ → không thấy, báo → 409 `NO_BILL`.
- AC3. Thu tiền rồi hủy hết món, đóng bàn → khách thấy 0 ₫.
- AC4. Điện thoại chưa xác nhận, điện thoại của lượt khách sau, mã bàn khác → không thấy bill cũ, báo → 409 `NO_BILL`.
- AC5. Gửi lại cùng mã, cùng nội dung → một lần báo. Khác nội dung, hoặc điện thoại khác cùng bàn → 409 `BILL_REPORTED`. Hai điện thoại gửi cùng lúc → một lần báo.
- AC6. Quản lý đã thao tác trên bill không thấy cảnh báo, kết luận → 404. Quản lý khác thấy.
- AC7. "Chuyện khác" mà không ghi gì → 400. Lời ghi quá 300 ký tự, số âm → 400.
- AC8. Tenant khác không thấy. Role ứng dụng không sửa, không xóa được lời báo.

## Ca lỗi
Mất mạng rồi gửi lại: cùng mã nên không trùng. Hai điện thoại cùng báo: khóa phiên bàn chính, rồi chỉ mục duy nhất theo bill chính là hàng rào cuối.

## Lạm dụng
- **Khách phá:** phải được xác nhận tại bàn, mỗi lượt ngồi một lần, và giới hạn tốc độ của đường công khai.
- **Đối thủ, khách ép giảm giá:** lời báo không tự giảm hay hoàn tiền; cảnh báo hiện cả số trong máy để đối chiếu.
- **Nhân viên báo trước để chặn khách báo thật:** nhân viên phải dùng một điện thoại đã được xác nhận ở bàn đó; khách thấy "đã báo" dù mình chưa báo. Rủi ro còn lại, chấp nhận.
- **Nhân viên không xác nhận điện thoại nào** (ghi món hộ hết): khách không có đường báo. Còn lại các luật R1, R3 và kiểm kê.
- **Lời ghi có mã độc:** chỉ hiện dạng chữ.

## Dữ liệu và API
Bảng `bill_report` (V45), chỉ thêm, duy nhất theo bill chính; module `dining`. Phát sự kiện `BillDisputed`; `risk` nghe và ghi `risk_alert` luật `GUEST_REPORT` với `problem`, `asked`.

`GET /api/v1/public/table` thêm `bill` (`total`, `closedAt`, `reported`). `PUT /api/v1/public/bill-reports/{id}`.

## Dữ liệu cá nhân và pháp lý
Không hỏi tên hay số điện thoại. Lưu mã băm của điện thoại như lượt gọi món. Khách có thể tự ghi thông tin cá nhân vào lời báo. Thời hạn giữ: **chưa xác minh**, hỏi cùng cảnh báo ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)).

## Phát hành
V45 thêm một bảng, hai cột trống. Lùi bản được khi chưa có lời báo nào.

## Câu hỏi còn mở
- 2 giờ sau khi đóng bàn là giả định.
- Có nên báo ngay cho quản lý đang có mặt không, khi quản lý đó có tên trong bill.

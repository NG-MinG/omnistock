# SVC-1: Lịch hẹn theo người làm

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (dữ liệu cá nhân, migration, quyền) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Salon, spa, tiệm sửa chữa hẹn khách theo **người làm** và giờ. Đang ghi vào sổ hoặc nhắn tin nhau: hai người nhận hai khách cho cùng một thợ, khách tới phải chờ. [Đặt bàn](DIN-4-dat-ban-truoc.md) không dùng được vì thứ bị trùng là thợ, không phải bàn.

## Phạm vi
Làm: danh sách người làm của từng cửa hàng; ghi, sửa, hủy lịch hẹn; chọn dịch vụ sẽ làm; xem theo ngày, gom theo người làm; ghi khách đã tới; làm xong thì mở Quầy với sẵn các dịch vụ để tính tiền; ghi không tới.

Không làm: khách tự hẹn qua web; nhắn tin nhắc khách (CHN-5); ca làm theo giờ của từng người (ngày nghỉ: [SVC-4](SVC-4-tra-hoa-hong-ngay-nghi.md)); hoa hồng, thẻ nhiều buổi (SVC-2); một lần hẹn nhiều người làm (ghi thành nhiều lịch).

## Quy tắc
1. Người làm chỉ là một cái tên của cửa hàng, không cần tài khoản đăng nhập. Chủ, quản lý thêm, sửa, ngừng. Hai người đang làm không trùng tên.
2. Lịch hẹn có tên khách, giờ, thời lượng 5 phút tới 12 giờ. Số điện thoại, dịch vụ (tối đa 10), người làm, ghi chú để trống được.
3. Một người làm không nhận hai lịch chồng giờ. Nối đuôi nhau thì được. Lịch chưa chọn người thì không chặn ai.
4. Dịch vụ phải là hàng loại **dịch vụ** đang bán ở cửa hàng đó. Tên chụp lại lúc ghi. Lịch hẹn **không giữ giá**: tiền tính theo giá lúc bán.
5. Giờ hẹn sau bây giờ và trong 180 ngày. Sửa việc khác của lịch đang trễ mà giữ giờ thì được.
6. Khách tới, hủy (có lý do), không tới (chỉ sau giờ hẹn): không đảo lại được. Khách chỉ ghi "đã tới" trong đúng ngày hẹn.
7. Không ngừng được người còn lịch chưa tới.
8. Xong thì số điện thoại chỉ còn 3 số cuối. Nhật ký không có tên, số điện thoại, ghi chú của khách.
9. Đơn lập từ lịch hẹn ghi lại lịch đó. Mỗi lịch có tối đa **một đơn chưa hủy**, chặn ở database. Đơn bị hủy thì tính lại được. Chỉ tính tiền lịch đã ghi "khách tới", kể cả khách tới từ hôm trước.

## Quyền
Chủ, quản lý, thu ngân: xem, ghi, sửa, hủy, nhận khách. Danh sách người làm: chủ, quản lý sửa. Vai trò khác, cửa hàng khác, tenant khác: không thấy.

## Tiêu chí chấp nhận
- AC1. Ghi, sửa, xem lại đúng; gửi lại cùng nội dung → một lịch, một dòng nhật ký; hai người cùng sửa → người sau 409 `EDIT_CONFLICT`.
- AC2. Hai người cùng lúc ghi một thợ chồng giờ → đúng một lần được, lần kia 409 `WORKER_BUSY`. Nối đuôi, hoặc chưa chọn thợ thì được.
- AC3. Giờ đã qua hoặc xa hơn 180 ngày → 400 `INVALID_TIME`.
- AC4. Hàng không phải dịch vụ → 409 `NOT_A_SERVICE`; dịch vụ đổi tên sau đó thì lịch cũ giữ tên cũ.
- AC5. Khách tới: gửi lại không đổi gì; khác ngày → 409 `APPOINTMENT_NOT_TODAY`; đã xong → 409 `APPOINTMENT_ENDED`.
- AC6. Không tới trước giờ hẹn → 409 `APPOINTMENT_NOT_DUE`.
- AC7. Xong thì điện thoại chỉ còn 3 số cuối; nhật ký không có tên, số, ghi chú.
- AC8. Trùng tên người đang làm → 409 `WORKER_NAME_TAKEN`; ngừng người còn lịch → 409 `WORKER_BUSY`.
- AC9. Phục vụ, bếp, kho → 403. Cửa hàng khác, người làm của cửa hàng khác, tenant khác → 404. Role ứng dụng không xóa được dòng nào.
- AC10. Đọc lịch một ngày: số câu lệnh không tăng theo số lịch.
- AC11. Tính tiền lịch chưa ghi khách tới → 409 `APPOINTMENT_NOT_ARRIVED`. Lịch của cửa hàng khác, tenant khác → 404.
- AC12. Lịch đã có đơn → 409 `APPOINTMENT_BILLED`, nêu tên đơn. Hai quầy cùng tính một lịch → đúng một đơn. Gửi lại đúng đơn đó thì được. Đơn đã hủy → lập được đơn mới.

## Ca lỗi
Gửi hai lần: AC1, AC5. Hai người cùng chọn một thợ: khóa dòng người làm trước khi kiểm. Khóa: lịch hẹn → người làm → nhật ký; khi tính tiền: lịch hẹn → đơn → nhật ký.

## Lạm dụng
- **Nhân viên** chép số khách: phục vụ, bếp, kho không thấy; xong là che trong database.
- **Nhân viên** hủy lịch rồi làm riêng, bỏ túi: lịch hủy còn trong danh sách kèm lý do, người hủy nằm trong nhật ký. Chưa có luật cảnh báo riêng.
- **Nhận khách mà không lập đơn:** màn Lịch hẹn có bộ lọc **Chưa tính tiền** kèm số đếm: khách đã tới mà chưa có đơn. Chưa tự cảnh báo.
- **Partner** không có quyền; **tenant khác** bị RLS chặn.

## Dữ liệu và API
V63: `service_worker`, `appointment`, `appointment_service`; RLS ép buộc, khóa ngoại ghép, không có quyền xóa lịch. V75: `sales_order.appointment_id`, khóa ngoại ghép tới lịch cùng cửa hàng, chỉ mục duy nhất trên đơn chưa hủy.

`GET workers`, `PUT workers/{id}`, `GET appointments?date=`, `PUT appointments/{id}`, `PUT appointments/{id}/arrived`, `PUT appointments/{id}/ended`, dưới `/api/v1/stores/{storeId}`. Đơn quầy nhận thêm `appointmentId`; mỗi lịch trả thêm `order` (mã, tên đơn).

## Dữ liệu cá nhân và pháp lý
Tên, số điện thoại khách để giữ hẹn và gọi lại; che số khi xong. Thời hạn xóa tên, ghi chú: **chưa xác minh**, như DIN-4. Tên người làm là dữ liệu của nhân viên cửa hàng.

## Phát hành
Chỉ thêm bảng. Mục **Lịch hẹn** (`SHOW_APPOINTMENTS`) bật sẵn cho ngành salon, spa, sửa chữa; ngành khác tắt sẵn, chủ tự bật ở Thiết lập.

## Câu hỏi còn mở
- Salon hẹn theo thợ hay theo ghế? Một thợ có làm hai khách xen kẽ (chờ thuốc nhuộm) không? Hiện không cho chồng giờ.

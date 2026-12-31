# DIN-4: Đặt bàn trước

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (dữ liệu cá nhân, migration, quyền)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Khách gọi giữ bàn, thu ngân ghi vào sổ hoặc giấy dán. Giờ đông, phục vụ xếp khách vãng lai vào bàn đã giữ, hoặc hai người cùng nhận một bàn cho hai nhóm.

## Phạm vi
Làm: nhân viên ghi khách đặt (tên, số điện thoại, số khách, giờ, bàn, ghi chú); xem theo ngày; báo trên sơ đồ bàn; nhận khách vào bàn; hủy; ghi khách không tới.

Làm ở đặc tả riêng: [tiền cọc](PAY-7-tien-coc.md), [khách tự đặt qua web](DIN-4-khach-tu-dat-ban.md).

Không làm: nhắn tin nhắc khách (cần Zalo ZBS, CHN-4); xếp bàn tự động theo số ghế; giữ nhiều bàn trong một lần đặt (ghi vào ghi chú, tới nơi thì gộp bàn).

## Luồng chính
1. Chủ, quản lý, thu ngân ghi một lần đặt. Bàn có thể để trống, chọn sau.
2. Một bàn không nhận hai lần đặt chồng giờ. Mỗi lần giữ 2 giờ, chọn được từ 30 phút tới 12 giờ.
3. Trong 3 giờ trước giờ hẹn, sơ đồ bàn hiện tên và giờ khách đặt. Bấm vào bàn đó thì hỏi: khách đặt đã tới, hay khách khác. Bàn vẫn mở được cho khách khác: chỉ nhắc, không khóa, vì quán có thể xoay kịp.
4. Khách tới: chọn bàn, máy mở phiên cho bàn đó rồi ghi lần đặt là đã tới. Lỡ mở bàn thẳng cho khách này thì **gắn lần đặt vào bàn đang mở**, để cọc và bill đi cùng nhau. Phục vụ, thu ngân gắn được trong 30 phút từ lúc mở bàn; sau đó chỉ quản lý, chủ. Một bàn chỉ gắn một lần đặt.
5. Khách hủy hoặc quán hủy thì chọn lý do. Quá giờ mà không tới thì ghi "Không tới". Cả hai không đảo lại được; ghi nhầm thì đặt lại.

## Tiêu chí chấp nhận
- AC1. Ghi, sửa, xem lại đúng nội dung; gửi lại cùng nội dung không tạo thêm và không thêm nhật ký; hai người cùng sửa thì người sau nhận 409 `EDIT_CONFLICT`.
- AC2. Hai người cùng đặt một bàn chồng giờ → chỉ một lần được nhận, lần kia 409 `TABLE_BOOKED`. Nối đuôi nhau (kết thúc 19:00, bắt đầu 19:00) thì được.
- AC3. Giờ đã qua, hoặc xa hơn 180 ngày → 400 `INVALID_TIME`. Sửa tên của lần đặt đang trễ mà giữ nguyên giờ thì được.
- AC4. Khách đặt tới → phiên mở ở đúng bàn; gửi lại không mở phiên thứ hai; bàn đang có khách → 409 `TABLE_OCCUPIED`, lần đặt giữ nguyên.
- AC5. Đặt cho ngày khác thì chưa nhận khách được → 409 `BOOKING_NOT_TODAY`.
- AC6. "Không tới" chỉ ghi được sau giờ hẹn → 409 `BOOKING_NOT_DUE`. Hủy phải có lý do. Đã xong thì không sửa, không đổi kết quả → 409 `BOOKING_ENDED`.
- AC7. Khi xong (tới, hủy, không tới), số điện thoại trong bảng chỉ còn 3 số cuối. Nhật ký không có tên, số điện thoại, ghi chú.
- AC8. Phục vụ xem được lịch và nhận khách, số điện thoại đã che, không ghi hay hủy được → 403. Bếp, kho không xem được.
- AC9. Sơ đồ bàn hiện lần đặt gần nhất trong 3 giờ tới; đã xong thì hết hiện.
- AC10. Không ngừng dùng được bàn còn lần đặt chưa tới → 409 `TABLE_BOOKED`.
- AC11. Cửa hàng khác, tenant khác → 404. Role ứng dụng không xóa được dòng nào.
- AC12. Đọc lịch một ngày: số câu lệnh không tăng theo số lần đặt.
- AC13. Gắn vào bàn trống → 409 `TABLE_EMPTY`; bàn đã gắn lần đặt khác → 409 `TABLE_ALREADY_LINKED`; phục vụ, thu ngân gắn khi bàn mở quá 30 phút → 409 `TABLE_OPENED_LONG_AGO`, chủ, quản lý thì được. Không mở phiên thứ hai; gửi lại không đổi gì.

## Ca lỗi
Gửi hai lần: AC1, AC4. Hai người cùng chọn một bàn: khóa bàn trước khi kiểm. Phục vụ xếp khách vãng lai đúng lúc thu ngân nhận khách đặt: bên khóa bàn trước thắng.

## Lạm dụng
- **Nhân viên** chép số điện thoại khách: phục vụ chỉ thấy 3 số cuối; xong là che ngay trong database.
- **Nhân viên** giữ bàn đẹp cho người quen bằng lần đặt giả: lần đặt có người ghi và kết quả trong nhật ký. Chưa có luật cảnh báo riêng.
- **Nhân viên** gắn lần đặt có cọc của khách không tới vào bàn người khác để cọc không bị báo (R13): chỉ gắn được trong 30 phút đầu, khi chưa biết bill bao nhiêu; nhật ký có riêng `BOOKING_LINKED`.
- **Khách** đặt rồi không tới: quán thấy "Không tới" trong lịch. Không lập danh sách đen, không chia sẻ giữa các quán.
- **Partner** không có quyền; **tenant khác** bị RLS chặn.

## Dữ liệu và API
Bảng `table_booking` (V37), RLS ép buộc, khóa ngoại ghép tới `store`, `dining_table`, `table_session`. Role ứng dụng không có quyền xóa.

`GET bookings?date=` · `PUT bookings/{id}` · `PUT bookings/{id}/seated` `{tableId, alreadySeated}` · `PUT bookings/{id}/ended`, đều dưới `/api/v1/stores/{storeId}`. `GET floor` thêm `booking`. Thứ tự khóa: lần đặt → bàn → đơn → nhật ký.

## Dữ liệu cá nhân và pháp lý
Tên và số điện thoại, chỉ để giữ bàn và gọi lại. Che số khi xong. Tên và ghi chú còn lại trong lịch cũ; thời hạn xóa **chưa xác minh**, chờ luật sư. Không dùng để quảng cáo; muốn vậy phải ghi khách ở [CRM-1](PAY-5-khach-no.md) kèm đồng ý. Không ra khỏi hệ thống.

## Phát hành
Chỉ thêm bảng, lùi được bằng cách ẩn mục menu. Bán lẻ không có mục này.

## Câu hỏi còn mở
- Giữ mặc định 2 giờ và nhắc trước 3 giờ là giả định, cần hỏi quán thật.
- Có tự nhả bàn khi khách trễ 15 phút không? Hiện để người quyết.

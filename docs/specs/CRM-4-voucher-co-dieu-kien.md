# CRM-4: Voucher theo cửa hàng, khung giờ, thứ trong tuần

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, migration)

## Vấn đề
Voucher hiện dùng được ở mọi cửa hàng, mọi giờ ([CRM-2](CRM-2-diem-hang-voucher.md)). Quán chỉ muốn kéo khách buổi trưa, hay chỉ mừng khai trương một chi nhánh, thì phải dặn miệng thu ngân, và khách mang mã tới lúc đông vẫn được giảm.

## Phạm vi
**Làm:** khi tạo voucher chọn thêm cửa hàng, thứ trong tuần, khung giờ. Không chọn gì thì như cũ.

**Không làm:** voucher riêng theo món (làm sau, ở [CRM-5](CRM-5-voucher-theo-mon-va-kenh.md)) · nhiều khung giờ trong một voucher · cho riêng một hạng khách · khách tự nhập mã trên điện thoại.

## Quy tắc
1. Cửa hàng: để trống là mọi cửa hàng, hoặc chọn một hay nhiều cửa hàng của quán.
2. Thứ trong tuần: ít nhất một ngày, mặc định cả tuần. Khung giờ: để trống là cả ngày. Giờ kết thúc nhỏ hơn giờ bắt đầu là qua đêm.
3. **Khung qua đêm thuộc ngày bắt đầu:** voucher T6 22:00–02:00 dùng được lúc 01:00 sáng T7, và lần cuối của ngày kết thúc vẫn chạy hết khung. Giờ kết thúc không tính: khung tới 14:00 thì 14:00 đã hết. Voucher cả ngày tính thứ theo ngày kinh doanh.
4. Điều kiện xét **lúc nhập mã**, theo giờ của máy chủ ở Việt Nam. Bill đã áp thì giữ khoản giảm khi qua giờ, vì khách đã được báo số tiền.
5. Thứ tự báo lỗi: mã, ngày, cửa hàng, giờ, đơn tối thiểu, khách, số lượt. Câu lỗi về giờ nói rõ khung được dùng để thu ngân đọc cho khách.
6. Điều kiện không sửa được sau khi tạo, như mọi điều khoản khác. Nhật ký lúc tạo ghi đủ.
7. Danh sách ghi "Chờ tới giờ" khi voucher đang trong đợt nhưng ngoài khung giờ hoặc ngoài thứ được dùng; "Đang chạy" chỉ khi gõ mã ngay lúc này là dùng được. Voucher chỉ dùng ở vài cửa hàng vẫn ghi "Đang chạy", tên cửa hàng hiện ngay cạnh.

## Quyền
Như CRM-2: chỉ chủ quán tạo; quản lý xem và dừng.

## Tiêu chí chấp nhận
- AC1. Voucher của cửa hàng 1, nhập ở cửa hàng 2 → `VOUCHER_WRONG_STORE`, bill không đổi, không mất lượt.
- AC2. Ngoài khung giờ hoặc sai thứ → `VOUCHER_WRONG_TIME`, câu lỗi có khung giờ.
- AC3. Khung qua đêm: đúng ở hai phía nửa đêm, theo ngày bắt đầu, kể cả ngày cuối.
- AC4. Áp trong giờ, thu tiền khi đã qua giờ → vẫn giảm.
- AC5. Gửi thiếu các trường mới → voucher như cũ. Voucher tạo trước khi nâng cấp dùng được mọi nơi, mọi giờ.
- AC6. Cửa hàng của quán khác → 404. Khung giờ thiếu một đầu, hai đầu bằng nhau, không có thứ nào → 400.
- AC7. Gửi lại cùng nội dung → không tạo trùng; khác điều kiện → `VOUCHER_FIXED`.
- AC8. Role ứng dụng không sửa, không xóa được điều kiện.

## Lạm dụng
- **Thu ngân áp mã trong giờ cho bàn quen rồi để bàn ngồi tiếp:** mỗi bill một lượt, có trần tiền, danh sách lượt dùng ghi ai áp lúc nào. Chấp nhận.
- **Chỉnh giờ máy tính tiền:** giờ lấy ở máy chủ.
- **Khách, đại lý, quán khác:** không có đường vào; bảng mới có RLS, khóa ngoại ghép.

## Dữ liệu và API
V55: `voucher` thêm `from_time`, `to_time`, `days`; bảng `voucher_store`, không có dòng nào là mọi cửa hàng. `PUT /vouchers/{id}` nhận thêm `storeIds`, `from`, `to`, `days`, đều có thể bỏ trống.

⚖️ Thông báo khuyến mại có điều kiện giờ, địa điểm: **chưa xác minh**, hỏi cùng CRM-2.

## Phát hành
Chỉ thêm cột có mặc định và một bảng. Lùi về bản cũ thì **voucher có điều kiện thành dùng được mọi nơi, mọi giờ**: dừng chúng trước khi lùi.

# CAT-4: Ảnh món và nguyên liệu

**Trạng thái:** Đã duyệt theo ủy quyền của chủ dự án 23/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (nhận tệp từ ngoài, thêm đường đọc không đăng nhập, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Khách quét QR chỉ thấy tên món nên phải hỏi phục vụ "món này là món gì". Nhân viên mới tìm món, tìm nguyên liệu bằng cách đọc từng dòng chữ.

## Phạm vi
**Làm:** một ảnh cho mỗi món, mỗi nguyên liệu; chụp bằng điện thoại hoặc chọn tệp ngay trong phiếu sửa; đổi, bỏ ảnh; hiện ở mọi danh sách có món, nguyên liệu và ở trang khách.

**Không làm:** nhiều ảnh một món, cắt hay chỉnh màu, ảnh cho tùy chọn, ảnh riêng từng cửa hàng, tự dọn ảnh không còn dùng.

## Quy tắc
1. Ai sửa được món, nguyên liệu thì tải được ảnh: chủ quán, quản lý phụ trách mọi cửa hàng.
2. Máy chủ **chỉ nhận JPEG**, tối đa 2 MB và 12 triệu điểm ảnh. Kích thước đọc từ đầu tệp **trước** khi giải mã, nên tệp nhỏ giả làm ảnh khổng lồ không làm hết bộ nhớ. Trang web tự đổi PNG, WebP, HEIC (nếu trình duyệt đọc được) sang JPEG, xoay đúng chiều và thu nhỏ trước khi gửi.
3. Máy chủ vẽ lại ảnh thành hai cỡ và chỉ giữ hai bản đó: `small` cho danh sách, `large` cho trang khách. Bản gốc bị bỏ, kèm theo vị trí chụp, tên máy và mọi thứ giấu trong tệp.
4. **Mã ảnh do máy chủ tính** từ mã quán và nội dung tệp. Gửi lại cùng ảnh ra cùng mã; không ai ghi đè được ảnh đã có, kể cả quán khác biết mã.
5. Ảnh nằm trong kho tệp S3, database chỉ giữ mã. Ghi tệp xong mới ghi database, và không gọi kho tệp trong transaction.
6. Món, nguyên liệu chỉ trỏ được tới ảnh của chính quán mình (khóa ngoại ghép).
7. **Đọc ảnh không cần đăng nhập**, vì thẻ `<img>` không gửi được token và khách quét QR cũng cần xem. Ai có đường dẫn thì xem được; đường dẫn không đoán được và không liệt kê được. Vì vậy không dùng cách này cho ảnh nhạy cảm; ảnh hàng hỏng đi đường riêng có đăng nhập ([INV-1](INV-1-xuat-nhap-ton.md), quy tắc 10).
8. Ảnh không bao giờ đổi nội dung nên trình duyệt được giữ một năm. Đổi ảnh là đổi mã.
9. Chưa có ảnh, hoặc ảnh không tải được, thì hiện biểu tượng theo tên như trước. Kho tệp hỏng không làm hỏng bán hàng.
10. Mỗi quán tối đa 5.000 ảnh.

## Luồng chính
1. Chủ quán mở phiếu sửa món, bấm "Thêm ảnh", chụp hoặc chọn tệp, thấy ảnh xem trước.
2. Bấm "Lưu món": trang tải ảnh lên, nhận mã, rồi lưu món kèm mã đó.
3. Màn hình gọi món, thực đơn, kho và điện thoại khách hiện ảnh mới.

## Tiêu chí chấp nhận
- AC1. Tải ảnh, gắn vào món → thực đơn chung, thực đơn cửa hàng, thực đơn khách đều có mã ảnh; đọc được cả hai cỡ mà không cần đăng nhập.
- AC2. Gắn vào nguyên liệu → danh sách tồn, phiếu, bảng xuất đều có mã ảnh. Bỏ ảnh → hết.
- AC3. Ảnh trả ra là JPEG mới, không vượt cỡ, không còn EXIF, GPS.
- AC4. Tệp không phải JPEG, JPEG bị cắt cụt, quá 2 MB, quá 12 triệu điểm → từ chối, không lưu gì.
- AC5. Gửi cùng ảnh hai lần, kể cả cùng lúc → cùng mã, một dòng.
- AC6. Hai quán gửi cùng ảnh → hai mã khác nhau. Gắn ảnh của quán khác → bị từ chối.
- AC7. Thu ngân, phục vụ, bếp, kho, quản lý một chi nhánh → 403. Không đăng nhập → 401.
- AC8. Đường đọc ảnh: mã lạ → 404; có giới hạn tần suất; không mở thêm đường nào khác cho người không đăng nhập.
- AC9. Kho tệp hỏng khi tải lên → báo lỗi, không có dòng ảnh; phiếu giữ nguyên thứ đang nhập, bấm lại được.
- AC10. Người khác vừa sửa món → ảnh đã chọn không mất sau khi tải lại bản mới.

## Ca lỗi
Mất mạng sau khi tải ảnh, trước khi lưu món: bấm lại thì ảnh ra cùng mã, không thừa. Bỏ dở: ảnh nằm lại trong kho, không ai thấy.

## Lạm dụng
- **Tệp độc giả làm ảnh:** chỉ một bộ giải mã chạy, ảnh được vẽ lại, trả ra kèm `nosniff`.
- **Làm cạn bộ nhớ, ổ đĩa:** trần dung lượng, điểm ảnh, số ảnh; mỗi lúc chỉ xử lý hai ảnh.
- **Tải ảnh dồn dập ở đường công khai:** giới hạn riêng theo địa chỉ, tách khỏi phần gọi món để khách xem ảnh không chặn khách gọi món.
- **Đăng ảnh phản cảm hoặc chép của người khác:** không tự phát hiện được. Bảng `photo` ghi ai tải; lần đổi ảnh của món có trong nhật ký.

## Dữ liệu và API
Bảng `photo` (chỉ ghi thêm, RLS ép buộc); cột `photo_id` ở `menu_item`, `stock_item`. Tệp: `{mã quán}/photos/{mã ảnh}/{cỡ}.jpg`.

`POST /api/v1/photos` (thân là JPEG) trả `{id}`. `GET /api/v1/public/photos/{mã quán}/{mã ảnh}/{cỡ}`. Các API món, nguyên liệu, tồn, phiếu, bảng xuất thêm `photoId`, được để trống.

## Dữ liệu cá nhân và pháp lý
Ảnh món không phải dữ liệu cá nhân, nhưng ảnh gốc có thể mang vị trí chụp nên bị xóa ngay khi nhận. Kho tệp đặt tại Việt Nam.

## Phát hành
Migration chỉ thêm bảng và cột trống. Cần 5 biến môi trường `S3_*` (docs/10-devops.md); thiếu thì API không khởi động. Lùi bản: cột thừa, không ảnh hưởng. Trong lúc đổi bản, trang quản trị cũ lưu món sẽ làm mất ảnh vừa gắn.

## Câu hỏi còn mở
- Nhà cung cấp S3 ở Việt Nam: chọn khi dựng máy chủ thật.
- Dọn ảnh không còn món nào dùng: làm khi dung lượng đáng kể.

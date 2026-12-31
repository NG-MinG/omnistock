# PAR-4: Đại lý triển khai quán

**Trạng thái:** Đã duyệt · **Mức rủi ro:** Đỏ (ghi dữ liệu vào quán mới, RLS, migration) · **Người duyệt:** AI duyệt theo ủy quyền 25/12/2026, chờ người review

## Vấn đề
Đại lý mở quán xong là hết việc trong phần mềm. Mỗi quán lại nhập thực đơn, bàn, thiết lập từ đầu; không biết quán còn thiếu bước nào; hẹn gì với chủ quán thì ghi sổ tay.

## Phạm vi
Làm:
- **Mẫu quán** của đại lý: món và giá gợi ý, bàn hoặc phòng, nhịp làm việc. Chọn mẫu lúc mở quán.
- **Việc mở quán**: thêm hai mốc (có bàn, có nhân viên) và màn chi tiết từng quán, kèm người liên hệ bấm là gọi.
- **Ghi chú chăm sóc** và ngày hẹn lại cho từng quán.

Không làm: lấy mẫu từ một quán đang bán (là chép dữ liệu quán này sang quán khác); áp mẫu cho quán đã mở; mẫu có ảnh, tùy chọn món, định lượng, tồn kho; mẫu dùng chung giữa các đại lý; nhắc hẹn qua Zalo hay email.

## Quy tắc
1. Mẫu là dữ liệu của đại lý, đại lý tự nhập. Không có đường nào lấy nội dung từ một quán.
2. Mẫu chỉ ghi vào quán **trong chính transaction tạo quán**, khi quán chưa có chủ và chưa có gì. Gửi lại yêu cầu không ghi lần hai, kể cả khi mẫu vừa sửa.
3. Ghi bằng đúng đường lưu món, bàn, ngăn tiền, thiết lập đang có, nên mọi kiểm tra và nhật ký như người thường làm. Nhật ký của quán ghi người của đại lý và mã mẫu.
4. Dòng có **đơn vị** là hàng hóa bán nguyên món; ngành dịch vụ thì là dịch vụ, không có tồn. Không có đơn vị là món nấu.
5. Bàn đánh số liên tục theo cách gọi: hai khu "Bàn" 10 và 5 thành Bàn 1–15.
6. Dùng mẫu thì có sẵn ngăn tiền "Quầy".
7. Giới hạn: 50 mẫu mỗi đại lý, 300 món, 40 nhóm, 20 khu, 200 bàn mỗi mẫu.
8. Hai mốc mới do máy ghi: bàn đầu tiên, nhân viên đầu tiên nhận lời. Bốn mốc cũ vẫn quyết định quán đang kẹt ở đâu; hai mốc mới chỉ là việc nên làm. Quán bán lẻ không có mốc bàn.
9. Ghi chú không sửa, không xóa; viết thêm dòng mới. Ngày hẹn đang có hiệu lực là của ghi chú **mới nhất**; ghi chú mới không có ngày là hết hẹn.
10. Ghi chú chỉ người của đại lý đó thấy. Quán và Omnistock không thấy trên màn hình nào.

## Luồng chính
1. Đại lý vào **Mẫu quán**, thêm mẫu "Quán cà phê": dán bảng món từ Excel, khai khu và số bàn, chọn nhịp làm việc.
2. Mở cửa hàng, chọn mẫu. Chủ quán nhận lời mời là thấy sẵn thực đơn và bàn, sửa giá rồi bán.
3. Bấm một quán trong danh sách: thấy còn việc gì, gọi ai, đã hẹn gì. Ghi chú, đặt ngày hẹn; tới ngày thì quán nằm trong lọc **Tới hẹn**.

## Tiêu chí chấp nhận
- AC1. Mở quán với mẫu → quán có đủ nhóm, món đúng giá, bàn đúng số và khu, ngăn tiền, mức thiết lập; món có đơn vị thành hàng hóa và có trong kho.
- AC2. Gửi lại yêu cầu, hoặc sửa mẫu rồi gửi lại → quán không thêm gì.
- AC3. Một phần của mẫu ghi hỏng → không có quán nào được tạo.
- AC4. Mẫu của đại lý khác → 404 lúc đọc, sửa, dùng. Quán gọi API mẫu, ghi chú → 403.
- AC5. Mẫu vượt giới hạn, giá âm, mức thiết lập ngoài khoảng → 400 hoặc 409, không lưu.
- AC6. Hai người cùng sửa một mẫu → người sau nhận `EDIT_CONFLICT`. Mẫu đã ngừng dùng → không mở quán bằng nó được.
- AC7. Mốc bàn, mốc nhân viên ghi đúng lúc; chủ quán nhận lời không tính là nhân viên.
- AC8. Ghi chú: chỉ cho quán của mình (quán khác 404), gửi lại cùng mã không thêm dòng, ngày hẹn trong quá khứ bị từ chối; danh sách quán hiện ngày hẹn của ghi chú mới nhất.
- AC9. Ở tầng database: không sửa, xóa được ghi chú; ghi chú cho quán của đại lý khác bị khóa ngoại chặn; quán không đọc được mẫu hay ghi chú.
- AC10. Nhật ký không chứa nội dung ghi chú.
- AC11. Danh sách quán vẫn dùng số câu lệnh không đổi theo số quán.

## Ca lỗi
Mất mạng lúc mở quán: bấm lại cùng mã, AC2. Mẫu bị ngừng giữa lúc đang mở phiếu: 404, chọn mẫu khác.

## Lạm dụng
- **Đại lý chép thực đơn quán A cho quán B:** gõ tay hay dán Excel thì không chặn được; phần mềm không giúp việc đó.
- **Đại lý đặt giá sai cho quán:** chủ quán thấy ngay khi nhận quán; lịch sử giá ghi ai đặt. Sau khi có chủ, đại lý không sửa được gì.
- **Ghi chú bôi nhọ, ghi chuyện riêng của chủ quán:** không chặn được bằng máy; có tên người viết, không xóa được, có lời nhắc cạnh ô.
- **Dò quán của đại lý khác bằng mã quán:** trả 404 như không có.

## Dữ liệu và API
V74: `shop_template` (nội dung `jsonb`, có phiên bản), `partner_note` (chỉ thêm), cả hai RLS theo đại lý. `partner_note` có khóa ngoại ghép `(shop_id, tenant_id)` → `tenant (id, partner_id)`. `tenant_milestone.step` thêm `TABLES_ADDED`, `STAFF_JOINED`; quán đang có không được ghi bù, mốc tự có ở lần sửa bàn hay nhận nhân viên sau.

- `GET /partner/templates`, `PUT /partner/templates/{id}`
- `PUT /partner/shops/{id}?templateId=…`, trống là quán trắng
- `GET /partner/shops/{id}/notes`, `PUT /partner/shops/{id}/notes/{noteId}`
- `GET /partner/shops` thêm `trade`, `tablesAddedAt`, `staffJoinedAt`, `followUpOn`

Module `tenancy` phát sự kiện `ShopStarted` trong transaction; `catalog`, `dining`, `payment` tự ghi phần của mình.

## Dữ liệu cá nhân và pháp lý
Ghi chú có thể chứa thông tin về chủ quán. Mục đích: chăm sóc quán. Thời hạn giữ và quyền xem của người được nhắc tới **chưa xác minh**, hỏi luật sư cùng phụ lục dữ liệu trong hợp đồng đại lý.

## Phát hành
Chỉ thêm bảng, thêm giá trị mốc. Bản cũ vẫn chạy trên database mới.

## Câu hỏi còn mở
- Có cần Omnistock soạn mẫu sẵn cho mọi đại lý không? Tạm: không, giao diện có bảng món ví dụ để tải về.
- Sáu mốc hay bốn mốc nên hiện ở danh sách? Tạm: danh sách giữ bốn, chi tiết hiện sáu.

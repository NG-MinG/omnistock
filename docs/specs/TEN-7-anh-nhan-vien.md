# TEN-7: Ảnh nhân viên

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, chờ người trong đội review từng dòng · **Mức rủi ro:** Đỏ (migration, dữ liệu cá nhân) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Danh sách nhân viên chỉ có chữ. Quán đông người, tên hay trùng, quản lý phải đọc từng email mới biết đúng người trước khi đổi quyền.

## Phạm vi
**Làm:** một ảnh cho mỗi người ở mỗi quán, hiện ở danh sách nhân viên và phiếu sửa nhân viên.

**Không làm:** nhân viên tự đổi ảnh, chấm công hay nhận diện bằng khuôn mặt, ảnh khách hàng, ảnh ở đơn, bill, bếp, trang khách; xóa hẳn tệp trong kho tệp (xem "Câu hỏi còn mở").

## Quy tắc
1. Ai quản lý được một nhân viên (đổi vai trò, ngừng quyền) thì thêm, đổi, bỏ và xem được ảnh người đó. Người khác nhận 404, như thể không có nhân viên này.
2. Ảnh là **ảnh kín**: nằm ở thư mục riêng, không có đường công khai, không lưu ở bộ nhớ đệm trung gian.
3. Không bắt buộc. Chưa có ảnh thì hiện hai chữ cái đầu trên nền màu tính từ tên.
4. Ngừng quyền ai thì quán bỏ ảnh của người đó ngay trong cùng transaction. Không thêm ảnh cho người đã ngừng.
5. Nhật ký ghi ai đổi, của ai, là đổi hay bỏ. Gửi lại cùng một ảnh thì không thêm dòng.
6. Giới hạn cỡ tệp, vẽ lại từ điểm ảnh (mất vị trí chụp), 200 ảnh kín mỗi ngày: như [CAT-4](CAT-4-anh-mon-nguyen-lieu.md) và INV-1.

## Luồng chính
Vào **Nhân viên**, mở **Sửa tên, quyền** của một người, bấm **Thêm ảnh**, chọn hoặc chụp, bấm **Lưu**.

## Tiêu chí chấp nhận
- AC1. Quản lý thêm ảnh → chủ quán và quản lý cùng cửa hàng thấy ảnh ở danh sách.
- AC2. Thu ngân, phục vụ, bếp, kho, chính người đó, quản lý cửa hàng khác, quán khác → 404. Đường ảnh công khai → 404. Chưa đăng nhập → 401.
- AC3. Người không quản lý được thì không đổi, không bỏ được ảnh, và không ghi tệp nào.
- AC4. Gửi lại cùng ảnh, bỏ hai lần → kết quả như nhau, nhật ký không thêm dòng thừa.
- AC5. Ngừng quyền → ảnh mất khỏi danh sách; thêm ảnh cho người đã ngừng → 409 `MEMBER_DISABLED`.
- AC6. Gắn ảnh của quán khác → khóa ngoại ghép từ chối.
- AC7. Tệp không phải ảnh → 400, ảnh cũ còn nguyên.

## Ca lỗi
Kho tệp hỏng: báo lỗi, tên và quyền vẫn sửa được, danh sách hiện chữ cái đầu. Mất mạng giữa lúc lưu: bấm lại, cùng ảnh ra cùng mã.

## Lạm dụng
- **Nhân viên** gắn ảnh bậy cho người khác: chỉ người quản lý làm được, có nhật ký.
- **Khách, partner, người vận hành:** không có đường xem.
- **Tenant khác:** RLS, khóa ngoại ghép, mã quán nằm trong đường dẫn tệp.

## Dữ liệu và API
V34: `membership.photo_id`, khóa ngoại ghép `(tenant_id, photo_id)` tới `photo`. Chỉ thêm cột trống.

- `PUT /api/v1/members/{userId}/photo` (thân là JPEG), `DELETE` cùng đường.
- `GET /api/v1/members/{userId}/photo/{small|large}` trả tệp, `no-store`.
- `GET /api/v1/members` thêm `photoId`.

## Dữ liệu cá nhân và pháp lý
Ảnh khuôn mặt là dữ liệu cá nhân của người lao động. Phiếu nhập nhắc quán hỏi người đó trước. Không dùng để nhận diện tự động. Căn cứ xử lý và thời hạn giữ theo luật hiện hành: **chưa xác minh**, xem `docs/04-phap-ly-tuan-thu.md`.

## Phát hành
Lùi bản: cột thừa, không ảnh hưởng.

## Câu hỏi còn mở
Bỏ ảnh hay ngừng quyền chỉ gỡ liên kết: không ai xem được nữa, nhưng tệp vẫn nằm trong kho. Xóa hẳn tệp ảnh kín không còn ai dùng cần một việc dọn định kỳ, làm chung với ảnh hàng hỏng của INV-1.

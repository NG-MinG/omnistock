# TEN-5: Chế độ tập huấn

**Trạng thái:** Đã duyệt, đã làm · **Mức rủi ro:** Đỏ (tenant, quyền, migration) · **Người duyệt:** AI duyệt theo ủy quyền 24/12/2026, chờ người review

## Vấn đề
Nhân viên mới, hoặc quán mới lên Omnistock, phải tập gọi món, thu tiền, đóng ca. Tập trên quán thật thì doanh thu, tồn kho, ca và cảnh báo có số giả, mà giao dịch không xóa được. Quy trình mở quán (`docs/08`, mục mở quán, bước 3) đòi một chỗ tập không sinh doanh thu và bill in chữ "TẬP HUẤN".

## Phạm vi
Làm: chủ quán tạo một **quán tập huấn** chép thiết lập và nhân viên từ quán thật, dừng, làm mới; mọi màn, phiếu và trang khách ghi rõ đang tập huấn.

Không làm: cờ "tập huấn" trên từng đơn của quán thật; bài học dựng sẵn; chép số liệu bán hàng.

**Vì sao không gắn cờ lên đơn:** một đơn thật chuyển thành "đơn tập" là doanh thu biến mất (F-30, luật 6). Quán tập huấn là một tenant khác, nên không có đường nào đưa đơn từ bên này sang bên kia ([ADR-0012](../adr/0012-tap-huan-la-quan-rieng.md)).

## Luồng chính
1. Chủ quán mở Cửa hàng, bấm **Tạo quán tập huấn**.
2. Hệ thống chép cửa hàng, thực đơn, bàn, két, mức giảm giá, nguyên liệu và định lượng, nhân viên cùng vai trò.
3. Nhân viên thấy thêm "Tập huấn: …" trong danh sách quán, vào và tập như thật.
4. Hết 30 ngày thì tự đóng. Muốn làm lại từ đầu, hoặc thêm nhân viên mới vào thì bấm **Làm mới**; muốn xong sớm thì **Dừng**.

## Tiêu chí chấp nhận
- AC1. Chỉ chủ quán tạo, làm mới và dừng được; quản lý xem được tình trạng; vai trò khác bị từ chối.
- AC2. Quán tập huấn có đủ cửa hàng, thực đơn (cả giá riêng, tùy chọn, combo, ảnh), bàn, két, thiết lập, nguyên liệu, định lượng và nhân viên của quán thật tại lúc tạo.
- AC3. **Không** chép khách hàng, nhà cung cấp, đơn, tiền, ca, sổ kho, công nợ, voucher, nhật ký, trang đặt hàng, mã QR của bàn.
- AC4. Bán, thu tiền, đóng ca ở quán tập huấn không đổi bất cứ con số nào của quán thật.
- AC5. Mỗi quán thật chỉ có một quán tập huấn đang chạy. Gửi lại cùng mã không tạo quán thứ hai; hai người cùng tạo thì chỉ một bên được.
- AC6. Làm mới: quán tập cũ đóng ngay, quán mới trống số liệu. Tối đa 5 lần trong 24 giờ.
- AC7. Hết hạn hoặc bị dừng thì nhân viên không vào được, khách không gọi món được, và quán đó biến khỏi danh sách.
- AC8. Người bị ngừng ở quán thật mất ngay quyền vào quán tập huấn. Quán thật bị tạm khóa thì quán tập huấn cũng không vào được; quán thật hết gói (chỉ xem) thì quán tập huấn cũng chỉ xem.
- AC9. Quán tập huấn không tự tạo quán tập huấn, không mời thêm người, không có gói cước, không tính hoa hồng, không nằm trong danh sách của Omnistock hay của đại lý.
- AC10. Mọi màn quản trị có dải "Đang tập huấn"; phiếu tạm tính in "TẬP HUẤN, KHÔNG PHẢI HÓA ĐƠN"; trang khách báo đang tập huấn.
- AC11. Tạo và dừng nằm trong nhật ký của cả quán thật lẫn quán tập huấn.

## Ca lỗi
Gửi hai lần: cùng mã trả cùng kết quả. Đứt giữa chừng: chép trong một transaction của quán mới, hỏng là không có gì; quán tập cũ có thể đã đóng, gửi lại là xong. Người khác sửa thực đơn trong lúc chép: đọc trong một transaction `REPEATABLE READ`, nên bản chép luôn khớp nhau.

## Lạm dụng
- **Nhân viên** bán thật trên quán tập huấn rồi giữ tiền: phiếu và trang khách ghi "TẬP HUẤN"; món vẫn hụt kho ở quán thật nên INV-6 còn thấy. Không chặn được hẳn việc không ghi đơn, giống như bán ngoài sổ.
- **Chủ quán** dùng quán tập huấn để bán ngoài sổ: tự đóng sau 30 ngày, phiếu ghi rõ, không có tên trên trang đặt hàng thật. Omnistock không hỗ trợ xóa hay chuyển đơn.
- **Hết gói** mà bán trên quán tập huấn: AC8.
- **Đại lý, tenant khác:** không thấy và không vào được (RLS, không có `partner_id`).

## Dữ liệu và API
- `V46`: `tenant.training_of`, `training_ends_at`; chỉ mục duy nhất trên `training_of` khi đang chạy; mã số thuế chỉ duy nhất giữa các quán thật. Quán thật đọc được dòng tenant của quán tập mình tạo (chỉ `SELECT`).
- Hai hàm `setup_rows`, `add_setup_rows` chạy bằng quyền của role ứng dụng, chịu RLS. Mỗi module tự khai báo bảng được chép (`TrainingSetup`).
- `GET /api/v1/training` · `PUT /api/v1/training/{id}` · `PUT /api/v1/training/{id}/stopped`. `me/tenants` thêm `trainingEndsAt`.
- Ảnh không chép tệp: quán tập huấn đọc nhờ ảnh công khai của quán thật.

## Dữ liệu cá nhân và pháp lý
Chép tên, email, vai trò của nhân viên, cùng mục đích quản lý ca làm; không chép ảnh nhân viên. Không chép khách. Khách nhập lúc tập là dữ liệu của quán tập, quán tự chịu; hướng dẫn nhắc đừng nhập số thật.

## Phát hành
Migration chỉ thêm. Lùi lại: ẩn nút; quán tập đang có tự hết hạn.

## Câu hỏi còn mở
- 30 ngày và 5 lần một ngày là giả định.
- Bao lâu thì xóa hẳn dữ liệu của quán tập đã đóng: chưa làm, vì chưa có quy trình xóa tenant nào.

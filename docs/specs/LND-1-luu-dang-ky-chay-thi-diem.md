# LND-1: Lưu đăng ký chạy thí điểm

**Trạng thái:** Đã duyệt 28/12/2026, đã làm, chờ người đọc từng dòng · **Mức rủi ro:** Đỏ (dữ liệu cá nhân, API công khai, migration) · **Người duyệt:** chủ dự án

## Vấn đề
Form ở trang giới thiệu chỉ soạn sẵn tin để người xem tự gửi qua Zalo, email. Ai soạn xong mà không gửi thì Omnistock không biết, và không có chỗ xem ai đã được gọi lại.

## Phạm vi
Làm: nút **Gửi đăng ký** lưu thẳng vào hệ thống; người vận hành xem danh sách, đánh dấu đã gọi, xóa.
Không làm: tự nhắn lại, chấm điểm khách, chia cho đại lý, công cụ theo dõi, xuất tệp.

## Luồng chính
1. Người xem điền form, tích ô đồng ý (không tích sẵn), bấm **Gửi đăng ký**.
2. API lưu một dòng, trả lời xong thì trang mới báo đã nhận.
3. Người vận hành mở **Đăng ký mới**, gọi lại, ghi kết quả.

## Tiêu chí chấp nhận
- AC1. Đủ tên, số điện thoại, ngành và đồng ý → một dòng, kèm phiên bản văn bản đồng ý và thời điểm.
- AC2. Gửi lại cùng mã → vẫn một dòng.
- AC3. Thiếu đồng ý hoặc số sai → 400, không lưu.
- AC4. Chỉ người vận hành đã qua hai lớp đọc, xóa được. Quán, đại lý → 403.
- AC5. Quá số lần gửi cho phép từ một địa chỉ → 429, câu trả lời không cho biết số đó đã đăng ký hay chưa.
- AC6. Dòng quá hạn giữ → tự xóa.
- AC7. API không trả lời → trang giữ nguyên thứ đã gõ và cho dùng cách tự gửi như hiện nay.

## Ca lỗi
Gửi hai lần: AC2. Mất mạng: AC7. Hai người vận hành cùng ghi kết quả: người sau nhận `EDIT_CONFLICT`.

## Lạm dụng
Gửi rác hàng loạt, điền số của người khác, chèn mã vào ô ghi chú. Chặn bằng giới hạn số lần, giới hạn độ dài, luôn hiện ghi chú như chữ thường.

## Dữ liệu và API
Bảng `pilot_request` thuộc nền tảng, không thuộc quán nào nên không có `tenant_id`: ngoại lệ và cách chặn quyền đọc ở [ADR-0014](../adr/0014-dang-ky-thi-diem-ngoai-tenant.md). `PUT /api/v1/public/pilot-requests/{id}`. CSP của trang giới thiệu đã cho `connect-src 'self'`, nên API phải cùng tên miền.

## Dữ liệu cá nhân và pháp lý
Thu tên, số điện thoại, ngành, ghi chú; chỉ để gọi lại về việc chạy thí điểm. Omnistock là bên kiểm soát. Lưu trong nước. Sửa trang `/privacy/` trong cùng PR, vì trang đó đang nói không lưu gì. Văn bản đồng ý và hồ sơ đánh giá tác động: **chưa xác minh**, cần luật sư.

## Phát hành
Cờ `PILOT_FORM=true` lúc đóng gói trang; tắt thì trở về cách tự gửi.

## Câu hỏi còn mở
1. ~~Giữ bao lâu?~~ Chốt 12 tháng.
2. Ai gọi lại, trong bao lâu? Chưa chốt thì không hứa trên trang.

# ADR-0010: Không dùng Event Publication Registry của Modulith làm outbox

**Trạng thái:** Đã chốt 24/12/2026, theo ủy quyền của chủ dự án. Là kết luận của lần thử P0-10.

**Bối cảnh.** Việc gọi ra ngoài (hóa đơn điện tử, sàn, email) phải chạy sau khi commit và không được mất. Dự định ban đầu là dùng Event Publication Registry của Spring Modulith, với điều kiện chạy đúng với RLS.

**Đã thử** bản 2.2.0 trên PostgreSQL 18 bằng role ứng dụng, một sự kiện nghe thành công và một sự kiện nghe hỏng:

| | Bảng sự kiện không có RLS | Bảng sự kiện có RLS |
|---|---|---|
| Bên nghe biết đang ở quán nào | Không | Không |
| Đánh dấu đã xong | Được | **Không**, kể cả khi nghe thành công |
| Gửi lại sự kiện hỏng | Được, nhưng không biết quán nào | **Không thấy gì để gửi lại** |
| Đọc sự kiện của quán khác | **Đọc được** | Không |

Lý do: bên nghe chạy ở luồng khác, sau commit, khi không còn phạm vi quán. RLS vì thế trả về không dòng nào, và thư viện không báo lỗi.

**Quyết định**
- Không dùng registry. Bỏ RLS cho bảng chứa dữ liệu nhiều quán là phá luật cách ly.
- Tự viết một bảng việc chờ có `tenant_id` và RLS như mọi bảng khác. Một hàm `SECURITY DEFINER` chỉ trả mã những quán đang có việc tới hạn (cùng cách với `audit_heads()`); máy xử lý mở phạm vi từng quán rồi nhận việc bằng `FOR UPDATE SKIP LOCKED`.
- **Viết cùng việc đầu tiên cần gọi ra ngoài**, nhiều khả năng là hóa đơn điện tử. Hiện chưa có việc nào như vậy; viết trước thì phải đoán cách thử lại và thứ tự xử lý.
- Sự kiện trong cùng transaction (`@EventListener`) giữ nguyên.
- Việc định kỳ đơn giản dùng `@Scheduled` như lúc neo nhật ký; việc đó phải chịu được chạy trùng trên hai máy.
- Chống trùng giữ cách đang dùng: `PUT` theo UUID do client sinh, ràng buộc duy nhất ở database. Không cần thêm lớp chung.

**Không chọn.** JobRunr: chưa thử; bảng của nó cũng không có `tenant_id` là điều cần kiểm trước nếu xét lại.

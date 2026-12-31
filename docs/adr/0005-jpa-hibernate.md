# ADR-0005: Spring Data JPA/Hibernate là cách truy cập dữ liệu mặc định

**Trạng thái:** Đã chốt 22/12/2026 theo yêu cầu của chủ dự án. Thay lựa chọn `JdbcClient` trước đó.

**Bối cảnh.** Bản đầu viết SQL tay qua `JdbcClient`. Khi có thực đơn, code phải tự làm lại những việc Hibernate đã làm sẵn: so thay đổi, khóa lạc quan, ghi tập con, ghép kết quả. Đội mạnh Java và quen JPA.

**Quyết định.**
- Entity và repository Spring Data cho mọi dữ liệu nghiệp vụ. Schema vẫn do Flyway quản; Hibernate chỉ `validate`.
- `@TenantId` tự điền và tự lọc tenant, thêm một lớp trên RLS. RLS vẫn bắt buộc vì `@TenantId` không bảo vệ SQL viết tay.
- `@Version` cho mọi entity sửa được. Khóa bi quan chỉ dùng khi quy tắc nằm trên nhiều dòng, như "quán phải còn ít nhất một chủ".
- **Viết SQL hoặc HQL trực tiếp** trong bốn trường hợp: sổ có trigger băm (`audit_log`), trừ kho hoặc voucher bằng một câu `UPDATE ... WHERE còn đủ`, báo cáo tổng hợp, ghi hàng loạt.

**Quy tắc để không chậm khi lớn**
- `open-in-view: false`; entity không ra khỏi service, API trả record riêng.
- Quan hệ luôn LAZY; tải theo lô 100. Giữa hai aggregate chỉ giữ ID, không `@ManyToOne`.
- Danh sách lớn phải phân trang hoặc dùng projection. API đọc danh sách có test đếm số câu lệnh (mẫu: `MenuIT.queriesDoNotGrowWithTheMenu`).
- Điền đủ dữ liệu cho entity rồi mới `save`.
- Chưa bật cache cấp hai; khi cần thì cache kết quả ở Valkey, khóa có tiền tố tenant.

**Đã loại.** jOOQ: mạnh với SQL phức tạp nhưng thêm bước sinh code và đội ít quen; xem lại nếu phần báo cáo phình to. Giữ `JdbcClient` cho tất cả: nhiều code lặp.

**Hệ quả.** Phải hiểu persistence context và thời điểm flush. Hibernate không ghi `tenant_id` vào bảng tập con, nên các bảng đó đặt `DEFAULT current_tenant_id()`.

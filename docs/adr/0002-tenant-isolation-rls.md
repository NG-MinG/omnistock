# ADR-0002: Chung schema, cách ly tenant bằng RLS

**Trạng thái:** Đề xuất, chờ duyệt · 22/12/2026

**Bối cảnh.** Hàng nghìn tenant nhỏ, chi phí mỗi tenant phải thấp. Lộ dữ liệu giữa tenant là rủi ro lớn nhất.

**Quyết định.** Mọi bảng nghiệp vụ có `tenant_id`, khóa chính và khóa ngoại ghép, `FORCE ROW LEVEL SECURITY`. Ngữ cảnh đặt bằng `set_config(..., true)` trong transaction. Role ứng dụng không sở hữu bảng, không `BYPASSRLS`.

**Phương án đã loại.**
- Mỗi tenant một database: cách ly tốt nhất nhưng migration và kết nối quá nặng với tenant nhỏ. Để dành cho khách lớn.
- Mỗi tenant một schema: danh mục hệ thống phình, migration chậm.
- Chỉ lọc trong code: một lần quên là lộ dữ liệu.

**Hệ quả.** Mọi truy vấn phải nằm trong transaction có ngữ cảnh. Chỉ mục bắt đầu bằng `tenant_id`. Test phải chạy bằng role ứng dụng; chạy bằng superuser sẽ đạt giả vì superuser bỏ qua RLS. Một tenant lớn có thể ảnh hưởng tenant khác, nên cần giới hạn tần suất và thời gian truy vấn.

Tham khảo: [AWS về RLS đa tenant](https://aws.amazon.com/blogs/database/multi-tenant-data-isolation-with-postgresql-row-level-security), [các lỗi RLS thường gặp, Bytebase](https://www.bytebase.com/blog/postgres-row-level-security-footguns/).

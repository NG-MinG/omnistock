---
name: tenant-isolation
description: Quy tắc cách ly dữ liệu giữa các tenant của Omnistock. Dùng khi thêm hoặc sửa bảng, migration Flyway, repository, truy vấn SQL/JPA, endpoint, job nền, webhook, cache, đường dẫn file, báo cáo, hoặc quyền truy cập của partner và nhân viên hỗ trợ.
---

# Cách ly tenant

Mẫu: `apps/api/src/main/resources/db/migration/V1__tenancy_and_audit.sql`; test: `TenantIsolationIT`. Lý do: `docs/adr/0002-tenant-isolation-rls.md`.

## Bảng mới
- `tenant_id uuid NOT NULL`; khóa chính `(tenant_id, id)`; mọi ràng buộc duy nhất và chỉ mục bắt đầu bằng `tenant_id`.
- Khóa ngoại **ghép** `(tenant_id, x_id)`. Khóa ngoại đơn cột cho phép trỏ sang tenant khác vì kiểm tra khóa ngoại không qua RLS.
- `ENABLE` **và** `FORCE ROW LEVEL SECURITY`; policy có cả `USING` và `WITH CHECK`.
- Chỉ cấp quyền cần thiết. Bảng tiền, kho, nhật ký: không `DELETE`; nhật ký và sổ: không `UPDATE`.
- Role sở hữu schema cũng chịu `FORCE` RLS: migration sửa hay đọc dữ liệu cũ sẽ âm thầm trúng 0 dòng. Bọc câu đó giữa `ALTER TABLE … NO FORCE ROW LEVEL SECURITY` và `… FORCE ROW LEVEL SECURITY` (mẫu V28). `MigrationRulesTest` chặn khi quên; `UpgradeIT` nâng cấp thử database đã có quán đang bán.
- Đọc xuyên quán chỉ có các ngoại lệ sau, đều chỉ `SELECT`: danh sách quán của tôi (V2) và của người vận hành (V13, chỉ bảng `tenant`), chỉ khi chưa chọn quán; quán do đại lý mở (V24, chỉ `tenant` và `tenant_milestone`, ADR-0011); role sở hữu đọc để neo nhật ký (V22, ADR-0009), role ứng dụng không dùng được; quán tập huấn do quán thật tạo (V46, chỉ `tenant`, ADR-0012). Ngoài ra bảng `pilot_request` (V84, ADR-0014) không thuộc quán nào: ai cũng ghi thêm được, chỉ người vận hành đọc, sửa, xóa. Thêm ngoại lệ thì viết ADR.
- Bảng toàn cục không có `tenant_id` phải ghi lý do trong migration và không chứa dữ liệu khách.

## Code
- `TenantAccessFilter` đối chiếu `X-Tenant-ID` với `membership` rồi mới mở ngữ cảnh. Controller nhận `CurrentUser`; không tự đọc header, không dùng role trong token.
- Đường dẫn mới mặc định cần quán. Thêm vào danh sách bỏ qua của filter là thay đổi mức Đỏ.
- Entity kế thừa `TenantEntity` (hoặc `VersionedEntity` nếu sửa được) để Hibernate tự điền, tự lọc tenant. `@TenantId` không bảo vệ SQL viết tay; RLS mới là lớp chặn cuối.
- Bảng `@ElementCollection` cần `tenant_id ... DEFAULT current_tenant_id()` vì Hibernate không ghi cột này.
- `TenancyConfig` tự đặt ngữ cảnh ở đầu transaction; chỉ cần `@Transactional`. Ngoài request thì dùng `TenantContext.callAs`. Không dùng `SET` thường: nó rò qua connection pool.
- Có tenant chưa đủ: kiểm tra thêm quyền trên `store_id`.
- Job: hàng đợi chỉ mang ID; mỗi tác vụ mở transaction riêng với đúng một tenant.
- Khóa cache, đường dẫn S3, khóa giới hạn tần suất có tiền tố tenant.
- Không dùng superuser hay role `BYPASSRLS` để "sửa" lỗi thiếu dữ liệu. Không thấy dòng nào thường nghĩa là thiếu ngữ cảnh.
- Partner và hỗ trợ: chỉ vào qua quyền do tenant cấp, còn hạn, chỉ xem, có nhật ký.

## Test bắt buộc
Chạy bằng role ứng dụng trên PostgreSQL thật:
1. Không ngữ cảnh → 0 dòng.
2. Tenant B đọc/sửa ID của A → 404 (không phải 403, để không lộ ID có tồn tại).
3. B tạo bản ghi trỏ tới cửa hàng, sản phẩm của A → bị từ chối.
4. Nhân viên cửa hàng 1 truy cập cửa hàng 2 cùng tenant → bị từ chối.

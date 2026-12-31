# TEN-2: Lõi tenant, quyền theo cửa hàng, nhật ký

**Trạng thái:** Đã code theo yêu cầu xây dựng ngày 22/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ

## Phạm vi
Làm: ngữ cảnh tenant, RLS, nhật ký chuỗi băm, API cửa hàng.
Không làm: đăng ký tenant, logo và địa chỉ (xem [TEN-6](TEN-6-logo-thong-tin-quan.md)), cấu hình Keycloak, hạn mức tiền, neo băm ra ngoài.

## Token cần có
`sub` (UUID), `email`, `email_verified`, `aud` = `omnistock-api`; riêng người vận hành có `roles` chứa `PLATFORM_OPERATOR`. Quyền trong quán đọc từ database theo [TEN-1](TEN-1-dang-ky-va-dang-nhap.md). Keycloak mặc định không phát `roles` ở gốc token: P0-08 phải thêm mapper.

## Tiêu chí chấp nhận

| | Tiêu chí | Test |
|---|---|---|
| AC1 | Không token → 401; không chọn quán, chọn sai, hoặc không thuộc quán → 403 | `StoreApiTest` |
| AC2 | Vai trò ghi trong token không cho quyền gì trong quán | `StoreApiTest` |
| AC3 | Nhân viên chỉ thấy cửa hàng được giao; ngoài phạm vi → 404 | `StoreApiTest` |
| AC4 | Chỉ chủ quán tạo, đổi tên; gửi lại không tạo trùng, không ghi nhật ký thừa | `StoreApiTest` |
| AC5 | Không ngữ cảnh → 0 dòng; ngữ cảnh không rò qua pool | `TenantIsolationIT` |
| AC6 | Tenant khác không đọc, sửa, ghi chéo được | `TenantIsolationIT` |
| AC7 | Role ứng dụng không xóa, không sửa nhật ký | `TenantIsolationIT` |
| AC8 | 40 lần ghi song song vẫn một chuỗi; sửa hoặc xóa giữa bị phát hiện | `TenantIsolationIT` |

## API
- `GET /api/v1/stores`, `GET /api/v1/stores/{id}`
- `PUT /api/v1/stores/{id}` với `{"name": "..."}`: client tự sinh UUID; 201 khi tạo, 200 khi đã có.

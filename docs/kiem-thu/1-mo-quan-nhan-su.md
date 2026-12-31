# Phần 1: Mở quán, nhân sự, đăng nhập

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [TEN-1](../specs/TEN-1-dang-ky-va-dang-nhap.md), [TEN-2](../specs/TEN-2-loi-tenant-va-cua-hang.md) · **Kết luận: ĐẠT, có 2 điểm cần xử lý**

## Quy trình đã thử
Người vận hành mở quán → chủ quán nhận lời mời bằng hai lớp → thêm cửa hàng → mời quản lý, thu ngân, phục vụ, bếp → đổi quyền → ngừng nhân viên.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/1-mo-quan.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Chủ quán tự mở quán | 403 | 403 | Đạt |
| 2 | Người vận hành mở quán | 201 | 201 | Đạt |
| 3 | Gửi lại lần nữa: không tạo quán thứ hai | 200 | 200 | Đạt |
| 4 | Số quán mang mã số thuế này | 1 | 1 | Đạt |
| 5 | Quán khác trùng mã số thuế | 409 DATA_CONFLICT | 409 DATA_CONFLICT | Đạt |
| 6 | Mã số thuế 9 số | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 7 | Mã mời cũ, đã bị mã mới thay | 404 INVITATION_INVALID | 404 INVITATION_INVALID | Đạt |
| 8 | Người khác nhặt được mã mời | 404 INVITATION_INVALID | 404 INVITATION_INVALID | Đạt |
| 9 | Chủ quán nhận lời mời | 200 | 200 | Đạt |
| 10 | Dùng lại mã mời lần hai | 404 INVITATION_INVALID | 404 INVITATION_INVALID | Đạt |
| 11 | Quán đã có chủ, vận hành mời thêm chủ | 409 TENANT_HAS_OWNER | 409 TENANT_HAS_OWNER | Đạt |
| 12 | Chủ quán chỉ có mật khẩu nhận lời mời | 403 SECOND_FACTOR_REQUIRED | 403 SECOND_FACTOR_REQUIRED | Đạt |
| 13 | Chủ quán thêm cửa hàng thứ hai | 201 | 201 | Đạt |
| 14 | Mời quan-ly và nhận lời bằng mật khẩu | 200 | 200 | Đạt |
| 15 | Mời thu-ngan và nhận lời bằng mật khẩu | 200 | 200 | Đạt |
| 16 | Mời phuc-vu và nhận lời bằng mật khẩu | 200 | 200 | Đạt |
| 17 | Mời bep và nhận lời bằng mật khẩu | 200 | 200 | Đạt |
| 18 | Chủ quán thấy cửa hàng | ["Chi nhánh 1","Chi nhánh 2"] | ["Chi nhánh 1","Chi nhánh 2"] | Đạt |
| 19 | Thu ngân chỉ thấy cửa hàng được giao | ["Chi nhánh 1"] | ["Chi nhánh 1"] | Đạt |
| 20 | Thu ngân mở cửa hàng không được giao | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 21 | Thu ngân mời người | 403 | 403 | Đạt |
| 22 | Quản lý mời chủ quán | 403 | 403 | Đạt |
| 23 | Quản lý mời quản lý khác | 403 | 403 | Đạt |
| 24 | Quản lý mời người vào cửa hàng mình không phụ trách | 403 | 403 | Đạt |
| 25 | Quản lý mời phục vụ vào cửa hàng mình | 201 | 201 | Đạt |
| 26 | Quản lý tự nâng mình thành chủ quán | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 27 | Quản lý nâng phục vụ thành quản lý | 403 | 403 | Đạt |
| 28 | Chủ quán đổi phục vụ thành thu ngân | 204 | 204 | Đạt |
| 29 | Chủ quán cuối cùng tự hạ quyền | 409 LAST_OWNER | 409 LAST_OWNER | Đạt |
| 30 | Ngừng chủ quán cuối cùng | 409 LAST_OWNER | 409 LAST_OWNER | Đạt |
| 31 | Trước khi ngừng: thu ngân vào được | 200 | 200 | Đạt |
| 32 | Quản lý ngừng thu ngân | 204 | 204 | Đạt |
| 33 | Ngay sau đó, token cũ còn hạn | 403 | 403 | Đạt |
| 34 | Không đăng nhập | 401 | 401 | Đạt |
| 35 | Người ngoài chọn quán này | 403 | 403 | Đạt |
| 36 | Người ngoài chọn quán không có thật | 403 | 403 | Đạt |
| 37 | Nhật ký của quán | INVITATION_ACCEPTED 5, MEMBER_ACCESS_CHANGED 1, MEMBER_DISABLED 1, MEMBER_INVITED 7, STORE_CREATED 1, TENANT_REGISTERED 1 | INVITATION_ACCEPTED 5, MEMBER_ACCESS_CHANGED 1, MEMBER_DISABLED 1, MEMBER_INVITED 7, STORE_CREATED 1, TENANT_REGISTERED 1 | Đạt |
| 38 | Mã mời xuất hiện trong nhật ký | 0 | 0 | Đạt |
| 39 | Dòng nhật ký sai chuỗi băm (toàn database) | 0 | 0 | Đạt |

39/39 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Bước ở trên | Test tự động | Kết quả |
|---|---|---|---|
| TEN-1 AC1 Quán không thuộc về | 35, 36 | `StoreApiTest`, `TenantIsolationIT` | Đạt |
| AC2 Ngừng là mất quyền ngay | 31–33 | `PeopleIT` | Đạt |
| AC3 Mỗi quán một vai trò | | `PeopleIT.sameUserHasSeparateRolesInTwoShops` | Đạt |
| AC4 Lời mời dùng lại, sai người, hết hạn | 7, 8, 10 | `PeopleIT` (gồm hết hạn) | Đạt |
| AC5 Mở quán không trùng | 3–5 | `PeopleIT` | Đạt, xem điểm 1 |
| AC6 Còn ít nhất một chủ | 29, 30 | `PeopleIT` (gồm hai chủ ngừng nhau cùng lúc) | Đạt |
| AC7 Quản lý không leo quyền | 22–24, 26, 27 | `PeopleIT.managerCannotEscalate` | Đạt |
| AC8 Hai lớp | 12, 14–17 | `SecondFactorIT`, `e2e/second-factor.spec.ts` | Đạt |
| AC9 Nhật ký | 37–39 | `PeopleIT`, `TenantIsolationIT` | Đạt |
| TEN-2 AC1–AC8 | 13, 18–20, 34–36 | `StoreApiTest`, `TenantIsolationIT` | Đạt |

Bộ test liên quan, chạy cùng ngày: `PeopleIT` 12, `SecondFactorIT` 4, `TenantIsolationIT` 9, `StoreApiTest` 9, `RequestLimitIT` 5; không test nào hỏng.

## Điểm cần xử lý
1. **Trùng mã số thuế báo chưa rõ.** Hệ thống chặn đúng, nhưng câu trả lời là "Dữ liệu không hợp lệ hoặc vừa được người khác thay đổi". Người vận hành không biết là do trùng mã số thuế, trong khi AC5 đòi phải báo. *Mức: nhẹ.*
2. **Chưa có chức năng tạm khóa quán.** API từ chối quán bị khóa (`PeopleIT.suspendedShopIsClosedToEveryone`), nhưng muốn khóa thì phải sửa thẳng database. *Mức: vừa, cần trước khi có khách thật.*

## Chưa thử
- Máy chủ thật và email thật; lời mời hiện do người mời tự sao chép liên kết.
- Gắn quán với đại lý (PAR-1): chưa làm.

## Bổ sung: danh sách quán, tạm khóa (23/12/2026)

Đặc tả [TEN-5](../specs/TEN-5-tam-khoa-quan.md). Thêm 14 bước, tổng 53/53 đạt.

| Kiểm | Kết quả |
|---|---|
| Khóa quán | Chủ quán, nhân viên bị chặn ở yêu cầu kế tiếp; khách quét QR thấy mã không dùng được |
| Người ngoài hỏi quán đang khóa | 403 như thường, không biết quán có bị khóa |
| Lý do khóa | Vận hành xem lại được; người của quán không thấy |
| Mở lại | Làm việc tiếp ngay |
| Bấm lại | Không ghi thêm nhật ký |
| Chủ quán tự khóa, tự mở, xem danh sách quán | 403 |
| Trùng mã số thuế | `409 TAX_CODE_TAKEN`, báo ngay ở ô mã số thuế. Hết lỗi báo chung chung trước đây |

## Bổ sung: tên nhân viên (23/12/2026)

Đặc tả TEN-1, quyết định D5, AC10–AC12. Thêm 3 bước, tổng 56/56 đạt.

| Kiểm | Kết quả |
|---|---|
| Thu ngân tự đặt tên mình | 404 |
| Quản lý đặt tên cho thu ngân mình phụ trách | Chủ quán thấy ngay, khoảng trắng thừa đã gọn |
| Nhật ký | Có tên cũ, tên mới, người đổi |
| Mời lại không ghi tên | Giữ tên cũ |
| Hai người cùng tên "Lan", "lan" | Hiện kèm email |

Bốn dòng cuối có test trong `PeopleIT` (nay 16 test). Chủ quán được mời lúc mở quán chưa có tên; tự đặt ở mục Nhân viên.

## Bổ sung: ảnh nhân viên (24/12/2026)

Đặc tả TEN-7 (mức Đỏ, chờ người review). Không cộng vào 56 bước ở trên.

| Kiểm | Kết quả |
|---|---|
| `StaffPhotoIT` trên PostgreSQL thật | 6/6 đạt |
| Chủ quán đặt rồi bỏ ảnh trên trình duyệt | Đạt ở máy tính và điện thoại |

Bỏ ảnh chỉ gỡ liên kết, tệp còn trong kho ảnh.

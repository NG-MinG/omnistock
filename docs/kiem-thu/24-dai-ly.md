# Phần 24: Cổng đại lý

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAR-1](../specs/PAR-1-cong-dai-ly.md) · **Cách dùng:** [hướng dẫn 14](../huong-dan/14-dai-ly.md) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Vận hành mở đại lý → người phụ trách nhận lời qua hai lớp → đại lý mở quán, nhập nhầm email → tạo lại lời mời → chủ quán nhận → thêm món, mở ca, bán đơn đầu → đại lý thấy từng bước → khóa rồi mở lại đại lý.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/22-dai-ly.ts`. Bốn giá trị đúng/sai là bốn bước: có chủ, có món, mở ca, bán đơn đầu.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Người thường tự mở đại lý | 403 | 403 | Đạt |
| 2 | An nhận lời, thấy mình ở đại lý | PARTNER | PARTNER | Đạt |
| 3 | Bình nhận lời khi mới qua mật khẩu | 403 SECOND_FACTOR_REQUIRED | 403 SECOND_FACTOR_REQUIRED | Đạt |
| 4 | An mở quán, gửi lại lần nữa: một quán | 1 | 1 | Đạt |
| 5 | Mở quán khác cùng mã số thuế | 409 TAX_CODE_TAKEN | 409 TAX_CODE_TAKEN | Đạt |
| 6 | Lời mời gửi nhầm email đã chết | 404 INVITATION_INVALID | 404 INVITATION_INVALID | Đạt |
| 7 | Người khác cầm đúng mã | 404 INVITATION_INVALID | 404 INVITATION_INVALID | Đạt |
| 8 | Quán có chủ rồi, đại lý mời thêm chủ | 409 TENANT_HAS_OWNER | 409 TENANT_HAS_OWNER | Đạt |
| 9 | Người vận hành mời thêm chủ | 409 TENANT_HAS_OWNER | 409 TENANT_HAS_OWNER | Đạt |
| 10 | Dùng mã đại lý gọi API của quán: cửa hàng, thực đơn, kho | ["403","403","403"] | ["403","403","403"] | Đạt |
| 11 | Dùng mã quán gọi API của đại lý | 403 | 403 | Đạt |
| 12 | Mới có chủ | [true,false,false,false] | [true,false,false,false] | Đạt |
| 13 | Có món đầu tiên | [true,true,false,false] | [true,true,false,false] | Đạt |
| 14 | Mở ca đầu tiên | [true,true,true,false] | [true,true,true,false] | Đạt |
| 15 | Bán đơn đầu tiên | [true,true,true,true] | [true,true,true,true] | Đạt |
| 16 | Đại lý không thấy số tiền 120.000 ở đâu cả | false | false | Đạt |
| 17 | Khóa đại lý: cổng đại lý đóng, quán vẫn làm việc | ["403 TENANT_SUSPENDED","200"] | ["403 TENANT_SUSPENDED","200"] | Đạt |
| 18 | Mở lại | 200 | 200 | Đạt |

18/18 đạt.

## Đối chiếu tiêu chí
Test API ở `PartnerIT` (13 test).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Mở đại lý, bắt buộc hai lớp | `theOperatorOpensAPartner…`, bước 1–3 | Đạt |
| AC2 Đại lý mở quán, gửi lại không trùng | `aShopOpenedByAPartner…`, bước 4, test trình duyệt | Đạt |
| AC3 Đại lý không chạm quán của nhau | `partnersCannotTouchEachOthersShops` | Đạt |
| AC4, AC5 Đại lý và quán không gọi được API của nhau | `partnersAndShopsNeverReach…`, bước 10, 11 | Đạt |
| AC6 Mốc ghi một lần, giữ ngày đầu | `milestonesFollowTheShop…`, `twoFirstOrdersAtOnce…`, bước 12–15 | Đạt |
| AC7 Database chỉ cho đại lý đọc danh sách quán | `theDatabaseLetsAPartner…` | Đạt |
| AC8 Quán có chủ thì không mời thêm chủ | `aShopOpenedByAPartner…`, bước 8, 9 | Đạt |
| AC9 Trần 20 quán chờ chủ | `tooManyShopsWithoutAnOwner…` | Đạt |
| AC10 Khóa đại lý, ngừng một người | `aSuspendedPartner…`, `someoneWhoLeaves…`, bước 17, 18 | Đạt |
| AC11 Nhật ký ở quán ghi rõ đại lý | `aShopOpenedByAPartner…` | Đạt |
| AC12 Số câu lệnh không tăng theo số quán | `theListCostsTheSame…` | Đạt |

## Phát hiện khi thử
- **Lỗ hổng có từ trước, đã sửa:** mời lại chủ quán bằng email khác thì lời mời cũ vẫn dùng được. Người giữ email gõ nhầm có thể vào làm chủ quán trong 72 giờ. Nay tạo lời mời mới là mọi lời mời làm chủ trước đó hết hiệu lực (bước 6).
- Tạo lại lời mời xong, hộp tự đóng trước khi kịp chép liên kết. Đã sửa, có test trình duyệt.

## Chưa kiểm
- Đại lý thật dùng thử: bốn bước này có đủ để biết quán đang kẹt ở đâu không.
- Hợp đồng đại lý và căn cứ pháp lý để đại lý thấy tiến độ của quán: **chưa xác minh**.
- Đổi đại lý: chưa làm. Vào xem để hỗ trợ: [phần 42](42-dai-ly-ho-tro.md). Hoa hồng: [phần 44](44-hoa-hong.md).

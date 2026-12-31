# 67. Vai trò riêng của quán

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-11](../specs/TEN-11-vai-tro-rieng.md) · **Cách dùng:** [hướng dẫn 1, phần 2](../huong-dan/1-mo-cua-hang-nhan-vien.md#vai-trò-riêng-của-quán) · **Kết luận: đạt 13 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ quán đặt vai trò, gộp việc và bớt quyền → chủ hoặc quản lý giao khi mời, khi sửa → người đó thấy đúng các mục của mình → chủ sửa vai trò thì mọi người đang giữ đổi theo ngay.

## Đã thử

| Việc | Kết quả |
|---|---|
| Thu ngân kiêm kho: mở ca, lập phiếu nhập; xem báo cáo, nhân viên | Được; từ chối |
| Thu ngân kiêm bếp tự duyệt yêu cầu hủy của mình | Từ chối |
| Bớt lần lượt bảy quyền | Đúng API đó từ chối, việc khác vẫn chạy |
| Sửa vai trò khi có người đang giữ | Đổi ngay ở lệnh kế tiếp, một dòng nhật ký |
| Quản lý tạo vai trò, giao vai trò có việc quản lý | Từ chối |
| Vai trò của quán khác; gộp quản lý với việc khác; trùng tên | Không tìm thấy; từ chối; từ chối |
| Ngừng vai trò còn người giữ, còn lời mời | Từ chối |
| Sửa vai trò giữa lúc mời và lúc nhận | Nhận bản mới |
| Hai chủ quán sửa cùng lúc | Người sau phải tải lại |

Kết quả: 20 ca ở `ShopRoleIT`, 2 ca ở `e2e/staff.spec.ts` ở hai cỡ màn.

## Chưa thử, chưa làm
- Một người giữ vai trò khác nhau ở từng cửa hàng.
- Giới hạn theo giờ làm.

# Đợt 2: bật tắt từng việc

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-11, đợt 2](../specs/TEN-11-vai-tro-rieng.md#đợt-2-bật-tắt-từng-việc) · **Chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ quán chọn việc gốc → mở từng nhóm, tắt việc không muốn giao → lưu → người đang giữ vai trò mất nút, mất mục ngay → máy chủ từ chối nếu gọi thẳng.

## Đã thử

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| Tắt lần lượt 47 quyền, gọi API của việc đó và của việc khác | AC14, AC15 | Việc bị tắt trả 403, việc khác như trước |
| Gửi thẳng API tắt "Thu tiền" | AC16 | Máy chủ tự tắt thêm sáu việc cần ca |
| Quản lý bị tắt duyệt hoàn tiền; chủ quán duyệt | AC17 | Từ chối; được |
| Nâng cấp database có vai trò cũ | AC18 | Giữ nguyên tác dụng; `MENU` cũ thành hai quyền |
| Tắt hết; tên quyền lạ | AC19 | 400 |
| Đang giữ ca thì bị tắt "Thu tiền" | AC20 | Đóng được ca, không mở được ca mới |
| Mỗi vai trò chỉ còn **một** việc, mở mọi mục và mọi phần trên menu | AC21 | Không gặp 403, kể cả lời gọi ngầm |

Test: `RightDoorsIT`, `ShopRoleIT`, `UpgradeIT` ở máy chủ; `e2e/role-pages.spec.ts`, `e2e/staff.spec.ts`, `e2e/rights.spec.ts` ở trình duyệt.

## Lỗi tìm được khi thử, đã sửa
- Người ghi giá nhập mà không xem số tồn thì không thấy phiếu nhập để ghi giá. Giá, số sổ và nút duyệt nay đi theo quyền của từng việc.
- Thiết lập hỏi mức giảm giá khi người xem đã bị tắt giảm giá.
- Ưu đãi báo không có quyền cả trang với quản lý không được sửa thực đơn.

## Chưa thử
- Tài xế chỉ có một việc nên vai trò riêng chỉ gồm Tài xế không tắt được gì.
- Điện thoại thật.

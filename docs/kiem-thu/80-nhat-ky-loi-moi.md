# 80. Nhật ký và lời mời đang chờ

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [RSK-4](../specs/RSK-4-xem-nhat-ky.md), [TEN-14](../specs/TEN-14-loi-moi-dang-cho.md) · **Cách dùng:** [hướng dẫn 6, phần 4](../huong-dan/6-canh-bao-bao-tin.md#4-xem-ai-đã-làm-gì), [hướng dẫn 1, phần 2](../huong-dan/1-mo-cua-hang-nhan-vien.md#2-mời-nhân-viên) · **Kết luận: đạt trên máy dev; chờ người review từng dòng (mức Đỏ)**

## Quy trình
- **Nhật ký:** chủ quán vào **Quản lý → Nhật ký** → lọc theo ngày, người, nhóm việc → bấm một dòng xem trước và sau → **Mở đơn** nếu việc gắn với đơn.
- **Lời mời:** mời người → tên nằm ở **Đang chờ nhận** → họ nhận thì chuyển xuống danh sách; làm mất liên kết thì **Tạo lại liên kết**; mời nhầm thì **Hủy lời mời**.

## Đã thử: nhật ký

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| Đổi giá món rồi mở nhật ký | AC1 | Đúng người, giờ, giá cũ và mới |
| Quản lý và các vai trò khác, vai trò riêng | AC2 | 403; menu không có mục Nhật ký |
| Mới qua mật khẩu, chưa qua hai lớp | AC3 | 403 `SECOND_FACTOR_REQUIRED` |
| Quán khác, đại lý đang được cho xem | AC4, AC5 | 403 |
| Xem thêm khi có dòng mới ghi xen giữa | AC6 | Đủ, không trùng |
| Lọc người và nhóm; 23:59 và 00:01 | AC7 | Đúng ngày theo giờ Việt Nam |
| Loại việc lạ, trường lạ | AC8, AC9 | Hiện "Việc khác", không trả nội dung |
| Tên khách mang đi | AC10 | Không hiện |
| Mọi loại việc code đang ghi đều có tên | AC11 | Test quét code máy chủ; web thiếu một câu thì không biên dịch được |
| Gửi POST, PUT, DELETE; role ứng dụng sửa, xóa bảng nhật ký | AC12 | 405; database từ chối |
| Khoảng ngày quá 93 ngày | AC13 | 400 |
| 500.000 dòng, từng kiểu lọc | AC14 | p95 từ 4 tới 10 ms; lọc nhóm Nhân viên 46 ms |

## Đã thử: lời mời

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| Mời, xem trong danh sách, nhận | AC1, AC2 | Đúng; API không trả mã |
| Hủy rồi dùng liên kết; tạo lại rồi dùng liên kết cũ | AC3, AC4 | 404 |
| Hết hạn; gói đầy; vai trò riêng đã ngừng | AC5–AC8 | Đúng như đặc tả |
| Quản lý với lời mời ngoài phần mình; vai trò khác; quán khác | AC9, AC10 | 404, 403, 404 |
| Hủy hai lần; hủy và nhận cùng lúc; hai người cùng tạo lại | AC11–AC13 | Đúng một việc thắng, không có hai liên kết cùng dùng được |
| Quán tập huấn | AC14 | 409 `TRAINING_SHOP` |

Test: `AuditReaderIT`, `AuditCatalogTest`, `PendingInvitationIT`, `RightDoorsIT`, `TrainingIT`, `SecondFactorIT`; `audit-text.test.ts`; `e2e/audit.spec.ts`, `e2e/staff.spec.ts` ở hai cỡ màn. Cả bộ máy chủ: 113 test nhanh, 986 test trên PostgreSQL. Cả bộ web: 291 test, 386 lượt test trình duyệt, 672 ảnh ba cỡ màn kèm kiểm axe và kéo ngang.

**Test cũ có sửa:** `rights.test.ts` đếm 7 việc chỉ chủ quán làm thay cho 6, vì có thêm **Xem nhật ký**; `RightDoorsIT` khai thêm hai đường ghi mới.

## Lỗi tìm được khi thử, đã sửa
- Kỳ hoa hồng hiện như thể ngày bị đổi từ đầu kỳ sang cuối kỳ.
- Việc gắn với đơn không có nút **Mở đơn**, vì nhật ký không ghi cửa hàng của đơn.
- Tiệm bán lẻ thấy chữ "Ngoài quán".
- Dòng "Đóng ca" không nêu số lệch, phải mở ra mới thấy.
- Số đếm cạnh mỗi ngày chỉ tính các dòng đã tải, đọc thành tổng của cả ngày. Đã bỏ.

## Chưa làm
- **Đăng nhập, đăng xuất chưa ghi vào nhật ký**, dù [03, mục 3](../03-chong-gian-lan-pha-hoai.md) yêu cầu.
- Chưa lọc theo cửa hàng, chưa tải ra file.
- Thời hạn giữ nhật ký và lời mời đã hủy: **chưa xác minh**.

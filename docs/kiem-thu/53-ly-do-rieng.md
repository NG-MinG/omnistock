# 53. Lý do riêng của quán

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-10](../specs/TEN-10-ly-do-rieng.md) · **Cách dùng:** [hướng dẫn 23, phần 10](../huong-dan/23-thiet-lap.md#10-thêm-lý-do-của-quán) · **Kết luận: đạt 5 tiêu chí, chờ người review**

## Quy trình
Chủ quán thêm lý do → nhân viên bấm chọn khi hủy, giảm giá, trả hàng, xuất kho, chi tiền → người duyệt đọc đúng chữ đó.

## Đã thử

| Việc | Kết quả |
|---|---|
| Lưu, lưu lại y hệt, bỏ hết | Đúng thứ tự; lưu lại không thêm nhật ký |
| Quản lý, thu ngân sửa · quán khác xem | Bị từ chối · không thấy |
| 7 lý do, lý do trống, quá dài, trùng nhau khác hoa thường | Từ chối cả danh sách |
| Thu ngân hủy món theo lý do của quán | Màn bán và Cần duyệt hiện đúng chữ, không hiện "Lý do khác" |
| Tập huấn | Chép cả danh sách |

Kết quả: `ShopReasonIT` 3/3, ca thêm ở `TrainingIT`, `lib/reasons.test.ts` 2/2, `e2e/reasons.spec.ts` ở hai cỡ màn. Giảm giá, trả hàng, xuất kho, chi tiền dùng chung đoạn mã với hủy món, chưa có ca trình duyệt riêng cho lý do của quán.

## Chưa làm
- Bỏ hay đổi tên lý do có sẵn; lý do riêng từng cửa hàng; báo cáo theo lý do của quán.

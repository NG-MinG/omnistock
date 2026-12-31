# Phần 47: Tập huấn

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [TEN-5](../specs/TEN-5-tap-huan.md) · **Cách dùng:** [hướng dẫn 22](../huong-dan/22-tap-huan.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
1. Chủ quán bấm **Tạo chỗ tập** hai lần liền → một chỗ tập, có thực đơn, bàn, két, nhân viên.
2. Thu ngân vào chỗ tập, mở bàn → bàn có khách ở chỗ tập; sơ đồ bàn của quán thật vẫn trống.
3. Chủ quán **Dừng** → thu ngân tải lại trang thì không vào được nữa.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC9, AC11 | `TrainingIT`, 16 ca, gồm hai lần tạo cùng lúc | Đạt, 16/16 |
| AC2, ảnh món | `PhotoIT`, 1 ca | Đạt |
| AC10, trang quản trị, phiếu, trang gọi món tại bàn | `preview/screens.spec.ts`, đã xem ảnh | Đạt |
| Luồng trên trình duyệt | `e2e/training.spec.ts`, máy tính và điện thoại | Đạt, 2/2 |

AC4 đã thử trọn vòng: bán, thu tiền, đóng ca ở chỗ tập, rồi đối chiếu báo cáo của quán thật không đổi. Cách ly dựa vào RLS, đã có bộ thử riêng. Dải báo ở trang đặt hàng qua web dùng chung thành phần với trang gọi món nhưng chưa có ảnh riêng.

## Lỗi tìm được khi thử, đã sửa
- Người làm ở hai cửa hàng trở lên gặp lỗi 500 ở mọi trang, do câu hỏi quyền mới trả mỗi cửa hàng một dòng. Bộ thử API bắt được trước khi chạy thật.

## Chưa có
- Bài tập dựng sẵn theo vai trò.
- Xóa hẳn dữ liệu của chỗ tập đã đóng.
- Đại lý chưa thấy quán đã tập huấn hay chưa.

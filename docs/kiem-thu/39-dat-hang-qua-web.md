# Phần 39: Khách đặt hàng qua web, giao hàng, tài xế thu hộ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [ORD-3](../specs/ORD-3-web-dat-hang-va-giao.md), gồm ORD-5, INV-2, một phần PAY-7 · **Cách dùng:** [hướng dẫn 19](../huong-dan/19-dat-hang-qua-web.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Khách đặt 2 tô phở 100.000 ₫, phí giao 15.000 ₫, bấm gửi hai lần → một đơn 115.000 ₫ → quán nhận, bếp nấu xong → giao cho tài xế → tài xế báo đã giao, đơn vẫn mở, két chưa đổi → thu ngân bấm nhận tiền hai lần → thu đúng một lần 115.000 ₫, đơn đóng.

Khách hẹn giờ đến lấy rồi tự hủy; đơn sau bị từ chối và khách thấy đúng lý do.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC13 | `WebShopIT`, 13 ca, gồm hai khách tranh món cuối, tenant khác, đếm câu lệnh | Đạt, 13/13 |
| Luồng trên trình duyệt | `e2e/web-shop.spec.ts`, 3 ca, máy tính và điện thoại | Đạt, 6/6 |
| Chặng của đơn, giờ hẹn | `web-orders/stage.test.ts`, `shop/times.test.ts` | Đạt |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: quản trị, tài xế, trang khách ở ba cỡ; bản bán lẻ | Đạt |

## Lỗi tìm được khi kiểm, đã sửa
- Nút tràn khỏi thẻ khi tiền từ chục triệu; giờ hẹn đè lên số tiền ở điện thoại.
- Giỏ của trang khách trên máy tính tràn mép phải, cả ở trang quét QR tại bàn.
- Phiếu cài đặt nói "món" với cửa hàng bán lẻ.

## Chưa có
- Phí giao theo km thật: hiện theo khu vực do quán tự đặt tên.
- Xác thực số điện thoại khách, đặt cọc, chuyển khoản: quán gọi lại đơn lạ.
- Đơn vị giao hàng ngoài: đã làm ở [phần 45](45-don-vi-giao-hang.md).
- Tin nhắn báo khách: khách phải mở lại trang để xem.
- Thông tin bắt buộc trên trang bán hàng: **chưa xác minh**, hỏi luật sư trước khi mở cho khách thật.
- Chưa hỏi quán thật về mức chờ 30 phút.

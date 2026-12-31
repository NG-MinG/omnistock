# Phần 40: Khách tự đặt bàn qua web

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [DIN-4 tiếp](../specs/DIN-4-khach-tu-dat-ban.md) · **Cách dùng:** [hướng dẫn 18, phần 4](../huong-dan/18-dat-ban.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Khách mở đường dẫn của quán, chọn 6 người, ngày mai 18:30, bấm gửi hai lần → một yêu cầu → quán thấy số đếm ở menu, trả lời và giữ chỗ → trang của khách tự đổi thành "Đã giữ bàn" → khách hủy, chỗ được trả lại.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC10 | `GuestBookingIT`, 7 ca; `BookingIT` và `WebShopIT` chạy lại đủ | Đạt, 32/32 |
| Luồng trên trình duyệt | `e2e/web-shop.spec.ts`, ca "khách tự đặt bàn", máy tính và điện thoại | Đạt, 2/2 |
| Ngày, giờ khách chọn được | `shop/times.test.ts` | Đạt |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: lịch, phiếu trả lời, trang đặt hàng | Đạt |

## Lỗi tìm được khi kiểm, đã sửa
- Hàng chọn giờ kéo trang của khách ra ngang trên điện thoại.

## Chưa có
- Xác thực số điện thoại khách: quán gọi lại trước khi giữ bàn đông người.
- Tin nhắn báo khách: khách phải mở lại trang để xem.
- Khách tự chọn bàn, tự đặt cọc.
- Chưa hỏi quán thật về mức báo trước một tiếng, tối đa 30 khách.

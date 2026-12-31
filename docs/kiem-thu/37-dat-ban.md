# Phần 37: Đặt bàn trước

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [DIN-4](../specs/DIN-4-dat-ban-truoc.md) · **Cách dùng:** [hướng dẫn 18](../huong-dan/18-dat-ban.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Ghi khách cho ngày mai → ghi khách thứ hai trùng bàn, bị từ chối → để chọn bàn sau → hủy, bắt chọn lý do → phục vụ mở sơ đồ bàn, thấy bàn đang giữ, nhận đúng khách đặt → bàn đã giữ có người ngồi thì nhận khách sang bàn khác.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC13 | `BookingIT`, 14 ca, gồm hai người đặt cùng bàn cùng lúc, tenant khác, đếm câu lệnh | Đạt, 14/14 |
| Luồng trên trình duyệt | `e2e/bookings.spec.ts`, 4 ca, máy tính và điện thoại | Đạt, 8/8 |
| Đổi giờ quán sang giờ máy chủ | `booking-time.test.ts` | Đạt |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: lịch ở ba cỡ, bốn phiếu, trống | Đạt |

## Lỗi tìm được khi xem ảnh, đã sửa
- Ở 1280 px bảng rộng hơn chỗ nên rơi về kiểu điện thoại; tên bàn dài làm hàng cao lên.
- Mục "Đặt bàn" đẩy "Cần duyệt" và "Tiền và ca" khỏi thanh dưới điện thoại. Đã xếp sau "Tiền và ca".

## Chưa có
- Khách tự đặt bàn: [phần 40](40-khach-tu-dat-ban.md).
- Tiền cọc đã có ở [phần 41](41-tien-coc.md). Chưa có tin nhắn nhắc khách (CHN-4).
- Giữ nhiều bàn trong một lần đặt.
- Tên khách và ghi chú trong lịch cũ chưa có hạn xóa, chờ luật sư.
- Chưa hỏi quán thật về mức giữ 2 giờ, nhắc trước 3 giờ.

# 55. Giá phòng, bàn theo khung giờ

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [DIN-6](../specs/DIN-6-gia-gio-theo-lich.md) · **Cách dùng:** [hướng dẫn 24, phần 5](../huong-dan/24-gia-theo-lich.md#5-giá-phòng-bàn-bida-theo-khung-giờ) · **Kết luận: đạt 9 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Đặt giá thường cho bàn → thêm lịch cho tiền giờ → mở bàn, đồng hồ chụp các mốc giá → khách ngồi vắt qua mốc thì máy tự chia → dừng, thu tiền.

## Đã thử

| Việc | Kết quả |
|---|---|
| 60.000/giờ, từ 18:00 là 90.000, ngồi 17:00–18:30 | 60 phút + 30 phút = 105.000 |
| Làm tròn 30 phút, ngồi tới 17:50 | 60.000, không phút nào tính giá 90.000 |
| Ba mốc giá, qua đêm, sang ngày lịch không áp, ngồi tới 5.000 phút | Số phút từng giá cộng lại đúng số phút tính tiền |
| Phần lẻ | Bỏ một lần ở tổng: 2 phút ở hai giá ra 2.000, không phải 1.999 |
| Tắt lịch lúc đồng hồ đang chạy | Giữ giá đã chụp; bàn mở sau theo giá mới |
| Bấm dừng rồi chạy tiếp | Vẫn giá đã chụp |
| Quản lý sửa giờ kết thúc sớm hơn | Tính lại đúng theo mốc: 105.000 còn 90.000 |
| Lịch của món, lịch của cửa hàng khác | Không đổi tiền giờ; lịch tiền giờ không đổi giá món |
| Lịch trùng nhau, lịch có ngày | Theo thứ tự ưu tiên như giá món |
| Lịch tiền giờ kèm nhóm món hoặc đơn web | Từ chối |
| Không có lịch | Mọi số như trước |
| Khách quét QR | Thấy giá đang áp và giờ, giá của lần đổi kế tiếp |

Kết quả: `TableClockTest` 5/5, 2 ca thêm ở `RunningSchedulesTest`, 3 ca ở `TableClockIT`, 1 ca ở `GuestOrderingIT`, `e2e/time-rates.spec.ts` ở hai cỡ màn. Mười sáu ca tính giờ cũ vẫn đạt, không phải sửa.

Bổ sung cùng ngày: lịch đặt thẳng được giá một giờ (99.000 từ 18:00 tới 22:00 ra đúng các mốc), và cảnh báo dừng giờ sớm ước tiền **theo giá từng phút** của khung giờ thay vì giá thường (dừng 17:30, đóng bàn 18:30, giá đổi lúc 18:00: 75.000, trước đây báo 60.000).

## Chưa làm
- Giá theo số người, gói giờ trả trước, lịch riêng cho từng phòng.
- ⚖️ Niêm yết giá đổi theo giờ: **chưa xác minh**.

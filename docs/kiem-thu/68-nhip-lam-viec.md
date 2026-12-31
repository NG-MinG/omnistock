# 68. Nhịp làm việc khi quán đông

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-12](../specs/TEN-12-nhip-lam-viec.md) · **Cách dùng:** [hướng dẫn 3](../huong-dan/3-ban-tai-ban.md#4-bếp-nấu), [hướng dẫn 23](../huong-dan/23-thiet-lap.md#2-để-trợ-lý-đặt-giúp) · **Kết luận: đạt 10 tiêu chí, chờ người review và chờ thử ở quán thật**

## Quy trình
Phục vụ gửi một lượt → bếp thấy một phiếu, bấm một lần cho cả phiếu → thu ngân thu đủ → bàn tự trống.

## Đã thử

| Việc | Kết quả |
|---|---|
| Báo xong cả phiếu 4 món, trong đó 1 món đã hủy, 1 món đã xong | 2 món còn lại đổi, không báo lỗi; gửi lại không ghi thêm |
| Hai người cùng ghi "đã mang ra" một lúc | Mỗi món ghi một lần |
| Lẫn món của đơn khác, cửa hàng khác, quán khác | Từ chối cả lệnh |
| Phục vụ báo nấu xong; bếp báo đã mang ra | Từ chối |
| Thu đủ, bếp đã xong | Bàn tự đóng, còn thấy tiền thối |
| Thu đủ, bếp còn món | Bàn còn mở; đóng tay thì hỏi lại |
| Bàn hai bill, thu đủ một | Chỉ bill đó đóng |
| Tắt tự đóng; bật bắt ghi đã mang ra | Phải bấm đóng; món chưa ghi thì không đóng được |
| Đơn đổi hàng, khách bù tiền xong | Tự ghi giao, kho trừ đúng |
| Chọn mẫu Gọn rồi bỏ; chọn Chặt rồi lưu | Không đổi gì; áp dụng ngay |

Kết quả: 2 ca mới ở `DiningIT`, 5 ca đơn vị, 3 ca mới ở `e2e` tại hai cỡ màn. Bốn ca cũ đổi theo mặc định mới: bỏ bước bấm đóng bàn, giao hàng; ca bắt ghi đã mang ra nay tự bật mức đó.

## Chưa thử, chưa làm
- Số lần bấm là đếm trên màn hình, **chưa đo ở quán đông thật**.
- Mạng yếu lúc tự đóng: tiền đã ghi, bàn còn mở, có nút đóng. Mới thử bằng cách đọc mã.
- In phiếu bếp: chờ máy POS.

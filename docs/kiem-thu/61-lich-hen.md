# 61. Lịch hẹn theo người làm

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [SVC-1](../specs/SVC-1-lich-hen.md) · **Cách dùng:** [bài 25](../huong-dan/25-lich-hen.md) · **Kết luận: đạt 12 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ khai người làm → thu ngân ghi khách, giờ, dịch vụ, người làm → khách tới → làm xong thì mở Quầy với sẵn dịch vụ, thu tiền như mọi đơn.

## Đã thử

| Việc | Kết quả |
|---|---|
| Hai người cùng lúc ghi một thợ chồng giờ | Đúng một lần được, lần kia `WORKER_BUSY` |
| Nối đuôi nhau; chưa chọn thợ | Được |
| Gửi lại; hai người cùng sửa | Một lịch, một dòng nhật ký; người sau `EDIT_CONFLICT` |
| Giờ đã qua, xa hơn 180 ngày | Từ chối; lịch đang trễ vẫn sửa được việc khác |
| Chọn hàng không phải dịch vụ | Từ chối |
| Dịch vụ đổi tên sau khi hẹn | Lịch cũ giữ tên cũ |
| Ghi khách tới sai ngày; ghi không tới trước giờ hẹn; đổi lịch đã xong | Từ chối |
| Lịch đã xong | Điện thoại còn 3 số cuối trong database; nhật ký không có tên, số, ghi chú |
| Trùng tên thợ; cho ngừng thợ còn khách | Từ chối; hết khách thì ngừng được, người mới dùng lại được tên |
| Phục vụ, bếp, kho; cửa hàng khác; tenant khác | 403; 404; 404. Role ứng dụng không xóa được dòng nào |
| Ngày có 1 và 5 lịch | Cùng số câu lệnh |
| Tính tiền từ lịch hai dịch vụ | Quầy có đủ hai dịch vụ, thu 130.000 ₫; tải lại trang không thêm lần nữa |
| Tính tiền lịch chưa ghi khách tới; lịch đã có đơn | Từ chối; từ chối, nêu tên đơn |
| Hai quầy cùng lúc tính tiền một lịch | Đúng một đơn |
| Hủy đơn rồi tính lại; khách tới từ hôm trước | Lập được đơn mới |
| Khách đã tới, chưa có đơn | Đếm ở bộ lọc **Chưa tính tiền**; có đơn rồi thì nút đổi thành **Xem đơn** |
| Đổi ngành sang salon, rồi sang ngành khác | Mục Lịch hẹn tự hiện, tự ẩn |

Kết quả: `AppointmentIT` 12/12, `TradeIT` 5/5; `e2e/appointments.spec.ts` ở hai cỡ màn.

**Lỗi tìm thấy khi thử, đã sửa:** thông báo "Đã ghi khách tới" che nút Thu ở Quầy; ô tìm bị đè trên điện thoại.

`SettingIT`, `TradeIT` có thêm `SHOW_APPOINTMENTS` trong danh sách mục ẩn mong đợi, vì công tắc mới này tắt sẵn. Không bỏ điều kiện nào.

## Chưa thử, chưa làm
- Khách đã tới mà cuối ngày chưa có đơn: thấy ở bộ lọc, chưa tự cảnh báo.
- Một thợ làm xen kẽ hai khách, nhắc khách qua tin nhắn: chưa có. Ngày nghỉ của thợ: [phần 71](71-tra-hoa-hong-ngay-nghi.md).
- Hạn xóa tên, ghi chú của khách: chưa xác minh.

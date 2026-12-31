# 52. Giá theo lịch

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CAT-8](../specs/CAT-8-gia-theo-lich.md) · **Cách dùng:** [hướng dẫn 24](../huong-dan/24-gia-theo-lich.md) · **Kết luận: đạt 12 tiêu chí, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Chủ quán đặt lịch → tới giờ máy đổi giá ở màn nhân viên, trang khách và đơn mới → hết giờ về giá thường → món đã gọi giữ giá lúc gọi.

## Đã thử

| Việc | Kết quả |
|---|---|
| Giảm 20% món 45.000 | 36.000 ở màn nhân viên, trang khách, dòng đơn; tắt lịch về 45.000 |
| Món gọi trong giờ vàng, rồi tắt lịch | Bill giữ giá giờ vàng |
| Làm tròn: món 2.000, 12.300 tăng 1%, món 0 đồng | Đúng bậc; giảm không thành tăng và ngược lại |
| Đúng phút bắt đầu, đúng phút kết thúc | Bắt đầu thì áp, kết thúc thì hết |
| Khung giờ qua đêm, sang sau ngày kết thúc | Tính theo ngày bắt đầu |
| Hai lịch cùng giờ | Chỉ một lịch áp, đúng bốn bậc ưu tiên |
| Lịch của một cửa hàng, của một nhóm món | Cửa hàng khác, nhóm khác giữ giá |
| Đơn web, Zalo khi lịch chỉ tại quán · khi bật cả kênh | Giá thường · theo lịch, trừ kênh có giá riêng |
| Khách gửi lượt trong giờ vàng, nhân viên nhận sau khi lịch tắt | Bill theo giá khách đã thấy |
| Khách gửi kèm tổng tiền cũ | Từ chối, bếp không nhận món nào, điện thoại hiện giá mới |
| Thu ngân, quản lý một chi nhánh · quản lý khi chỉ chủ đặt giá | Bị từ chối, cả lúc tắt lịch |
| Nhóm món, cửa hàng của quán khác; phần trăm, ngày, giờ sai | Bị từ chối |
| Lưu lại cùng nội dung · lưu từ bản cũ | Không thêm bản hai · từ chối |
| Bớt 10.000: món 45.500 · 12.000 · 11.000 · 8.000 | 35.500 · 2.000 · giữ giá · giữ giá |
| Đồng giá 29.000: món 45.000 · món 15.000 | 29.000 · giữ 15.000 |
| Không chọn cách đổi, chọn hai cách, số tiền 0 | Bị từ chối |
| Đổi lịch từ số tiền sang đồng giá | Giá theo cách mới ngay, đơn đã gọi giữ giá cũ |
| Nhiều lịch; lịch bật thứ 51 | Số câu lệnh đọc thực đơn không đổi; từ chối |

Kết quả: `RunningSchedulesTest` 10/10, `PriceScheduleIT` 7/7, một ca mới ở `GuestOrderingIT`; `e2e/price-schedule.spec.ts` 6 ca ở hai cỡ màn.

## Chưa làm
- Giá cố định khác nhau cho từng món trong một lịch (đồng giá theo nhóm món thì được), mua 2 tặng 1, báo cáo riêng số tiền đã giảm theo lịch.
- Giá giờ của phòng, bàn: đã làm ở [phần 55](55-gia-phong-theo-khung-gio.md).
- Đẩy giá lên Shopee, GrabFood: phải sửa trên ứng dụng của sàn.
- ⚖️ Mức giảm tối đa, thông báo khuyến mại, niêm yết phụ thu ngày lễ: **chưa xác minh**, hỏi luật sư trước khi hướng dẫn quán.

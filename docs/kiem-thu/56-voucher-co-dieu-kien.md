# 56. Voucher theo cửa hàng, khung giờ, thứ

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CRM-4](../specs/CRM-4-voucher-co-dieu-kien.md) · **Cách dùng:** [hướng dẫn 16, phần 4](../huong-dan/16-uu-dai.md#4-tạo-voucher) · **Kết luận: đạt 8 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ quán tạo voucher, chọn giờ, thứ, cửa hàng → thu ngân nhập mã khi khách đưa → máy xét điều kiện ngay lúc đó → bill đã áp giữ khoản giảm tới lúc thu tiền.

## Đã thử

| Việc | Kết quả |
|---|---|
| Voucher của chi nhánh khác | Từ chối, bill không đổi, không mất lượt |
| Voucher của hai cửa hàng, nhập ở một trong hai | Được giảm |
| Ngoài khung giờ, sai thứ | Từ chối, câu báo nói rõ khung được dùng |
| Khung 11:00–14:00 | 11:00 dùng được, 14:00 thì hết |
| Khung qua đêm T6 22:00–02:00 | 01:00 sáng T7 dùng được, 01:00 sáng T6 thì không |
| Cả ngày T6, bán lúc 01:00 sáng T7 | Vẫn là T6 theo ngày kinh doanh |
| Áp trong giờ, thu tiền khi đã qua giờ | Vẫn giảm |
| Không gửi điều kiện nào | Như voucher cũ |
| Thiếu một đầu giờ, hai đầu bằng nhau, giờ sai, không có thứ nào | Từ chối |
| Cửa hàng của quán khác | Không tìm thấy |
| Gửi lại y hệt, gửi lại khác điều kiện | Không tạo trùng; báo voucher không sửa được |
| Ứng dụng sửa, xóa điều kiện trong database | Bị database chặn |

Kết quả: `UseHoursTest` 4/4, 3 ca thêm ở `VoucherIT`, thêm 4 câu lệnh ở ca cấm sửa điều khoản, `e2e/offers.spec.ts` ở hai cỡ màn. Các ca voucher cũ vẫn đạt, không phải sửa.

## Chưa thử, chưa làm
- Bán qua nửa đêm chỉ thử bằng test tính giờ, chưa thử trên trình duyệt lúc nửa đêm thật.
- Voucher riêng theo hạng khách, nhiều khung giờ trong một voucher.
- Đã sửa 25/12/2026: danh sách từng ghi "Đang chạy" cả lúc ngoài khung giờ, giờ ghi "Chờ tới giờ" (`VoucherIT.aVoucherWorksOnlyInItsHoursButKeepsWhatItGave`).
- ⚖️ Thông báo khuyến mại có điều kiện: **chưa xác minh**, chờ luật sư.

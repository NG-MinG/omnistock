# 72. Số khách mỗi bàn

**Ngày thử:** 28/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [DIN-7](../specs/DIN-7-so-khach-moi-ban.md) · **Cách dùng:** [bài 3](../huong-dan/3-ban-tai-ban.md), [bài 10](../huong-dan/10-bao-cao.md) · **Kết luận: đạt 6 tiêu chí, chờ người review (mức Vàng)**

## Quy trình
Mở bàn → chạm số người, hoặc nhận khách đặt thì máy tự điền → sơ đồ bàn hiện số khách → thu tiền, đóng bàn → chủ xem tổng khách và tiền mỗi khách ở báo cáo.

## Đã thử

| Việc | Kết quả |
|---|---|
| Ghi, gửi lại, sửa, bỏ số khách | Đúng ở bàn và sơ đồ bàn |
| Ghi 0, 201; bàn đã đóng | Từ chối |
| Bếp, kho ghi; cửa hàng khác, quán khác | Từ chối |
| Nhận khách đặt 6 người; gắn vào bàn đã ghi 5 | 6; vẫn 5 |
| Gộp bàn 4 khách với 2 khách, rồi tách | 6; bàn chính giữ 6, bàn tách trống |
| Bàn tách hai bill, bàn chưa ghi, đơn mang đi, bàn đang mở | Số khách không nhân đôi, tiền mỗi khách chỉ tính bàn đã ghi |

Kết quả: `GuestCountIT` 4/4; `e2e/guest-count.spec.ts` 2/2 ở hai cỡ màn. Ảnh xem thử phát hiện số phút và số khách đè lên nhau trên điện thoại, đã sửa.

## Chưa thử, chưa làm
- Chưa biết nhân viên có chịu ghi lúc đông không. Cần xem tỷ lệ bàn được ghi ở quán thí điểm.
- Chưa tách người lớn, trẻ em.

# 63. Người làm dịch vụ, hoa hồng

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [SVC-2](../specs/SVC-2-nguoi-lam-hoa-hong.md) · **Cách dùng:** [bài 27](../huong-dan/27-nguoi-lam-hoa-hong.md) · **Kết luận: đạt 9 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ đặt mức cho từng người → thu ngân chọn người làm ở Quầy, hoặc lịch hẹn điền sẵn → thu → báo cáo cộng theo người → chủ mở từng dòng, ghi bù hoặc đổi người.

## Đã thử

| Việc | Kết quả |
|---|---|
| Dịch vụ 80.000, mức 30% | 24.000 |
| Dịch vụ 80.000 kèm hàng 120.000, giảm 10% | Thực thu 72.000, hoa hồng 21.600 |
| Dịch vụ tặng | 0 |
| Ghi người cho hàng hóa; người đã ngừng; người của cửa hàng, quán khác | Từ chối; từ chối; không thấy |
| Gửi lại đúng đơn; cùng mã đơn, khác người làm | Một đơn; từ chối |
| Đổi mức sau khi bán | Đơn cũ giữ mức cũ |
| Thu ngân đổi người khi đơn mở; khi đã đóng | Được; từ chối |
| Quản lý đổi người sau 31 ngày | Từ chối |
| Khách trả lại dịch vụ | Trừ đúng số đã tính, ở ngày hoàn |
| Hoàn tiền không kèm phiếu trả | Chia theo số tiền từng dòng, trừ hoa hồng phần dịch vụ |
| Thu ngân đọc danh sách người làm, đặt mức, xem báo cáo | Không có mức; từ chối; từ chối |
| Bấm Tính tiền từ lịch hẹn | Cả hai dịch vụ có sẵn người làm |
| Đổi người trên đơn đã đóng | Hoa hồng chuyển sang người mới, theo mức của người đó |

Kết quả: `ServiceWorkIT` 11/11; `e2e/service-work.spec.ts`, `e2e/appointments.spec.ts` ở hai cỡ màn.

## Chưa thử, chưa làm
- Chọn người làm lúc bán chỉ có ở Quầy. Bán tại bàn, mang đi thì ghi ở màn chi tiết đơn.
- Chưa chia một dịch vụ cho nhiều người. Mức riêng theo dịch vụ, ghi đã trả: [phần 71](71-tra-hoa-hong-ngay-nghi.md).
- Thẻ nhiều buổi trả trước: chờ kế toán.
- Khấu trừ thuế, hợp đồng với thợ hưởng hoa hồng: chưa xác minh.

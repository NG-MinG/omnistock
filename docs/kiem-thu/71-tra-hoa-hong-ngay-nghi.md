# 71. Trả hoa hồng, mức riêng theo dịch vụ, ngày nghỉ của thợ

**Ngày thử:** 28/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [SVC-4](../specs/SVC-4-tra-hoa-hong-ngay-nghi.md) · **Cách dùng:** [bài 27](../huong-dan/27-nguoi-lam-hoa-hong.md) · **Kết luận: đạt 10 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ đặt mức riêng, ngày nghỉ → thu ngân hẹn khách, máy chặn ngày nghỉ → bán, ghi người làm → hết kỳ chủ mở báo cáo, xem số máy tính → trả tiền, ghi đã trả → kỳ đó khóa người làm.

## Đã thử

| Việc | Kết quả |
|---|---|
| Mức chung 30%, cắt tóc riêng 50% | Mỗi dịch vụ theo đúng mức của nó; mức riêng 0% ra 0 |
| Mức riêng cho hàng không phải dịch vụ | Từ chối |
| Chốt một kỳ, gửi lại, hai người cùng chốt | Đúng một lần trả, bằng số ở báo cáo |
| Số gửi lên khác số máy chủ tính | Từ chối |
| Chốt tới hôm nay; còn đơn chưa đóng | Từ chối, nêu tên đơn |
| Kỳ sau không nối kỳ trước | Từ chối |
| Đổi người làm trong kỳ đã chốt | Từ chối; hủy chốt rồi thì được |
| Hủy lần chốt cũ hơn lần gần nhất | Từ chối |
| Hẹn khách vào ngày nghỉ; đặt nghỉ khi đang có khách hẹn | Từ chối cả hai |
| Thu ngân xem mức, xem hoặc ghi lần trả | Không thấy; từ chối |

Trên trình duyệt đã chốt một kỳ có tiền thật, 40.000 ₫, hủy rồi chốt lại được. Đơn của kỳ đó được lùi về hôm qua bằng quyền quản trị database dev, vì quán thử vừa mở.

Kết quả: `ServiceWorkIT` 16/16, `AppointmentIT` 13/13; `e2e/service-work.spec.ts`, `e2e/appointments.spec.ts` 12/12 ở hai cỡ màn; `days-off.test.ts` 2/2.

## Chưa thử, chưa làm
- Máy không biết tiền đã tới tay thợ. Chủ đối chiếu với thợ theo danh sách các lần trả.
- Lương cứng, thưởng theo bậc, tạm ứng, ca làm theo giờ: chưa có.
- Khấu trừ thuế, chứng từ chi trả: chưa xác minh.

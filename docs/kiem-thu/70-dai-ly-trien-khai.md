# 70. Đại lý triển khai quán

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [PAR-4](../specs/PAR-4-trien-khai-quan.md) · **Cách dùng:** [hướng dẫn 14](../huong-dan/14-dai-ly.md#3-soạn-mẫu-quán) · **Kết luận: đạt 11 tiêu chí, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Đại lý soạn mẫu → mở quán theo mẫu → chủ quán nhận quán đã có món, bàn → đại lý xem còn việc gì, gọi, ghi chú, hẹn lại.

## Đã thử

| Việc | Kết quả |
|---|---|
| Mở quán theo mẫu | Đủ nhóm, món đúng giá, bàn đúng số và khu, ngăn tiền, mức thiết lập |
| Dòng có đơn vị | Thành hàng hóa, có trong kho; ở ngành dịch vụ thì thành dịch vụ, không có tồn |
| Gửi lại yêu cầu mở quán; sửa mẫu rồi gửi lại | Quán không thêm gì |
| Một phần của mẫu ghi hỏng | Không có quán nào được tạo |
| Dùng, đọc, sửa mẫu của đại lý khác | 404. Quán gọi API mẫu, ghi chú: 403 |
| Vượt giới hạn, giá âm, mức ngoài khoảng | Từ chối, không lưu |
| Hai người sửa một mẫu; mở quán bằng mẫu đã tắt | Người sau được báo; không mở được |
| Bàn đầu tiên, nhân viên đầu tiên | Tự ghi mốc; chủ quán không tính là nhân viên |
| Ghi chú cho quán đại lý khác, ngày hẹn đã qua | 404; từ chối |
| Bấm lưu ghi chú hai lần liền | Một dòng |
| Sửa, xóa ghi chú thẳng ở database | Không được |
| Ghi chú hẹn hôm nay | Quán vào lọc **Tới hẹn**; quán hẹn mai thì không |
| Dán bảng có dòng sai giá; thêm món trùng tên | Chỉ rõ dòng sai; báo mẫu đã có món đó |

Test nằm ở `PartnerRolloutIT` (14 ca), `template.test.ts`, `stage.test.ts` và `e2e/partner-rollout.spec.ts` (2 ca, hai cỡ màn).

## Chưa thử, chưa làm
- Chưa đại lý thật nào dùng: thời gian mở một quán theo mẫu **chưa đo**.
- Quán mở trước 25/12/2026 chưa có mốc bàn, nhân viên cho tới lần sửa bàn hay nhận nhân viên tiếp theo.
- Chưa nhắc hẹn qua Zalo hay email.

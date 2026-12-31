# 59. Serial và bảo hành

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [INV-11](../specs/INV-11-serial-bao-hanh.md) · **Cách dùng:** [bài 12](../huong-dan/12-ban-le.md) · **Kết luận: đạt 11 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ bật ghi serial và số tháng cho hàng → thu ngân bán, thu tiền như thường → quét số máy vào đơn → khách quay lại, quét số máy ra đơn và hạn bảo hành.

## Đã thử

| Việc | Kết quả |
|---|---|
| Bán máy 12 tháng rồi đổi hàng thành 6 tháng | Đơn cũ giữ hạn 12 tháng |
| Đặt 0 tháng | Ghi được số, hiện "Không bảo hành" |
| Gửi lại cùng một lần ghi; bỏ hai lần | Một dòng, một dòng nhật ký |
| Ghi số đã có ở đơn khác | Từ chối, nêu số đơn và ngày |
| Hai người ghi cùng một số cùng lúc | Đúng một người được |
| Ghi số thứ hai cho đơn bán một máy; ghi cho hàng không bật serial | Từ chối |
| Bỏ số rồi ghi ở đơn khác; đơn cũ bị hủy | Ghi được |
| Thu ngân bỏ số của người khác, hoặc của mình sau 15 phút | Từ chối; quản lý bỏ được |
| Phục vụ, bếp, thủ kho; cửa hàng khác; quán khác | Từ chối hoặc không thấy |
| Tìm bằng serial gõ thường, có khoảng trắng, ngoài khoảng ngày đang chọn | Ra đúng đơn |
| Dịch vụ, thùng, quá 120 tháng, số dưới 3 ký tự, có dấu tiếng Việt | Từ chối |
| Trả 1 trong 2 máy mà không chọn serial; chọn thừa | Từ chối |
| Duyệt phiếu trả; từ chối phiếu trả | Số thả ra, bán lại được; số còn nguyên ở đơn cũ |
| Dồn bill có máy đã ghi serial | Serial theo máy sang bill nhận |
| In phiếu của đơn đã xong | Có serial và hạn bảo hành |
| Hàng nhiều màu | Chung một mức bảo hành |

Kết quả: `WarrantyIT` 11/11, `ReturnIT` 22/22; `e2e/warranty.spec.ts` ở hai cỡ màn, gồm quét bằng máy quét giả lập; ảnh `don-serial` ở `make preview`.

## Chưa thử, chưa làm
- Chưa thử với máy quét và tem IMEI thật, chưa có cửa hàng điện máy nào dùng thử.
- Chưa in phiếu có serial trên máy in thật. Nội dung bắt buộc của phiếu bảo hành chưa xác minh.
- Serial lúc nhập kho, phiếu nhận máy bảo hành: chưa làm.

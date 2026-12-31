# 77. Phiếu in

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [PRN-1](../specs/PRN-1-quan-ly-phieu-in.md) · **Cách dùng:** [hướng dẫn 29](../huong-dan/29-phieu-in.md) · **Kết luận: đạt trên máy dev, chưa thử máy in thật; chờ người review từng dòng (mức Đỏ)**

## Quy trình
Bấm in → máy chủ kiểm quyền, kiểm trạng thái, ghi một dòng sổ → mở hộp in → chủ quán, quản lý xem lại ở **Phiếu in**.

## Đã thử

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| In mỗi loại trong chín loại | AC1 | Một dòng sổ, đủ loại, người in, số lần |
| Gửi trùng; mất câu trả lời rồi bấm lại | AC2 | Một dòng; bản in không bị ghi là in lại |
| Hai người in cùng một đơn cùng lúc | AC3 | Lần 1 và lần 2 |
| In lần hai | AC4 | Có "BẢN IN LẠI, LẦN 2" |
| In thanh toán khi còn thiếu; in ca đang mở | AC5, AC6 | Từ chối |
| Phiếu bếp | AC7 | Không có số tiền nào; ghi chú đóng khung |
| Chín loại, bốn khổ giấy, tên món dài | AC8 | Không phần tử nào ra ngoài vùng in được; đã mở ảnh xem |
| Người không có việc tương ứng | AC9 | 403 |
| Quán khác | AC10 | Không đọc được sổ, mẫu |
| Luật cảnh báo dựa trên "đã in tạm tính" | AC11 | Chạy như trước |
| Tự bấm in của trình duyệt | Ca lỗi | Không ra nội dung phiếu |
| In thử | Mẫu in | Có chữ IN THỬ, không thêm dòng sổ |

Test: `PrintIT` (12 ca), `RightDoorsIT`, `TrainingIT` ở máy chủ; `e2e/printing.spec.ts` ở hai cỡ màn; ảnh từng khổ giấy trong `make preview`.

## Lỗi tìm được khi thử, đã sửa
- Phiếu của quán tập huấn mất dòng "KHÔNG PHẢI HÓA ĐƠN".
- Tắt "Tên người in" không thấy đổi ở bản xem trước.
- Bảng sổ in chưa được khai trong phần làm mới chỗ tập huấn.

## Chưa thử, chưa làm
- Máy in nhiệt thật 58 mm, 80 mm: lề, độ dài giấy, chỗ cắt.
- Safari, Firefox và in từ điện thoại.
- In thẳng không qua hộp in, tự ra phiếu bếp, tự mở két (P0-12).
- Mã QR báo bill sai trên phiếu: đã bỏ, lý do ở đặc tả.

# 79. Tự sắp mẫu in

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [PRN-3](../specs/PRN-3-tuy-chinh-mau-in.md) · **Cách dùng:** [hướng dẫn 29](../huong-dan/29-phieu-in.md) · **Kết luận: đạt trên máy dev; chờ người review từng dòng (mức Đỏ) và in thử trên máy in nhiệt**

## Quy trình
Chủ quán hoặc quản lý mở **Phiếu in → Mẫu in** → sắp khối, thêm dòng chữ có biến, xem trước → **In thử** → **Lưu mẫu** → từ lần in sau, mọi người trong cửa hàng in ra mẫu mới.

## Đã thử

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| Quán chưa sửa mẫu: so ảnh chín loại phiếu, bốn khổ giấy, trước và sau khi làm | AC1 | 36 ảnh trùng từng điểm |
| Dời khối, thêm dòng chữ, lưu, rồi in tạm tính của bàn thật | AC2 | Đúng thứ tự, đúng chữ, đúng tổng tiền máy chủ trả |
| Mọi biến của bốn phiếu | AC3 | Đều có giá trị trên dữ liệu mẫu; trên đơn thật mới thử tên đơn và tổng tiền |
| Khách lẻ, dòng có tên khách | AC4 | Dòng đó không in, không có `{{` hay "undefined" |
| Gọi thẳng API: thiếu khối bắt buộc, đảo thứ tự tiền, khối lặp | AC5 | 400, mẫu cũ giữ nguyên |
| Biến không có thật, biến của phiếu khác | AC6 | 400, nêu tên biến |
| Giá trị là mã HTML hoặc `{{order.total}}` | AC7 | In nguyên chữ (test ở mức hàm ghép chữ) |
| Quản lý lưu dãy 8 chữ số, kể cả tách ra hai dòng | AC8 | 403; chủ quán lưu được; điện thoại cửa hàng thì được |
| Bỏ "Chưa thanh toán", tên phiếu, số đơn | AC9 | Không bỏ được |
| Hai người cùng lưu; gửi trùng | AC10 | `EDIT_CONFLICT`; một dòng nhật ký có bố cục trước và sau |
| Người không có quyền; quán khác | AC11 | Bị chặn |
| Tên món dài, dòng 192 ký tự không dấu cách, bốn khổ giấy | AC12 | Không tràn, cột tiền còn nguyên. Chưa in thử mẫu đủ 40 khối |
| Dời khối, chèn biến bằng bàn phím; axe | AC13 | Làm được, không lỗi. Danh sách thả xuống đang mở thì không quét axe |

Test: `PrintLayoutTest`, `PrintLayoutIT`, cả bộ máy chủ (112 test nhanh, 964 test trên PostgreSQL); `layout.test.ts`; `e2e/printing.spec.ts` ở hai cỡ màn; ảnh ba cỡ màn trong `make preview`.

**Test cũ có sửa:** ca "Tên người in" ở `e2e/printing.spec.ts` trước bỏ dấu ở ô chọn, nay bấm **Bỏ khối**, vì ô chọn đó đã được thay.

## Lỗi tìm được khi thử, đã sửa
- Phiếu báo giá mặc định mất khoảng hở trên dòng "Không phải hóa đơn": thấy khi so ảnh.
- Lưu hai lần liền ở cùng màn sẽ bị báo nhầm là người khác vừa sửa.
- Khung chọn ở bản xem trước đè lên chữ dòng bên cạnh.

## Chưa thử, chưa làm
- In ra máy in nhiệt thật.
- Quản lý chen dấu `/` hay `:` giữa các chữ số thì máy chủ không nhận ra số dài. Chấp nhận, vì chặn thêm sẽ chặn nhầm ngày và giờ mở cửa; nhật ký vẫn ghi chữ trước và sau, và chủ quán xem được ở màn **Nhật ký** ([RSK-4](80-nhat-ky-loi-moi.md)).
- Phiếu bếp, đóng ca, thu chi, kho, trả hàng: vẫn chỉ bật tắt từng dòng.
- Nội dung bắt buộc của phiếu bán hàng theo luật: **chưa xác minh**.

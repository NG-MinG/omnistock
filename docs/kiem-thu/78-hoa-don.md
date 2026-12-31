# 78. Hóa đơn, đợt 1

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [EIN-1](../specs/EIN-1-quan-ly-hoa-don.md) · **Cách dùng:** [hướng dẫn 30](../huong-dan/30-hoa-don.md) · **Kết luận: đạt trên máy dev; chờ người review từng dòng (mức Đỏ), kế toán và luật sư**

## Quy trình
Thu ngân ghi yêu cầu trên đơn, hoặc khách quét mã trên phiếu tự điền → đơn đóng thì yêu cầu vào **Chờ xuất** → kế toán xuất ở phần mềm hóa đơn của quán → ghi số vào Omnistock → **Trong ngày** và mục **Hóa đơn** cho biết còn bao nhiêu đơn chưa có hóa đơn.

## Đã thử

| Việc | Tiêu chí | Kết quả |
|---|---|---|
| Gửi hai lần; hai người cùng ghi cho một đơn | AC1 | Một yêu cầu |
| Ghi khi đơn còn mở, rồi đóng đơn | AC2 | Chờ đóng đơn, sau đó tự vào Chờ xuất |
| Gửi kèm số tiền từ trình duyệt | AC3 | Không có tác dụng, số lấy từ đơn |
| Trùng ký hiệu và số | AC4 | Từ chối |
| Sửa số đã ghi; đính chính; hai người ghi số cùng lúc | AC5 | Chỉ đính chính được, giữ cả hai bản; một số được ghi |
| Hoàn tiền sau khi ghi yêu cầu | AC6 | Nhãn "Đơn đã đổi", số tiền giữ nguyên |
| Cộng đơn có yêu cầu và đơn chưa có | AC7 | Bằng tổng đơn đã bán |
| Mã sai, quá hạn, gọi dồn dập | AC8 | 404, hết hạn, 429 |
| Máy khác mở lại đường dẫn | AC9 | Không thấy tên, mã số thuế, email |
| Thu ngân ghi số; người của cửa hàng khác, quán khác | AC10 | 403; 404 |
| Tên bắt đầu bằng `=`, `@` trong bảng kê | AC11 | Bị chặn thành chữ |
| Khách yêu cầu xóa thông tin | AC12 | Yêu cầu chưa ghi số bị hủy và xóa thông tin; đã ghi số thì giữ |
| Khách mất mạng khi gửi | Ca lỗi | Chữ đã gõ còn nguyên, gửi lại được |
| Phiếu 58 mm, 80 mm có mã QR | Phiếu in | Không phần tử nào ra ngoài vùng in được; đã mở ảnh xem |

Test: `InvoiceIT` (15 ca), `RightDoorsIT`, `ReadAccessIT`, `TrainingIT` ở máy chủ; `e2e/invoices.spec.ts` ở hai cỡ màn; ảnh ba cỡ màn trong `make preview`.

## Lỗi tìm được khi thử, đã sửa
- Nút "…" trong hộp chi tiết bị cắt mất nửa; ca chụp màn giờ kiểm cả việc này.
- Hai nút dưới bill tràn khỏi lề.
- Nhiều đơn cùng tên "Bàn 1" trong một ngày, kế toán không tra được: thêm số đơn vào danh sách và bảng kê.

## Chưa thử, chưa làm
- Quét mã bằng điện thoại thật từ phiếu in nhiệt thật.
- Nhập bảng kê vào một phần mềm hóa đơn cụ thể: mỗi hãng một mẫu cột, chưa có mẫu nào để đối chiếu.
- Phát hành hóa đơn, tính thuế theo món, hóa đơn khi trả hàng hay nhận cọc: đợt 2.
- Quy cách mã số thuế, ký hiệu hóa đơn lấy từ bài tổng hợp, chưa đối chiếu văn bản gốc.

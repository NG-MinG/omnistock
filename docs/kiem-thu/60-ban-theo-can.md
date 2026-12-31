# 60. Bán theo cân, theo mét

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CAT-12](../specs/CAT-12-ban-theo-can.md) · **Cách dùng:** [bài 12](../huong-dan/12-ban-le.md) · **Kết luận: đạt 11 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ đặt giá một kg → thu ngân cân, gõ số hoặc quét tem → mỗi túi là một dòng có tiền chốt → thu, giao như thường → kho trừ theo gam.

## Đã thử

| Việc | Kết quả |
|---|---|
| 185.000 ₫/kg, 1.250 g | 231.250 ₫, ở cả web và máy chủ |
| 33.333 ₫/kg, 15 g; 100 ₫/kg, 5 g | 500 ₫; 1 ₫ (nửa đồng thì lên) |
| Thiếu số cân, số cân cho món thường, số lượng 2, số cân 0 hoặc quá 1.000.000 | Từ chối |
| Hai túi cùng loại | Hai dòng, không cộng gộp |
| Tồn 10.000 g, bán, hủy, trả | Kho trừ và cộng lại đúng từng gam |
| Cua định lượng theo 1 kg, bán 1,5 kg, có tùy chọn | Định lượng nhân 1,5; tùy chọn không nhân |
| Gửi lại đúng lượt; đổi số cân mà giữ mã | Một dòng; từ chối |
| Báo cáo món, lãi gộp | Ghi tổng số ký; giá vốn mỗi kg |
| Bật cho hàng đã có; kèm giá sỉ, thùng, serial; món đang trong combo | Từ chối |
| Khách QR, web | Không thấy; gọi thẳng API thì từ chối |
| Quét tem cân 0,8 kg; tem sai số kiểm tra | Vào giỏ 0,8 kg; báo không có hàng mang mã đó |
| Cân lại một dòng trong giỏ | Đổi tại chỗ, giữ tùy chọn đã chọn |

Kết quả: `WeighedIT` 7/7, `MeasureTest` 2/2, `measure.test.ts` 4/4; `e2e/weighed.spec.ts` ở hai cỡ màn.

**Lỗi tìm thấy khi thử:** phiếu hàng gửi đơn vị kho (`g`) thay cho đơn vị bán (`kg`) nên không lưu được hàng cân nào. Test trình duyệt bắt được, đã sửa.

## Chưa thử, chưa làm
- **Chưa thử với cân và tem thật.** Đang giả định tem ghi gam; cân in tem ghi tiền sẽ ra số ký sai, nên hướng dẫn yêu cầu quét thử một túi trước.
- Chưa nối thẳng với cân, nên người bán vẫn có thể gõ sai số cân. Chỉ kiểm kê kho mới lộ.
- Yêu cầu kiểm định cân và cách ghi số lượng lẻ trên hóa đơn: chưa xác minh.

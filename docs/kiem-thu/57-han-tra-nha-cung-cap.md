# 57. Hạn trả tiền nhà cung cấp

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [INV-10](../specs/INV-10-han-tra-nha-cung-cap.md) · **Cách dùng:** [hướng dẫn 11, phần 4](../huong-dan/11-nhap-hang.md#4-xem-công-nợ) · **Kết luận: đạt 9 tiêu chí, chờ người review (mức Vàng)**

## Quy trình
Đặt số ngày được nợ cho từng nhà cung cấp → nhận hàng, ghi giá như cũ → máy tính khoản cũ nhất chưa trả và hạn của nó → nhắc ở Trong ngày và danh sách công nợ → ghi đã trả thì hết nhắc.

## Đã thử

| Việc | Kết quả |
|---|---|
| Được nợ 7 ngày, phiếu 10 ngày trước 1.000.000, phiếu hôm nay 500.000 | Quá hạn 1.000.000, hạn 3 ngày trước |
| Trả 400.000 rồi 700.000 | Quá hạn còn 600.000, rồi hết; hạn kế là 7 ngày nữa |
| Trả hết, trả dư | Không còn hạn |
| Phiếu mới ghi nhầm 2.500.000, sửa thành 250.000 | Phiếu cũ vẫn quá hạn đủ 1.000.000 |
| Hàng nhận 10 ngày trước, hôm nay mới ghi giá | Tính hạn từ ngày nhận |
| Đúng ngày hạn, ngày sau đó | Sắp tới hạn, rồi quá hạn |
| Đổi "Nhắc trả nhà cung cấp trước" từ 3 thành 5 ngày | Khoản còn 4 ngày được nhắc |
| Để trống số ngày | Không nhắc |
| Số ngày −1, 366 | Từ chối |
| Nợ ở cửa hàng khác | Không tính vào cửa hàng này |
| Kho, thu ngân | Không nhận được số ngày, hạn, số tiền |
| Nhiều nhà cung cấp | Số câu lệnh database không tăng |

Kết quả: 4 ca thêm ở `PurchasingIT`, `e2e/purchasing.spec.ts` ở hai cỡ màn.

## Lỗi tìm thấy khi thử, đã sửa
- **Trong ngày** giấu mọi việc cần xem khi hôm đó chưa có đơn nào, tức là mỗi sáng: cảnh báo, việc chờ duyệt cũng bị giấu. Nay việc cần xem luôn hiện trước.

## Chưa làm
- Hạn riêng từng phiếu, trả đích danh một phiếu: máy luôn trừ khoản cũ nhất trước, có thể khác cách nhà cung cấp ghi.
- Nhập số ngày được nợ từ Excel.
- Báo tin ra ngoài khi tới hạn; hiện chỉ nhắc trong phần mềm.
- Mức nhắc trước 3 ngày là giả định, chưa hỏi quán thật.

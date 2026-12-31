# 66. Voucher theo món, theo kênh

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CRM-5](../specs/CRM-5-voucher-theo-mon-va-kenh.md) · **Cách dùng:** [hướng dẫn 16, phần 4](../huong-dan/16-uu-dai.md#4-tạo-voucher) · **Kết luận: đạt 12 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ quán tạo voucher, chọn món được giảm và kênh → thu ngân nhập mã → máy chỉ giảm trên tiền của các món đó → khách trả hàng thì mỗi món hoàn đúng số đã trả cho nó.

## Đã thử

| Việc | Kết quả |
|---|---|
| Giảm 50% áo; bill 1 áo 100.000 và 1 phở 50.000 | Giảm 50.000 |
| Bill không có áo | Từ chối, không mất lượt |
| Đơn tối thiểu 140.000, bill chỉ 1 áo; 1 áo và 1 phở | Từ chối; được, vì xét cả bill |
| Giảm 150.000 cho áo, bill 1 áo 100.000 và 2 phở | Chỉ giảm 100.000 |
| Dùng thêm 20.000 điểm, đóng bill, trả áo | Hoàn 40.000, đúng số đã trả cho áo |
| Tặng áo sau khi áp mã | Voucher giảm 0, đóng bill thì trả lại lượt |
| Voucher kênh Zalo ở đơn tại quán, ở đơn Zalo | Từ chối; giảm |
| Kênh là sàn, là khách quét QR; 501 món; món không có thật | Từ chối; từ chối; không tìm thấy |
| Gửi lại y hệt, gửi lại khác món | Không tạo trùng; báo không sửa được |
| Dịch vụ giảm 50% bán cùng hàng | Hoa hồng tính trên giá đã giảm, hàng không gánh khoản giảm |
| Giảm nhóm Đồ uống; thêm Cà phê vào nhóm sau khi tạo voucher (28/12/2026) | Cà phê được giảm; bill đã áp mã không đổi khi thêm món nữa |
| 2.000 đơn ngẫu nhiên, có món tặng và điểm | Các phần không âm, cộng lại đúng số khách trả |
| Ứng dụng sửa, xóa danh sách món, kênh trong database | Bị chặn |
| Danh sách voucher dài thêm | Số câu lệnh không tăng |

Kết quả: 4 ca ở `VoucherIT`, 2 ở `PaidSharesTest`, 1 ở `ServiceWorkIT`; `e2e/offers.spec.ts` ở hai cỡ màn. Các ca giảm giá, trả hàng, tách bill cũ vẫn đạt, không phải sửa.

## Chưa thử, chưa làm
- Khách mua thêm cho đủ đơn tối thiểu rồi trả lại món mua thêm thì vẫn giữ được phần giảm. Trả hàng có người duyệt.
- "Mua món này tặng món kia", voucher riêng cho một hạng khách: chưa có.
- ⚖️ Thông báo khuyến mại theo mặt hàng: **chưa xác minh**, chờ luật sư.

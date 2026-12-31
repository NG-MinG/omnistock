# Phần 18: Tìm đơn theo món, mã vạch

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [ORD-8](../specs/ORD-8-tim-don-theo-mon.md) · **Kết luận: đạt, chưa có người review mã nguồn, chưa thử máy quét thật**

## Quy trình đã thử
Khách mang hàng tới mà mất bill → quét hàng hoặc gõ tên không dấu → ra các đơn có món đó, mới nhất trước → tìm xa hơn, tới 90 ngày → mở đúng đơn → lập phiếu đổi, trả.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/16-tim-don.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Gõ "den ao" (không dấu, ngược thứ tự): đúng áo đen | ["Quầy 1: 2 Áo thun (Đen, L)"] | ["Quầy 1: 2 Áo thun (Đen, L)"] | Đạt |
| 2 | Gõ "áo l": cả hai màu, mới nhất trước | ["Quầy 2: 1 Áo thun (Trắng, L)","Quầy 1: 2 Áo thun (Đen, L)"] | ["Quầy 2: 1 Áo thun (Trắng, L)","Quầy 1: 2 Áo thun (Đen, L)"] | Đạt |
| 3 | Gõ "áo m": không có cỡ đó | [] | [] | Đạt |
| 4 | Quét mã lon: chỉ đơn mua lon | ["Quầy 1: 1 Bia lon"] | ["Quầy 1: 1 Bia lon"] | Đạt |
| 5 | Quét mã thùng: chỉ đơn mua thùng | ["Quầy 3: 1 Bia thùng"] | ["Quầy 3: 1 Bia thùng"] | Đạt |
| 6 | Mã không của quán | [] | [] | Đạt |
| 7 | Tìm 90 ngày: thêm đơn bán 45 ngày trước | ["Quầy 1: 2 Áo thun (Đen, L)","Quầy 4: 1 Áo thun (Đen, L)"] | ["Quầy 1: 2 Áo thun (Đen, L)","Quầy 4: 1 Áo thun (Đen, L)"] | Đạt |
| 8 | Đổi tên áo rồi quét: vẫn ra đơn cũ, giữ tên lúc bán | ["Quầy 1: 2 Áo thun (Đen, L)"] | ["Quầy 1: 2 Áo thun (Đen, L)"] | Đạt |
| 9 | Đơn đang bán cũng ra | ["Mang đi 5: 1 Phở bò"] | ["Mang đi 5: 1 Phở bò"] | Đạt |
| 10 | Món đã hủy thì không ra | [] | [] | Đạt |
| 11 | Tìm quá 92 ngày | 409 BAD_PERIOD | 409 BAD_PERIOD | Đạt |
| 12 | Gõ một chữ | 400 | 400 | Đạt |
| 13 | Phục vụ, bếp, thủ kho | ["403","403","403"] | ["403","403","403"] | Đạt |
| 14 | Quán khác tìm ở cửa hàng này, rồi ở cửa hàng mình | [404,0] | [404,0] | Đạt |

14/14 đạt.

Bước 7 cần đơn cũ 45 ngày, nên kịch bản lùi ngày của một đơn thẳng trong database thử. Sản phẩm không có đường nào làm việc này.

## Trình duyệt
`e2e/find-order.spec.ts`, 2 kịch bản trên máy tính và điện thoại, đạt: từ Quầy bấm **Khách trả hàng**, quét áo, vào thẳng phiếu trả rồi quay lại vẫn còn kết quả; gõ tên không dấu, không thấy thì được mời tìm xa hơn, tải lại trang không mất.

Test tự động: `OrderSearchIT` 7 test, `NameSearchTest` 9 test.

## Tốc độ
Một cửa hàng có 36.000 đơn, 144.000 dòng món trong 90 ngày: hai truy vấn mất 82 ms và 52 ms trên máy dev. Chưa đo trên máy chủ thật hay khi nhiều người tìm cùng lúc.

Lỗi tìm ra khi thử, đã sửa:
- Tên dài bị cắt mất phần "(Đen, L)", đúng phần cần để phân biệt. Nay phần đó nằm riêng một dòng.
- Máy tính bảng thiếu chỗ. Nay nút **Đổi, trả** ở cỡ này chỉ còn biểu tượng, trình đọc màn hình vẫn đọc đủ chữ.
- Mở đơn rồi quay lại thì mất kết quả tìm. Nay về đúng chỗ cũ.

## Giới hạn cần biết
- Chỉ tìm trong cửa hàng đang chọn, tối đa 92 ngày một lần và 100 đơn mới nhất.
- Tìm ra đơn có món đó không chứng minh khách đã mua đơn đó. Thu ngân vẫn phải hỏi giờ mua, số tiền; phiếu trả vẫn cần người duyệt.
- Mỗi lần tìm một món; chưa tìm theo số tiền, chỉ xếp được theo cột **Tổng**.

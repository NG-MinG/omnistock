# Phần 45: Đơn vị giao hàng ngoài, đối soát tiền thu hộ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAY-7](../specs/PAY-7-don-vi-giao-hang.md) · **Cách dùng:** [hướng dẫn 21](../huong-dan/21-don-vi-giao-hang.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
1. Đơn Facebook 100.000 ₫ ghi "Giao Nhanh thu hộ", mã GN0001 → bill đủ tiền, két không đổi, Giao Nhanh nợ 100.000 ₫.
2. Dán mã, đối soát, nhận 75.000 ₫ → họ giữ lại 25.000 ₫ (25%), không ai còn giữ tiền.
3. Đơn web 115.000 ₫ gồm 15.000 ₫ phí giao, giao cho Giao Nhanh, bấm **Đã giao** → đơn xong, sổ ghi họ nợ 115.000 ₫, trong cùng một transaction.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1, AC5–AC10 | `CourierIT`, 9 ca, gồm hai người cùng ghi một mã, số câu lệnh không tăng theo số đơn | Đạt, 9/9 |
| AC2–AC4, AC11 | `WebShopIT`, 2 ca mới | Đạt |
| AC9, sổ của sàn vẫn đúng | Các ca đối soát sàn có từ trước | Đạt, không phải sửa ca nào |
| Luồng trên trình duyệt | `e2e/courier.spec.ts`, máy tính và điện thoại | Đạt, 4/4 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`, ba cỡ | Đạt |

## Lỗi tìm được khi xem ảnh, đã sửa
- Tên đơn vị dài đè lên cột ngày ở bảng đã đối soát.
- Mã vận đơn bị cắt trên điện thoại khi có nhãn số ngày.
- Ô tìm bị nút **Thêm đơn vị** ép hẹp trên điện thoại; nút đã đưa lên đầu trang.

## Chưa có
- Nối với hãng giao hàng để tạo vận đơn, theo dõi, lấy phí: cần tài khoản đối tác.
- Đọc tệp đối soát của hãng; chưa thử với tệp thật nào.
- Tách phí từng đơn, từng loại.
- Căn cứ và văn bản xin đồng ý khi đưa tên, địa chỉ người nhận cho hãng: **chưa xác minh**, hỏi luật sư.

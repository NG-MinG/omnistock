# Rà soát vận hành: quán đông, ít người, đại lý triển khai

> **31/12/2026:** đợt rà soát này đo ở luồng quán ăn đã bỏ ([ADR-0015](adr/0015-chi-ban-le-da-kenh.md)). Số lần bấm ở mục bàn, bếp không còn áp dụng; cần đo lại ở Quầy và đơn đa kênh.

Rà ngày 25/12/2026 bằng cách đọc mã và đi lại từng luồng. **Chưa ngồi quan sát ở quán thật**, nên thứ tự ưu tiên là phán đoán, cần sửa lại sau khi chạy thử.

## Ba kết luận

1. **Luồng bán đòi nhiều lần bấm hơn cần thiết.** Kiểm soát vốn làm cho quán có quản lý, bếp, phục vụ riêng, nhưng đang là mặc định cho cả quán một người.
2. **Hồ sơ mỏng.** Khách, nhà cung cấp, cửa hàng, đại lý mới có tên và số điện thoại; không đủ để xuất hóa đơn, đòi nợ hay ký hợp đồng.
3. **Đại lý mở được quán nhưng không triển khai được.** Mở xong là hết việc trong phần mềm; thực đơn, bàn, thiết lập phải làm tay lại từ đầu ở từng quán.

## 1. Quán đông, ít người

Đếm cho một bàn gọi 5 món trong một lượt, từ lúc bếp nhận tới lúc bàn trống:

| Việc | Trước | Sau | Cách làm |
|---|---|---|---|
| Bếp nhận và báo xong | 10 lần bấm (2 mỗi món) | 2; hoặc 1 nếu tắt bước "Bắt đầu nấu" | Một lượt gọi là một phiếu, bấm cho cả phiếu |
| Ghi đã mang ra | 1, bắt buộc | 0 | Tắt mặc định, quán cần thì bật |
| Đóng bàn sau khi thu | 1 | 0 | Thu đủ thì tự đóng |
| Chỉnh các mức cho hợp quán | Tìm trong 12 phần | Trả lời vài câu, xem rồi áp | Trợ lý ở Thiết lập ([TEN-16](specs/TEN-16-tro-ly-dung-quan.md)) |

Đặc tả: [TEN-12](specs/TEN-12-nhip-lam-viec.md).

**Cố ý không nới:** người xin vẫn không tự duyệt; đếm két vẫn không thấy số máy; không có nút "duyệt tất cả", vì bấm một phát cho mười yêu cầu thì không còn là duyệt. Quán vắng quản lý dùng "Hủy trước, duyệt sau", có trần số tiền và số lần.

## 2. Hồ sơ còn thiếu

| Hồ sơ | Đang có | Cần thêm | Để làm gì |
|---|---|---|---|
| Khách | Tên, điện thoại, mức nợ, nhóm giá | Email, sinh nhật, địa chỉ, ghi chú; tên đơn vị, mã số thuế, địa chỉ xuất hóa đơn | Giao hàng, đòi nợ, chuẩn bị hóa đơn |
| Nhà cung cấp | Tên, điện thoại, hạn trả | Mã số thuế, địa chỉ, người liên hệ, email, ghi chú | Đối chiếu công nợ, đặt hàng |
| Cửa hàng | Tên, địa chỉ, điện thoại | Dòng cuối phiếu: Wi-Fi, giờ mở cửa, lời cảm ơn | Khách khỏi hỏi |
| Nhân viên | Tên, email, ảnh | Điện thoại, ngày vào làm, ghi chú | Gọi khi thiếu người |
| Quán, đại lý | Tên, mã số thuế, email chủ | Người liên hệ, điện thoại, địa chỉ | Đại lý và Omnistock liên hệ, chăm sóc |

Đặc tả: [TEN-13](specs/TEN-13-ho-so-day-du.md). Dữ liệu cá nhân mới phải mất theo khi khách yêu cầu xóa.

## 3. Đại lý triển khai

| Thiếu | Làm |
|---|---|
| Không biết còn việc gì trước khi quán bán được | Danh sách việc mở quán, máy tự đánh dấu việc đã xong |
| Mỗi quán nhập lại từ đầu | Mẫu quán theo ngành: nhóm món, bàn, mẫu thiết lập |
| Không có chỗ ghi đã hẹn gì với quán | Ghi chú chăm sóc của đại lý ở từng quán |

Đặc tả: [PAR-4](specs/PAR-4-trien-khai-quan.md).

## 4. Đã biết, chưa làm

- **Chờ quyết định hoặc bên ngoài:** nhận chuyển khoản tự động, hóa đơn điện tử, in phiếu bếp và bán khi mất mạng (cần máy thật), nối thẳng sàn.
- In phiếu bếp là chỗ quán đông cần nhất trong nhóm này: quán Việt quen kẹp phiếu giấy hơn nhìn màn hình. Nên là việc đầu tiên khi có máy POS để thử.
- Số khách mỗi bàn và doanh thu mỗi khách: ghi thêm một mục lúc đông mà chưa có báo cáo dùng tới, làm cùng báo cáo đó.
- Chấm công, xếp ca, tính lương: chưa có yêu cầu trong tài liệu 01.

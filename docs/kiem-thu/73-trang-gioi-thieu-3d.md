# 73. Trang giới thiệu mới, có phòng trưng bày 3D

**Ngày thử:** 28/12/2026, máy dev (M4 Pro), bản đóng gói thật · **Thiết kế:** [kế hoạch](../thiet-ke/ke-hoach-trang-gioi-thieu.md) · **Cách dựng:** [ADR-0013](../adr/0013-xuong-dung-phim.md) · **Kết luận: đạt trên máy dev, chưa thử trên điện thoại thật**

## Đã thử

| Việc | Kết quả |
|---|---|
| Trang chủ trên điện thoại, 4G chậm | Hiện nội dung chính sau 0,6 giây, gần như không xê dịch bố cục (0,002), 271 KB |
| Cuộn hết bảy phòng 3D, 1440 px | 59 hình/giây, 4 khung chậm hơn 50 ms, tệ nhất 83 ms; tải tổng 9,5 MB (màn hình nét gấp đôi) |
| Cuộn hết bảy phòng 3D, 390 px, CPU chậm 4 lần | 60 hình/giây, khung tệ nhất 33 ms; tải tổng 7,0 MB. Card đồ họa vẫn là của máy dev |
| Chọn nghề ở thanh dưới, nút dừng, kiểm axe ở từng nghề, 1440 và 390 | Tới đúng phòng, dừng được, không lỗi tương phản ở chữ HTML |
| Tắt chuyển động, mạng chậm | Không tải 3D hay phim, đủ ảnh và chữ. Đã sửa: tên nghề đè lên máy sấy, quai túi |
| Tắt JavaScript | Đọc và liên hệ được |
| Tên nghề trắng trên tường 3D (quán ăn, salon) | So với tường ngay cạnh: thấp nhất 3,1 lần (chữ lớn cần 3) |
| Chuyển nghề, xem 16 khung liên tiếp ở 1440 và 390 | Đèn tắt rồi nắng quét vào, chữ hai nghề không chồng nhau. Đã sửa: chữ bị xô nghiêng lúc trồi lên |
| Phần kênh bán ở 1440×900, 1920×1080, 1280×640, 1920×800 | Đã sửa: tiêu đề đè lên hộp trắng, dòng "Sắp có" chìm trên cuộn bill |
| Ảnh tĩnh đầu trang, ảnh chia sẻ | Đã sửa: màn hình máy tính tiền bị lóa nửa dưới |
| Soi gần món hàng ở màn hình nét gấp đôi, cả bảy phòng | Đã sửa theo góp ý: chất lỏng co thành cục hở khỏi thành ly; viền màn hình loang trắng. Sửa thêm: vệt chấm đen như xước ở đường nối ảnh dán, mép chữ răng cưa |
| Trang hướng dẫn với menu nổi | Không che tiêu đề, 28 kiểm thử vẫn đạt |
| "Một ngày bán hàng" thay lưới "Đã có gì", xem từng khung khi cuộn ở 1440, 1000, 390 | Màn hình đứng yên và đổi đúng lời. Đã sửa: hai màn trắng dính nhau lúc chuyển, ảnh gọi món bị cuộn lệch |
| Menu ở 1440, 1060, 1000, 390, 360 | Đã sửa: "Cho ai" chỉ về đầu trang; chữ gãy hai dòng ở 1000 px; màn hẹp không có menu |
| Form đăng ký: số thiếu, số +84, ghi chú có thẻ HTML, bấm sửa lại | Soạn đúng tin, giữ thứ đã gõ, không gửi yêu cầu nào đi. Đã sửa: cú bấm đầu bị trượt vì dòng báo lỗi đẩy nút |
| Đổi sang chữ thanh, bỏ các dòng chú thích, xem lại từng phần ở 1440 và 390 | Đã sửa: tên nghề trên tường lệch trái, khoanh đỏ chạm số bên cạnh, cảnh 3D không chạy vì còn đòi dòng "Số liệu là ví dụ" |
| Chữ trên màn hình, tờ bill, phim và ảnh chia sẻ | Đổi sang cùng font với trang theo góp ý; xem lại ở cảnh 3D và ảnh tĩnh |
| Chồng thẻ hướng dẫn ở bản đóng gói | Đã sửa: CSP chặn thuộc tính `style` nên thẻ mất thứ tự |

Kết quả: `pnpm --filter @omnistock/landing e2e` 34/34.

## Còn lại
- Người dùng đã cho bỏ dòng ghi "số liệu là ví dụ"; bản chốt ngày vẫn mang nhãn "Sắp có" vì chưa làm.
- **Chưa có số điện thoại, Zalo, email của Omnistock**: chưa có thì trang ẩn hẳn mục liên hệ. Nút gọi, Zalo, email mới thử với địa chỉ giả.
- Trang quyền riêng tư cần luật sư đọc. Lưu đăng ký vào hệ thống: [phần 75](75-dang-ky-thi-diem.md).
- Thử trên điện thoại Android tầm trung và iPhone thật, nhất là Safari.
- Lượng tải khi xem hết trang tăng so với bản trước (5,3 lên 7,0 MB ở 390 px) vì mỗi phòng có thêm lớp ánh sáng tối và hình chi tiết hơn; nặng nhất là tô bún (2,1 MB chưa nén).
- Máy chủ phải trả từng đoạn cho phim và nén tệp `.bin` ([10-devops](../10-devops.md)).
- Ảnh là hình dựng; có quán thật thì thay bằng ảnh chụp ở đó.

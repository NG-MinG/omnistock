# 13. Đề xuất: để chủ quán tự chỉnh được nhiều nhất

> **Viết ngày 29/12/2026**, trả lời yêu cầu: thêm chức năng quản trị để cấu hình quán tốt nhất lúc triển khai, cho người dùng tùy chỉnh cao nhất. Đây là **đề xuất**; đợt 1 đã làm, đợt 2 và 3 chưa. Việc chạm tiền, quyền, dữ liệu phải có đặc tả duyệt trước.

## 1. Đang có gì

Chủ quán đã tự chỉnh được khá nhiều, nhưng nằm rải ở nhiều nơi:

| Chỉnh | Nằm ở |
|---|---|
| 99 mức nghiệp vụ, gồm bật tắt 13 phần, giờ chốt ngày, lý do riêng, mức giảm giá, phí dịch vụ, làm tròn | Thiết lập |
| Vai trò riêng, bật tắt từng việc | Nhân viên |
| Bố cục phiếu in, chữ và biến | Phiếu in |
| Công thức tích điểm, voucher, giá theo lịch, giá theo nhóm | Ưu đãi |
| Giờ nhận đơn, khu vực giao, phí giao | Đơn web |
| Khu chế biến, bàn, phụ thu, giá giờ | Bàn |

## 2. Thiếu gì
Danh sách lúc viết; các dòng 1–4 đã có từ đợt 1.

Đã đối chiếu với code, không đoán:

1. **Không có đường dẫn cho người mới.** Đại lý có danh sách "Việc mở quán", chủ quán thì không. Vào quán mới phải tự biết cần đặt gì, ở màn nào.
2. **Mở thêm chi nhánh phải đặt lại từng thứ.** Mức riêng, phí dịch vụ, mức giảm giá, làm tròn, đơn web đều theo cửa hàng, không chép sang được.
3. **Đặt sai thì không quay lại được.** Nhật ký cho biết đã đổi gì, nhưng phải gõ lại bằng tay.
4. **Ô tìm ở Thiết lập chỉ thấy thứ nằm trong Thiết lập.** Tìm "phí giao" hay "mẫu in" không ra.
5. **Trang khách của quán nào cũng giống nhau**, chỉ khác logo và tên.
6. **Một khung giờ cho mọi ngày.** Không đặt được cuối tuần mở muộn hay nghỉ Tết.
7. **Bếp báo chậm cố định ở 10 và 20 phút.** Quán trà sữa và quán lẩu không thể chung một mốc.
8. **Không có trường tự thêm** cho khách, món hay đơn (biển số xe, số đo, dị ứng).
9. **Màn mở đầu và thứ tự menu** theo ngành và vai trò, quán không đổi được.
10. **Duyệt chỉ có một nấc.** Không đặt được "giảm trên 500.000 ₫ thì phải chủ quán".

## 3. Đề xuất, theo thứ tự nên làm

### Đợt 1: dựng quán nhanh, sửa sai được
Dùng ngay ở mọi quán, và đợt sau đều dựa vào đây. **Đã làm 29/12/2026** ([kết quả thử](kiem-thu/82-cau-hinh-quan.md)); hai phần mức Đỏ chờ người đọc từng dòng.

| Mã | Chức năng | Chủ quán được gì | Mức |
|---|---|---|---|
| [TEN-15](specs/TEN-15-trung-tam-cau-hinh.md) | **Trung tâm cấu hình**: một trang gom mọi thứ chỉnh được, tìm một ô ra hết, mở thẳng đúng chỗ | Khỏi nhớ thứ gì nằm ở màn nào | Xanh |
| [TEN-16](specs/TEN-16-tro-ly-dung-quan.md) | **Trợ lý dựng quán**: vài câu hỏi rồi điền sẵn bản nháp; danh sách việc còn thiếu, máy tự đánh dấu | Quán mới biết làm gì tiếp, không cần đại lý ngồi cạnh | Vàng |
| [TEN-17](specs/TEN-17-chep-cau-hinh.md) | **Chép cấu hình giữa cửa hàng**: chọn phần cần chép, xem trước chỗ khác nhau, rồi mới áp | Mở chi nhánh không phải gõ lại | Đỏ |
| [TEN-18](specs/TEN-18-lich-su-cau-hinh.md) | **Lịch sử cấu hình và quay lại**: xem từng lần đổi, trả về bản trước bằng một lần đổi mới | Dám thử vì sai thì quay lại được | Đỏ |

### Đợt 2: quán mang dáng riêng

| Mã | Chức năng | Chủ quán được gì | Mức |
|---|---|---|---|
| TEN-19 | **Giờ mở cửa và ngày nghỉ**: một lịch theo thứ, có ngày đặc biệt, dùng chung cho đơn web, đặt bàn, QR | Đặt Tết một lần, mọi nơi theo | Vàng |
| TEN-20 | **Nhận diện trang khách**: màu, ảnh bìa, lời chào, thứ tự nhóm, xem trước trên điện thoại; tự chặn màu khó đọc | Khách thấy đúng quán mình | Vàng |
| DIN-8 | **Màn bếp theo quán**: mốc phút báo chậm theo khu, tiếng báo, gom theo bàn hay theo món | Báo chậm đúng nhịp từng quán | Xanh |
| TEN-21 | **Màn làm việc**: màn mở đầu theo vai trò, thứ tự menu, món ghim ở quầy | Mỗi người vào thẳng việc của mình | Xanh |

### Đợt 3: luật riêng của quán

| Mã | Chức năng | Chủ quán được gì | Mức |
|---|---|---|---|
| TEN-22 | **Duyệt theo mức tiền**: giảm giá, hủy, trả hàng, chi tiền; mỗi mức ai được duyệt | Quản lý xử lý việc nhỏ, chủ chỉ xem việc lớn | Đỏ |
| TEN-23 | **Trường tự thêm** cho khách, món, đơn; chọn nơi hiện và có in ra không | Hợp ngành mà không chờ Omnistock thêm | Đỏ (dữ liệu cá nhân) |
| RPT-9 | **Báo cáo tự chọn**: chọn cột, lưu bộ lọc, ghim số ở màn Trong ngày | Mở ra thấy đúng số mình hỏi | Vàng |
| TEN-24 | **Thiết lập theo lịch**: ví dụ cuối tuần tự bật "lượt nào cũng chờ nhân viên" | Khỏi nhớ bật tắt | Đỏ |

## 4. Chưa làm được vì chờ bên ngoài

- Cách trả tiền tự đặt (chuyển khoản, ví, thẻ): chờ chọn đơn vị xác nhận (P0-13).
- Thuế suất theo món: chờ kế toán (L3–L6).
- Chọn ai nhận tin nào qua Zalo, email: chờ kênh gửi tin (P0-16).

## 5. Tùy chỉnh cao nhất vẫn có ranh giới

Không đưa vào danh sách, dù có thể có người hỏi:
- Tắt nhật ký, đếm két mù, hay luật người xin không tự duyệt.
- Ẩn đơn, sửa ngày bán, hay báo cáo doanh thu riêng.
- Công thức gõ tay kiểu bảng tính, tự vẽ trạng thái đơn: sai thì lệch tiền mà không ai giải thích được.

Mỗi thứ thêm vào phải có mặc định chạy được ngay. Chủ quán không mở phần cấu hình vẫn bán được hàng.

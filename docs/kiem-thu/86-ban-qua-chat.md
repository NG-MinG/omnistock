# 86. Bán qua Facebook, Zalo khi chưa nối API

**Ngày thử:** 31/12/2026, máy dev, PostgreSQL thật bằng role ứng dụng · **Đặc tả:** [CHN-9](../specs/CHN-9-ban-qua-chat.md) · **Kết luận: đạt trên máy dev; CHƯA thử trong Facebook, Zalo thật; chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Cửa hàng chép đường dẫn theo nơi đăng, theo món → Facebook, Zalo đọc thẻ xem trước → khách mở, thấy đúng món, đúng giá → đặt hàng hoặc gửi yêu cầu hẹn → đơn mang kênh nơi đăng. Khách chốt trong tin nhắn → nhân viên nhập đơn → chép tin trả lời.

## Máy chủ

| Việc | Kết quả |
|---|---|
| Đường dẫn Facebook, Zalo, không nêu kênh, kênh lạ; món không bán ở kênh (AC1, AC2) | Đúng giá và kênh; Web; 400; 409 |
| Thẻ xem trước: cửa hàng, món, mã sai, quán khóa (AC3) | Tên, giá theo kênh, ảnh; 302 về trang đặt hàng |
| Tên có `<script>`, dấu nháy, `%`; mô tả dài, có emoji (AC4) | Hiện là chữ; cắt đúng ký tự |
| Nhân viên nhập đơn giao, gửi lại, gửi khác nội dung (AC5) | Một đơn bán, kho trừ một lần; 409 |
| Hàng cân nhập từ tin nhắn | Đúng tiền theo cân, kho trừ đúng khối lượng |
| Đơn hẹn giờ; giờ đã qua, quá 30 ngày (AC6) | Chờ, chưa lập đơn bán; 400 |
| Bếp, kho, tài xế; cửa hàng, quán khác; gửi thêm giá, tổng (AC7) | 403; 404; không có tác dụng |
| Khách xem "Đơn của tôi" (AC8) | Không thấy đơn nhân viên nhập |
| Giá sỉ | Chỉ đơn nhân viên nhập có; khách trả đúng giá đang hiện |
| Hẹn dịch vụ: chưa bật, không phải dịch vụ, sai giờ, gửi lại, quá số lần (AC9, AC10) | Đúng mã lỗi; một yêu cầu |
| Yêu cầu chưa trả lời, người làm bận, nhận, từ chối, khách hủy, hết hạn giữ thông tin (AC11–AC13) | Không chiếm chỗ; 409 và vẫn chờ; khách thấy kết quả; tên, ghi chú bị xóa |
| Chép, khôi phục cấu hình (AC14) | Không tự bật nhận hẹn |

## Trình duyệt

| Việc, máy tính và điện thoại | Kết quả |
|---|---|
| Chọn Facebook, món, chép; mở đường dẫn có `fbclid`; đặt | Mở đúng món, giá Facebook, đơn kênh Facebook |
| Món trong bài đăng cũ đã hết | Vào được trang, có câu mời xem thứ khác |
| Nhập đơn Zalo, thiếu người nhận, bấm đúp nút lưu, chép tin | Báo đúng chỗ; một đơn; tin đúng món, phí, tổng |
| Khách hẹn từ đường dẫn Zalo; tiệm nhận một lần, từ chối một lần | Khách thấy đúng từng kết quả |

Số liệu: 131 test nhanh và 1.085 test trên PostgreSQL thật; 415 unit test của web; cả bộ trình duyệt 422 bài đạt, 12 bài bỏ qua; chụp thử 740 màn, không lỗi axe, không kéo ngang, 10 màn bỏ qua; quét khóa bị lộ và cấu hình hạ tầng: không thấy lỗi mức cao. Chưa quét lại image.

## Lỗi tìm ra khi thử, đã sửa
- Hai dòng cùng một hàng có giá sỉ đặt qua đường dẫn Facebook: máy chủ tính giá sỉ, trang hiện giá thường, khách không gửi được đơn. Nay khách tự đặt luôn theo giá đang hiện.
- Khách bấm gửi khi chưa chọn dịch vụ: danh sách dài che mất câu báo. Nay câu báo nằm ngay dưới tên phần và trang cuộn tới đó.
- Điện thoại: giỏ của đơn nhập tay bị kéo ngang khi địa chỉ dài; tên trang "Đơn web" bị bóp còn hai chữ. Đã sửa.
- Sau khi nhập đủ người nhận, câu báo thiếu vẫn còn. Đã bỏ.

## Chưa thử, chưa làm
- **Chưa dán đường dẫn vào Facebook, Zalo thật:** chưa biết thẻ hiện ra sao, họ lưu bản cũ bao lâu, trang chạy thế nào trong trình duyệt của ứng dụng đó.
- Chưa thử trên máy chủ thật, điện thoại thật, Safari, Firefox.
- Chưa đọc, chưa tự gửi tin nhắn: cần nối Meta, Zalo (CHN-5, CHN-6).
- Chưa ghi nhận khách chuyển khoản trước (PAY-2 đang gác).
- 60 phút điền sẵn cho một lần hẹn là giả định.
- `pnpm lint` còn đỏ vì hai lỗi thứ tự `import` có sẵn ở `apps/landing`, không thuộc phần này.

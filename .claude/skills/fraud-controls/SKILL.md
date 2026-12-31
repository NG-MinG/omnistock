---
name: fraud-controls
description: Kiểm soát chống gian lận nội bộ, lạm dụng và phá hoại trong Omnistock. Dùng khi làm hủy đơn, hủy hàng, hoàn tiền, giảm giá, sửa giá, đóng ca, điều chỉnh kho, in lại bill, voucher, tích điểm, hoa hồng partner, đổi tài khoản nhận tiền, xuất dữ liệu, phân quyền, nhật ký, luật cảnh báo, hoặc gọi món qua QR.
---

# Chống gian lận

Danh mục hành vi F-xx và luật R-xx: `docs/03-chong-gian-lan-pha-hoai.md`.

Với mỗi thao tác nhạy cảm, trả lời đủ năm câu trong đặc tả:
1. **Ai** được làm, giới hạn số tiền bao nhiêu, ở cửa hàng nào?
2. **Ai duyệt?** Không được là người làm. Kiểm ở server, không chỉ ẩn nút.
3. **Ghi gì?** Người, thiết bị, thời điểm, trước/sau, lý do, người duyệt. Ghi nhật ký trong **cùng transaction**.
4. **Phát hiện thế nào** nếu bị lách? Dùng nguồn độc lập: ngân hàng, kiểm kê.
5. **Báo nhầm thì sao?** Quán vẫn phải bán được lúc đông.

## Quy tắc
- Không có chức năng xóa đơn, ẩn đơn, sửa ngày bán, hay báo cáo doanh thu "riêng". Nếu được yêu cầu thì từ chối và dẫn F-30.
- Đếm ca: API không trả số hệ thống trước khi nhận số đếm.
- Duyệt chỉ dùng được một lần, gắn với đúng thao tác, số tiền, và hết hạn sau vài phút.
- Đổi tài khoản nhận tiền: xác thực lại, chờ 24 giờ, báo mọi chủ sở hữu.
- Bảng nhật ký: chỉ `INSERT` và `SELECT`. Không ghi mật khẩu, OTP, token, số thẻ.
- Luật cảnh báo mới chạy ngầm trước, có ngưỡng cấu hình, giải thích được bằng một câu.
- Cảnh báo nêu sự việc, không gọi ai là gian lận. Không tự khóa nhân viên hay khách chỉ vì điểm số.
- Không chia sẻ dữ liệu khách hay danh sách đen giữa các tenant.

## Test
Tự duyệt cho mình → từ chối · dùng lại mã duyệt → từ chối · gọi thẳng API vượt hạn mức → từ chối · thao tác thất bại thì không có nhật ký "thành công" · mỗi luật có ca kích hoạt và ca bình thường không kích hoạt.

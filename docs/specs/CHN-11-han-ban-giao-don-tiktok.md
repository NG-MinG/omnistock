# CHN-11: Theo dõi hạn bàn giao đơn TikTok Shop

**Trạng thái:** Đã duyệt theo yêu cầu trực tiếp của chủ dự án · **Mức rủi ro:** Vàng · **Người duyệt:** Chủ dự án

## Vấn đề

Đơn TikTok Shop có hạn bàn giao riêng. Danh sách đơn hiện tại theo dõi việc giao đơn của cửa hàng, chưa xếp đơn sàn theo hạn chính sách; người bán có thể bỏ lỡ hạn và bị sàn hủy đơn.

## Phạm vi

**Làm:** tính và lưu hạn bàn giao của đơn TikTok đã nhập từ file; hiển thị sắp đến hạn, quá hạn và theo thời gian còn lại.

**Không làm:** tự đổi trạng thái trên TikTok Shop; tự hủy đơn; gửi thông báo ra sàn; tính NFR/SFCR; áp dụng cho Shopee khi chưa có chính sách đã xác minh.

## Luồng chính

1. Khi đọc đơn TikTok, lấy thời điểm đặt/ghi nhận trong file và tính hạn theo múi giờ `Asia/Ho_Chi_Minh`.
2. Đơn trước hoặc đúng 14:00 có hạn cuối ngày đó; đơn sau 14:00 có hạn cuối ngày làm việc kế tiếp.
3. Trang Hạn bàn giao xếp theo hạn gần nhất; đơn quá hạn được đánh dấu rõ.
4. Khi trạng thái đơn đã giao/hủy/trả, đơn không còn trong danh sách cần bàn giao.
5. Người dùng vẫn phải thao tác bàn giao trên Seller Center và cập nhật/nhập trạng thái như luồng hiện có.

## Tiêu chí chấp nhận

- AC1. Đơn lúc 13:59 có hạn 23:59 cùng ngày tại Việt Nam.
- AC2. Đơn lúc 14:01 có hạn 23:59 ngày làm việc kế tiếp.
- AC3. Đơn đổi ngày do múi giờ UTC vẫn ra đúng ngày giờ Việt Nam.
- AC4. Thứ tự danh sách tăng theo hạn; đơn quá hạn hiển thị quá hạn và số giờ/ngày trễ.
- AC5. Đơn hủy, trả hoặc đã bàn giao không được hiển thị là cần bàn giao.
- AC6. File đơn nhập lại không tạo thêm mục hạn bàn giao.
- AC7. Đơn và hạn bàn giao chỉ hiển thị trong đúng tenant/cửa hàng theo quyền hiện có.

## Ca lỗi

Ngày/giờ thiếu hoặc không đọc được; trạng thái file lạ; nhập lại đơn; đơn đổi trạng thái sau lần nhập; đồng hồ máy người dùng lệch; ngày cuối tuần/ngày nghỉ.

## Lạm dụng

- **Nhân viên:** sửa giờ máy để che đơn trễ; tính hạn ở máy chủ dựa thời điểm trong file, lưu nguồn và hiển thị dữ liệu thiếu rõ ràng.
- **Khách:** không có API khách cho chức năng này.
- **Partner:** chỉ xem tiến độ hỗ trợ đã được cấp quyền, không xem chi tiết đơn.
- **Tenant khác:** không truy cập đơn hoặc hạn bàn giao của tenant khác.

## Dữ liệu và API

Ưu tiên tính hạn từ `channel_ordered_at` hiện có và lưu/derive `handover_due_at` trong `Asia/Ho_Chi_Minh`; nếu lưu thêm cột thì migration phải tương thích đơn cũ. Chỉ áp dụng `TIKTOK_SHOP`. Không lưu dữ liệu cá nhân mới.

## Phát hành

Chỉ bật sau khi kiểm chứng quy tắc với Seller Center thật. Theo dõi tỷ lệ đơn thiếu ngày, số đơn quá hạn và chênh lệch giữa hạn tính được với Seller Center.

## Câu hỏi còn mở

- Giả định cho MVP: “ngày làm việc” là thứ Hai đến thứ Sáu; chưa loại ngày lễ Việt Nam vì báo cáo không nêu lịch nghỉ và nguồn chính sách được ghi là thứ cấp.
- Thời hạn 23:59 là cách diễn giải cụ thể của “bàn giao trong ngày”; cần đối chiếu Seller Center thật trước khi bật mặc định.

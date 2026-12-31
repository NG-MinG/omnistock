# CHN-12: Xuất số tồn có thể bán theo từng kênh

**Trạng thái:** Đã duyệt theo yêu cầu trực tiếp của chủ dự án · **Mức rủi ro:** Đỏ · **Người duyệt:** Chủ dự án

## Vấn đề

Người bán phải cập nhật lượng tồn trên từng kênh. Nếu chỉ xuất tồn vật lý, hàng đang giữ cho đơn, lượng Flash Sale hoặc vùng đệm có thể bị bán trùng trên kênh khác.

## Phạm vi

**Làm:** xem trước và tải CSV tồn có thể bán cho Shopee hoặc TikTok Shop; dùng ghép SKU hiện có; trừ đơn đang giữ, phần giữ Flash Sale cho kênh khác và vùng đệm; không cho xuất số âm.

**Không làm:** gọi API sàn; tự cập nhật Seller Center; cập nhật giá; tự ghép SKU bằng tên gần giống; hỗ trợ sàn khác trong đợt này.

## Luồng chính

1. Người có quyền chọn cửa hàng và Shopee hoặc TikTok Shop.
2. Hệ thống hiển thị số tồn vật lý, đơn đang giữ, Flash Sale đang giữ, vùng đệm và số cuối sẽ xuất.
3. Công thức: `max(0, tồn vật lý - đơn đang giữ - Flash Sale dành cho kênh khác - vùng đệm của kênh)`; lượng Flash Sale của chính kênh được cộng lại.
4. SKU chưa ghép, ngừng bán hoặc không thuộc kênh được đưa vào danh sách cần xử lý, không xuất trong file.
5. Người dùng tải CSV UTF-8; Omnistock không gửi file hoặc dữ liệu lên sàn.

## Tiêu chí chấp nhận

- AC1. Tồn 20, đơn đang giữ 2, Flash Sale dành cho kênh khác 3, vùng đệm 1 → xuất 14.
- AC2. Công thức cho kết quả âm → xuất 0, không bao giờ xuất số âm.
- AC3. Lượng Flash Sale cho chính kênh được cộng lại đúng một lần.
- AC4. Mã SKU sàn xuất đúng ghép đã lưu; không ghép tự động theo tên gần giống.
- AC5. Mã hàng chưa ghép được báo trong màn xem trước, không xuất dòng giả.
- AC6. CSV mở được bằng Excel, giữ mã SKU là chữ và không biến mã dài thành số khoa học.
- AC7. Tenant/cửa hàng khác và người thiếu quyền không xem hoặc tải được số tồn.
- AC8. Tải lại file không thay đổi tồn, lượng giữ, đơn hay nhật ký kho.

## Ca lỗi

Không có SKU đã ghép; SKU bị sửa trong lúc xem trước; tồn thay đổi trước khi tải; CSV rỗng; tên sản phẩm có ký tự công thức; mất mạng khi tải.

## Lạm dụng

- **Nhân viên:** tải tồn của cửa hàng không phụ trách; áp quyền hiện có và kiểm tra quyền tại API lúc tạo file.
- **Khách:** không có API khách cho chức năng này.
- **Partner:** không được xem số tồn chi tiết của cửa hàng.
- **Tenant khác:** RLS và khóa ngoại ghép chặn đọc chéo tenant.
- Ô CSV bắt đầu bằng `=`, `+`, `-`, `@` phải được escape để Excel không chạy công thức.

## Dữ liệu và API

Tận dụng mapping SKU theo kênh hiện có. Cấu hình vùng đệm theo cửa hàng và kênh, số nguyên không âm; máy chủ tính kết quả từ tồn và lượng giữ mới nhất. API chỉ đọc, phân trang hoặc giới hạn số dòng, trả header và dòng CSV; không thêm ghi sổ kho.

## Dữ liệu cá nhân và pháp lý

Không có dữ liệu cá nhân trong file. Chỉ xuất SKU, tên hàng và lượng.

## Phát hành

Migration thêm cấu hình vùng đệm, mặc định 1 đơn vị theo tài liệu tích hợp kênh; cho phép chủ/quản lý đổi. Theo dõi số SKU bị bỏ vì chưa ghép và số dòng xuất bằng 0.

## Câu hỏi còn mở

- Giả định: vùng đệm mặc định 1 đơn vị cho mọi SKU/kênh; báo cáo và tài liệu tích hợp hiện không định nghĩa mức theo SKU.
- Giả định: file CSV là file nguồn để người dùng tải lên Seller Center, không yêu cầu đúng một mẫu nhập cụ thể của từng sàn vì chưa có file mẫu thật để xác minh.

# ADR-0009: Neo nhật ký bằng tệp có khóa COMPLIANCE

**Trạng thái:** Đã chốt 24/12/2026, theo ủy quyền của chủ dự án.

**Bối cảnh.** Chuỗi băm trong database không chống được người có toàn quyền database. Cần một bằng chứng nằm ngoài tầm tay của họ.

**Quyết định**

| Phần | Chọn | Vì sao |
|---|---|---|
| Nơi giữ | Kho chuẩn S3 có Object Lock, tài khoản riêng | Dùng lại AWS SDK đã có; đổi nhà cung cấp chỉ đổi cấu hình |
| Kiểu khóa | COMPLIANCE, 400 ngày | Kiểu GOVERNANCE cho chủ tài khoản kho xóa được |
| Neo gì | Mã quán, số dòng cuối, băm | Đủ để phát hiện, không đưa dữ liệu quán ra ngoài |
| Đối chiếu | Chương trình riêng, tự tính lại băm | Hàm trong database cũng bị sửa được |

**Không chọn**

| | Lý do |
|---|---|
| Gửi băm qua email hoặc tin nhắn | Xóa được, khó đối chiếu bằng máy |
| Blockchain công khai, dịch vụ đóng dấu thời gian | Thêm bên thứ ba và chi phí; xem lại nếu cần bằng chứng trước tòa |
| Neo sau từng dòng | Gọi mạng theo từng thao tác bán hàng |

**Hệ quả**
- Đặt nhầm hạn thì tệp vẫn nằm đó tới hết hạn, không ai xóa được, và vẫn tính tiền lưu trữ.
- Thêm một kho phải có trước khi ứng dụng khởi động.
- Nhà cung cấp ở Việt Nam có hỗ trợ kiểu COMPLIANCE hay không: **chưa xác minh**.

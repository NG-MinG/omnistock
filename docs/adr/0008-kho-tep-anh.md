# ADR-0008: Kho tệp cho ảnh

**Trạng thái:** Đã chốt 23/12/2026, theo ủy quyền của chủ dự án.

**Bối cảnh.** Ảnh món là tính năng đầu tiên cần lưu tệp. Ảnh phải hiện được trên điện thoại khách không đăng nhập, dữ liệu đặt tại Việt Nam, và chưa chọn nhà cung cấp.

**Quyết định**

| Phần | Chọn | Vì sao |
|---|---|---|
| Nơi lưu | Kho chuẩn S3, đọc ghi qua AWS SDK v2 | Đổi nhà cung cấp chỉ đổi cấu hình |
| Máy dev và test | Versity S3 Gateway trong Docker | Nhẹ (39 MB), giấy phép Apache 2.0, chạy đúng giao thức S3 |
| Đường đọc | API đọc từ kho rồi trả, cùng tên miền | Kho không phải mở công khai, CSP không phải thêm tên miền; sau này đặt CDN phía trước mà không đổi đường dẫn |
| Tên tệp | Tính từ mã quán và nội dung | Gửi lại không trùng, không ghi đè được, giữ cache vĩnh viễn |
| Xử lý ảnh | ImageIO có sẵn trong JDK, chỉ JPEG | Không thêm thư viện giải mã |

**Không chọn**

| | Lý do |
|---|---|
| Lưu ảnh trong PostgreSQL | Sao lưu phình to, chiếm kết nối database để trả ảnh |
| Thư mục trên máy chủ | Không chạy được hai máy ứng dụng |
| Đường dẫn ký ngắn hạn | Đổi liên tục nên trình duyệt không giữ được; để dành cho tài liệu nhạy cảm |
| MinIO | Không còn image nào trên Docker Hub khi kiểm tra ngày 23/12/2026 |

**Hệ quả**
- Mỗi lượt xem ảnh chưa có trong trình duyệt đi qua API. Đủ cho thí điểm; khi nhiều quán thì thêm CDN.
- Sao lưu database không gồm ảnh. Kho tệp phải bật sao lưu riêng.
- API cần kho tệp để tải và xem ảnh, nhưng không cần để khởi động hay bán hàng.

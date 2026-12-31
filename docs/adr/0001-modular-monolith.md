# ADR-0001: Modular monolith thay vì microservices

**Trạng thái:** Đề xuất, chờ duyệt · 22/12/2026

**Bối cảnh.** Tạo đơn, giữ hàng, thu tiền cần nhất quán. Đội nhỏ, tải dự kiến ở mức một PostgreSQL phục vụ được.

**Quyết định.** Một ứng dụng Spring Boot chia module bằng Spring Modulith. Chạy hai tiến trình từ cùng bản build: API và worker. Module nói chuyện qua interface công khai hoặc sự kiện, không đọc bảng của nhau.

**Phương án đã loại.** Microservices ngay từ đầu: phải xử lý giao dịch phân tán, nhiều pipeline, khó gỡ lỗi. Monolith không ranh giới: sau một năm khó tách và AI dễ sửa lan.

**Hệ quả.** Phát hành cả khối cùng lúc; cần kỷ luật ranh giới, do test bảo đảm. Xem lại khi một module cần mở rộng khác hẳn phần còn lại, hoặc khi trên 3 đội cùng sửa một codebase. Ứng viên tách đầu tiên là `channel`.

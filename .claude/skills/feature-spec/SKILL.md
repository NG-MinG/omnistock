---
name: feature-spec
description: Viết hoặc rà đặc tả tính năng Omnistock trước khi code. Dùng khi người dùng nói "làm tính năng", "viết spec", "đặc tả", "phân tích yêu cầu", nêu mã yêu cầu như ORD-2, DIN-2, CHN-1, hoặc yêu cầu code một tính năng chưa có đặc tả được duyệt trong docs/specs.
---

# Đặc tả tính năng

1. Tìm mã yêu cầu trong `docs/01-yeu-cau.md`. Đọc phần liên quan của 02, 03, 04, 07.
2. Kiểm tra `docs/specs/` xem đã có đặc tả chưa. Có thì cập nhật, không tạo bản thứ hai.
3. Chép `docs/specs/_MAU.md` thành `docs/specs/<MÃ>-<ten-khong-dau>.md`.
4. Xếp mức rủi ro theo `docs/05-ai-sdlc.md` mục 2. Chạm tiền, quyền, RLS, migration, webhook, hóa đơn là **Đỏ**.
5. Phần "Lạm dụng" phải xét đủ bốn phía: nhân viên, khách, partner, tenant khác.
6. Điều chưa biết ghi vào "Câu hỏi còn mở". Chỉ hỏi người dùng câu làm thay đổi thiết kế; câu khác tự chọn và ghi là giả định.
7. Mức Đỏ hoặc Vàng: dừng để người duyệt. Mức Xanh: làm tiếp được.

Tiêu chí chấp nhận phải kiểm được bằng máy. Tránh "nhanh", "dễ dùng"; viết "p95 < 300 ms", "không quá 3 chạm".

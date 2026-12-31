# ADR-0014: Đăng ký chạy thí điểm nằm ngoài tenant

**Ngày:** 28/12/2026 · **Trạng thái:** Chấp nhận (chủ dự án duyệt [LND-1](../specs/LND-1-luu-dang-ky-chay-thi-diem.md); code chờ người đọc từng dòng)

## Bối cảnh
Mọi bảng nghiệp vụ phải có `tenant_id` ([ADR-0002](0002-tenant-isolation-rls.md)). Người điền form ở trang giới thiệu chưa có quán nào.

## Quyết định
Bảng `pilot_request` không có `tenant_id`, vẫn bật và ép RLS với luật riêng (V84):

- Ghi thêm: chỉ khi **không** ở trong phạm vi quán nào, và không được tự điền kết quả.
- Đọc, ghi kết quả, xóa: chỉ khi có `app.operator_id`, tức là sau khi đã kiểm vai trò vận hành và hai lớp. Người gửi không đọc lại được, nên câu trả lời không lộ ai đã đăng ký.
- Quá 12 tháng: hàm `purge_pilot_requests()` chạy mỗi ngày bằng role sở hữu, và role đó chỉ thấy đúng những dòng đã quá hạn.

Đường gửi đi qua `GuestAccessFilter` như mọi đường công khai, có mức riêng 5 lần mỗi phút một địa chỉ (`omnistock.limits.pilot-per-minute`).

## Đã loại
- Một tenant giả cho Omnistock: người vận hành sẽ phải vào quán đó, trộn quyền vận hành với quyền ở quán.
- Gửi sang bảng tính hay dịch vụ form bên ngoài: dữ liệu cá nhân ra khỏi hệ thống.

## Đổi lại
- Xóa đăng ký chỉ ghi ở log (mã người vận hành, mã đăng ký), không ở `audit_log`, vì sổ đó theo từng quán.
- Bản sao lưu còn giữ dòng đã xóa cho tới khi bản đó hết hạn.

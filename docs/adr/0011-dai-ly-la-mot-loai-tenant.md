# ADR-0011: Đại lý là một loại tenant

**Trạng thái:** Chấp nhận, 24/12/2026 · AI quyết theo ủy quyền, chờ người trong đội review

**Bối cảnh.** Đại lý cần: người của đại lý đăng nhập, mời, ngừng quyền, hai lớp, tạm khóa, nhật ký có chuỗi băm và neo ra ngoài. Quán đã có đủ những thứ đó.

**Quyết định.**
- Đại lý là một dòng ở `tenant` với `kind = 'PARTNER'`. Quán là `kind = 'SHOP'`, có thể trỏ tới đại lý bằng `partner_id`.
- Người của đại lý là `membership` vai trò `OWNER`, nên bắt buộc hai lớp như chủ quán.
- Bộ lọc truy cập phân đường theo loại: đại lý chỉ tới `/api/v1/partner/**` và phần nhân viên; quán không tới được `/api/v1/partner/**`.
- Trong phạm vi của đại lý, RLS mở thêm **chỉ đọc** hai bảng: `tenant` và `tenant_milestone` của đúng quán mang `partner_id` đó. Đây là ngoại lệ thứ tư của quy tắc tenant.
- Quyền hỗ trợ có hạn (PAR-2) nằm trong `tenancy`, vì bộ lọc truy cập phải hỏi nó ở mỗi yêu cầu. Nó nới ngoại lệ thứ tư: đại lý đọc được `support_grant` của quán mình.
- Hoa hồng (PAR-3) cũng nằm trong `tenancy`, vì phải ghi chung transaction với lần đóng tiền. Đại lý đọc được `commission` mang `partner_id` của mình. Không lập module `partner` riêng.

**Đã loại.**
- Bảng `partner`, `partner_member`, `partner_invitation` riêng: phải viết lại lời mời, khóa, nhật ký, neo băm; nhiều chỗ để sai hơn.
- Vai trò trong Keycloak: thu hồi chậm, và quyền phải đọc từ database.

**Đánh đổi.** Từ `tenant` nghĩa rộng hơn "quán". Code nào liệt kê `tenant` phải tự hỏi có tính đại lý không.

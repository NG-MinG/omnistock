# PAR-2: Đại lý vào xem để hỗ trợ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ

## Vấn đề
Chủ quán gọi đại lý: "bán mà không thấy món", "giá ở chi nhánh 2 sai". Đại lý không thấy gì nên chủ quán hay cho mượn luôn tài khoản và mật khẩu, tức là giao cả két tiền.

## Phạm vi
Làm: chủ quán mở quyền xem cho đúng đại lý của mình, có hạn giờ, tắt được ngay, có nhật ký ai xem phần nào.
Không làm: sửa giúp; xem đơn, tiền, ca, kho, báo cáo, khách, nhân viên; người của Omnistock vào xem; đại lý gửi yêu cầu xin xem (gọi điện là đủ).

## Quyết định
- **Chỉ thấy cách quán thiết lập**: thực đơn, giá, cửa hàng, bàn, phí dịch vụ, làm tròn, mức giảm giá. Danh sách đường dẫn được phép viết sẵn; đường dẫn mới mặc định **không** cho.
- **Không thấy mã QR của bàn**: có mã là gọi món được.
- **Hạn 1, 4 hoặc 24 giờ**, không gia hạn ngầm. Cần thêm thì mở lần mới.
- **Mỗi lúc một quyền.** Mọi người còn hiệu lực của đại lý đó dùng được, và phải qua hai lớp.
- **Nằm trong module `tenancy`**, không phải module `partner` riêng như ADR-0011 dự kiến: bộ lọc truy cập phải hỏi quyền này ở mỗi yêu cầu.

## Luồng chính
1. Chủ quán vào **Cửa hàng** → **Cho đại lý xem**, chọn thời hạn.
2. Đại lý thấy quán có nút **Vào xem**, mở ra thực đơn và cửa hàng, không có nút sửa.
3. Hết giờ hoặc chủ quán bấm **Tắt ngay** thì yêu cầu kế tiếp của đại lý bị từ chối.
4. Chủ quán xem lại ai đã xem phần nào, lúc nào.

## Tiêu chí chấp nhận
- AC1. Chưa cho phép → đại lý gọi API của quán: 403, như người lạ.
- AC2. Đang cho phép → đại lý đọc được thực đơn, cửa hàng, thiết lập của quán đó.
- AC3. Đang cho phép mà gọi **bất kỳ** đường dẫn đọc nào ngoài danh sách → 403. Test duyệt mọi đường dẫn đọc của hệ thống, kể cả đường dẫn thêm sau này.
- AC4. Mọi lệnh ghi → 403 `SUPPORT_VIEW_ONLY`, dữ liệu không đổi.
- AC5. Hết hạn, chủ quán tắt, người của đại lý bị ngừng, đại lý hay quán bị khóa → yêu cầu kế tiếp bị từ chối.
- AC6. Đại lý khác, quán khác → 403.
- AC7. Chỉ chủ quán đã qua hai lớp mở và tắt được. Quán không có đại lý → 409 `NO_PARTNER`.
- AC8. Đang mở mà mở thêm → 409 `SUPPORT_OPEN`. Gửi lại cùng mã → không tạo lần thứ hai, không kéo dài hạn.
- AC9. Mở, tắt, và lần đầu mỗi người xem mỗi phần đều có nhật ký trong chuỗi của quán.
- AC10. Người của đại lý mới qua mật khẩu → `SECOND_FACTOR_REQUIRED`.
- AC11. Người vừa là nhân viên của quán vừa thuộc đại lý → dùng quyền nhân viên.

## Ca lỗi
Bấm hai lần: AC8. Hai chủ quán cùng mở: khóa dòng `tenant`, người sau nhận `SUPPORT_OPEN`. Hết giờ khi đang xem: màn kế tiếp báo hết quyền, không treo.

## Lạm dụng
- **Đại lý lôi kéo chủ quán mở quyền để xem doanh thu:** không có doanh thu trong phần được xem.
- **Chủ quán bị lừa cho người lạ:** chỉ đại lý đã mở quán này mới dùng được, không nhập được tên ai khác.
- **Đại lý đưa bảng giá cho quán đối thủ:** không chặn được; chủ quán biết ai đã xem. Điều khoản bảo mật trong hợp đồng: **chưa xác minh**.
- **Nhân viên quán mở quyền:** chỉ vai trò chủ quán.

## Dữ liệu và API
`support_grant` (hạn, người mở, người tắt) và `support_view` (ai, phần nào, lần đầu), RLS theo quán. `support_grant` mở thêm quyền **chỉ đọc** cho đại lý mang `partner_id` đó: nới ngoại lệ thứ tư của quy tắc tenant.

- `GET /api/v1/support-access`, `PUT /api/v1/support-access/{id}` với `{"hours": 4}`, `PUT /api/v1/support-access/{id}/ended`
- `GET /api/v1/me/tenants` thêm quán đang cho xem, có `supportUntil`
- `GET /api/v1/partner/shops` thêm `supportUntil`

## Dữ liệu cá nhân và pháp lý
Lưu email người của đại lý đã xem, để chủ quán biết là ai. Không có dữ liệu khách hàng nào ra ngoài.

## Phát hành
Migration V41 chỉ thêm bảng. Lùi bản được.

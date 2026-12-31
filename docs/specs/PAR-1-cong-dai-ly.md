# PAR-1: Cổng đại lý

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (quyền, RLS, migration)

## Vấn đề
Đại lý là người mang quán tới, nhưng chỉ người vận hành Omnistock mở được quán. Đại lý không biết quán nào chưa nhận tài khoản, quán nào mở rồi bỏ đó, nên không hỗ trợ đúng lúc. Lời mời chủ quán hết hạn sau 72 giờ thì không ai cấp lại được.

## Phạm vi
**Làm:** người vận hành tạo đại lý; đại lý mở quán, xem tiến độ từng quán, cấp lại lời mời chủ quán; chủ quán biết đại lý của mình là ai.

**Không làm:**
- Xem dữ liệu của quán để hỗ trợ (PAR-2), hoa hồng (PAR-3).
- Chuyển quán sang đại lý khác, gắn đại lý cho quán đã mở trực tiếp: cần chủ quán xác nhận (F-34), làm riêng.
- Việc tự đánh dấu như tập huấn, in thử: chờ gặp đại lý thật để biết họ theo dõi gì.

## Quyết định
1. Đại lý là một loại tenant ([ADR-0011](../adr/0011-dai-ly-la-mot-loai-tenant.md)). Mọi người của đại lý có quyền như nhau và phải qua hai lớp.
2. Đại lý **chỉ** thấy: tên quán, ngày mở, có bị tạm khóa không, ngày đạt từng mốc, ngày bán gần nhất, quán có đang cho vào xem không ([PAR-2](PAR-2-dai-ly-ho-tro.md)), tiền quán đóng cho Omnistock ([PAR-3](PAR-3-hoa-hong-dai-ly.md)), người liên hệ, số điện thoại, địa chỉ ([TEN-13](TEN-13-ho-so-day-du.md)). Không thấy số đơn, tiền, món, nhân viên, khách, lý do khóa.
3. Bốn mốc, hệ thống tự ghi, không ai bấm được: chủ quán nhận quán → có món hoặc hàng đầu tiên → mở ca đầu tiên → bán đơn đầu tiên.
4. Quán "kẹt" ở mốc đầu tiên chưa đạt. Bán được đơn đầu tiên là xong; quá 7 ngày không bán thì hiện "nghỉ bán".
5. Cấp lại lời mời chỉ khi quán **chưa có chủ**. Mã cũ hết hiệu lực ngay.
6. Mỗi đại lý có tối đa 20 quán chưa có chủ cùng lúc, để không mở quán ảo hàng loạt.
7. Mã số thuế duy nhất trong từng loại: một doanh nghiệp vừa là đại lý vừa có quán được.
8. Khóa đại lý không khóa quán của họ.
9. Chủ quán thấy tên đại lý ở màn Cửa hàng, kèm đại lý thấy được gì.

## Tiêu chí chấp nhận
- AC1. Người vận hành tạo đại lý, người được mời nhận lời qua hai lớp → vào được cổng đại lý. Gửi lại không tạo hai đại lý.
- AC2. Đại lý mở quán → chủ quán nhận lời mời, vào quán bình thường; quán mang tên đại lý. Gửi lại cùng mã → một quán, mã mời mới.
- AC3. Đại lý A không thấy, không cấp lại lời mời, không ghi đè được quán của đại lý B hay quán mở trực tiếp → 404 hoặc 409, quán không đổi.
- AC4. Đại lý gọi mọi API của quán, kể cả với `X-Tenant-ID` của quán mình mở → 403.
- AC5. Quán gọi API của đại lý, kể cả viết đường dẫn kiểu mã hóa → 403.
- AC6. Mỗi mốc ghi đúng một lần, giữ ngày đầu tiên; ngày bán gần nhất tiến theo ngày.
- AC7. Trong phạm vi đại lý, database chỉ cho đọc `tenant` và `tenant_milestone` của quán mình; bảng khác 0 dòng; không sửa được gì của quán.
- AC8. Quán đã có chủ → không cấp lại được lời mời chủ quán (409).
- AC9. Quá 20 quán chưa có chủ → 409 `TOO_MANY_WAITING`.
- AC10. Khóa đại lý → người của họ bị chặn ngay; quán vẫn bán. Ngừng một người → chặn ngay.
- AC11. Mọi việc mở quán, cấp lại lời mời có nhật ký ở quán, ghi rõ đại lý nào.
- AC12. Danh sách quán của đại lý dùng số câu lệnh không đổi theo số quán.

## Ca lỗi
Gửi hai lần: cùng mã thì cùng quán. Hai đại lý cùng mở một mã số thuế: ràng buộc duy nhất cho một bên thắng, bên kia nhận `TAX_CODE_TAKEN`. Hai đơn đầu tiên cùng lúc: một dòng mốc.

## Lạm dụng
- **Mở quán ảo (F-33):** trần ở quyết định 6; mốc do hệ thống ghi. Bán đơn giả để đạt mốc vẫn làm được, nên hoa hồng sau này không được tính theo mốc.
- **Cướp quán của nhau (F-34):** không có đường đổi đại lý.
- **Đại lý tự nhận làm chủ quán:** mời email của chính mình lúc mở được, vì lúc đó quán chưa có dữ liệu. Chủ quán thật không nhận được lời mời sẽ hỏi Omnistock; nhật ký giữ email đã mời.
- **Dò mã số thuế đã dùng Omnistock:** biết được qua `TAX_CODE_TAKEN`. Chấp nhận: có hạn mức yêu cầu, và đại lý cần biết để không mở trùng.
- **Người cũ của đại lý (F-36):** ngừng quyền có hiệu lực ngay; đại lý bị khóa thì cả nhóm mất quyền.

## Dữ liệu và API
V24: `tenant.kind`, `partner_id`, `partner_name` (chép lúc mở quán), khóa ngoại ghép bảo đảm `partner_id` trỏ tới đại lý; bảng `tenant_milestone (tenant_id, step, first_at, last_on)`.

- `PUT /api/v1/platform/partners/{id}`; `PUT /api/v1/platform/tenants/{id}/owner-invitation`
- `GET /api/v1/partner/shops?q=`; `PUT /api/v1/partner/shops/{id}`; `PUT /api/v1/partner/shops/{id}/owner-invitation`
- `GET /api/v1/me/tenants` và `GET /api/v1/platform/tenants` thêm `kind`, `partnerName`.

## Dữ liệu cá nhân và pháp lý
Email chủ quán do đại lý nhập, dùng để mời. ⚖️ Hợp đồng đại lý cần phụ lục xử lý dữ liệu và căn cứ để đại lý thấy tiến độ của quán: **chưa xác minh**, hỏi cùng L1.

## Phát hành
Cột có mặc định; bản cũ chạy được song song khi chưa tạo đại lý nào. Quán mở trước V24 không có mốc cũ, và cũng không có đại lý nên không ai xem.

## Câu hỏi còn mở
- Đại lý cần phân quyền trong nhóm không, và theo dõi thêm việc gì: hỏi đại lý thật.

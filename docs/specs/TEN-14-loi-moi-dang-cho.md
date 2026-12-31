# TEN-14: Lời mời đang chờ

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (quyền, đường vào quán) · **Người duyệt:** chủ dự án · **Đã làm 29/12/2026**, chờ người review ([kết quả](../kiem-thu/80-nhat-ky-loi-moi.md))

## Vấn đề
Chủ quán mời nhân viên, chép liên kết gửi đi, rồi không còn thấy gì nữa. Không biết ai chưa nhận, liên kết còn hạn không. Gõ nhầm email hay đổi ý thì không hủy được, phải chờ hết 72 giờ. Trong lúc đó lời mời vẫn chiếm một chỗ trong gói cước ([TEN-4](TEN-4-goi-cuoc.md)) và chặn việc ngừng vai trò riêng ([TEN-11](TEN-11-vai-tro-rieng.md)).

## Phạm vi
**Làm:** xem lời mời chưa nhận, tạo lại liên kết, hủy.

**Không làm:** gửi email hay Zalo tự động (chưa có kênh gửi); sửa vai trò, cửa hàng của lời mời (hủy rồi mời lại); lịch sử lời mời đã nhận, đã hủy (xem ở nhật ký, [RSK-4](RSK-4-xem-nhat-ky.md)); lời mời chủ quán đầu tiên do người vận hành hoặc đại lý tạo.

## Quy tắc
1. **Đang chờ** là chưa nhận và chưa hủy. Hết hạn vẫn hiện, ghi "Hết hạn", cho tới khi tạo lại hoặc hủy.
2. Ai mời được thì quản lý được lời mời đó. Chủ quán thấy tất cả. Quản lý chỉ thấy lời mời có vai trò dưới mình và **mọi** cửa hàng đều do mình phụ trách, giống quy tắc với nhân viên.
3. **Không xem lại được liên kết cũ**: hệ thống chỉ lưu băm của mã. **Tạo lại liên kết** sinh mã mới, hạn mới 72 giờ, và liên kết cũ hết hiệu lực ngay.
4. Tạo lại giữ nguyên email, tên, vai trò, cửa hàng. Kiểm lại từ đầu như một lời mời mới: quyền của người bấm, vai trò riêng còn dùng, hạn mức gói cước.
5. Hủy có hiệu lực ngay và trả lại chỗ trong gói. Lời mời hết hạn vốn không chiếm chỗ.
6. Người giữ liên kết đã hủy nhận đúng câu trả lời như liên kết sai: không lộ rằng từng có lời mời.
7. Hủy và tạo lại đều ghi nhật ký. Không ghi mã.

## Luồng chính
1. **Nhân viên** có thêm nhóm **Đang chờ nhận** ở đầu danh sách, chỉ hiện khi có lời mời. Mỗi hàng: tên hoặc email, vai trò, "Còn 2 ngày" hoặc "Hết hạn".
2. Bấm một hàng: xem email, vai trò, cửa hàng, ai mời, hạn.
3. **Tạo lại liên kết** → hiện liên kết mới với nút **Chép**, như lúc mời. Trên nút ghi: "Tạo lại thì liên kết cũ hết hiệu lực ngay."
4. **Hủy lời mời** → hỏi lại một câu nêu email → hàng biến mất.

## Tiêu chí chấp nhận
- AC1. Mời một người → lời mời hiện ở nhóm đang chờ, đủ email, vai trò, cửa hàng, người mời, hạn. API danh sách không trả mã hay băm của mã.
- AC2. Người đó nhận → lời mời biến khỏi danh sách.
- AC3. Hủy rồi dùng liên kết → 404 `INVITATION_INVALID`, không thành nhân viên.
- AC4. Tạo lại → liên kết mới nhận được, liên kết cũ 404. Tên, vai trò, cửa hàng giữ nguyên.
- AC5. Lời mời hết hạn: hiện "Hết hạn", tạo lại được, không tính vào hạn mức.
- AC6. Gói còn đúng một chỗ, đang có một lời mời chờ → mời người khác 409 `PLAN_STAFF_LIMIT`; hủy lời mời kia → mời được.
- AC7. Lời mời hết hạn, gói đã đầy → tạo lại 409 `PLAN_STAFF_LIMIT`, lời mời cũ giữ nguyên.
- AC8. Vai trò riêng đã ngừng → tạo lại 409 `ROLE_STOPPED`, lời mời cũ giữ nguyên. Hủy lời mời cuối cùng của một vai trò → ngừng được vai trò đó.
- AC9. Quản lý không thấy lời mời làm quản lý, chủ quán, hay có một cửa hàng ngoài phần mình; gọi thẳng để hủy hoặc tạo lại → 404.
- AC10. Thu ngân, phục vụ, bếp, kho, tài xế → 403. Lời mời của quán khác → 404. Đại lý đang được cho xem → 403.
- AC11. Hủy hai lần → lần hai vẫn 204, chỉ một dòng nhật ký. Hủy lời mời đã nhận → 409 `INVITATION_USED`. Hủy lời mời vừa được thay bằng liên kết khác → 409 `INVITATION_GONE`, vì liên kết kia vẫn dùng được.
- AC12. Hủy và nhận cùng lúc → đúng một việc thắng. Hủy thắng thì không có nhân viên mới; nhận thắng thì hủy trả 409.
- AC13. Hai người cùng tạo lại một lời mời → một người được liên kết, người kia nhận 409 `INVITATION_GONE`. Không bao giờ có hai liên kết cùng dùng được.
- AC14. Ở quán tập huấn → tạo lại bị từ chối như khi mời.

## Ca lỗi
- **Mất mạng sau khi tạo lại:** liên kết mới đã sinh nhưng không ai thấy. Danh sách tải lại sẽ có lời mời mới; bấm tạo lại lần nữa. Không mất gì ngoài một liên kết chưa gửi đi.
- **Bấm hai lần:** nút khóa trong lúc gửi; máy chủ có AC11, AC13.
- **Lời mời vừa được nhận khi đang mở phiếu:** báo "Người này vừa nhận lời mời", rồi tải lại danh sách.

## Lạm dụng
- **Quản lý tạo lại lời mời của người có quyền cao hơn để chiếm liên kết:** AC9. Liên kết cũng chỉ dùng được với đúng email đã xác minh.
- **Nhân viên sắp nghỉ mời người quen vào:** chủ quán thấy ai mời, hủy được trước khi nhận.
- **Hủy phá lời mời của người khác:** chỉ người quản lý được vai trò đó hủy được, có nhật ký.
- **Khách, tenant khác dò email đã mời:** quy tắc 6; danh sách cần quyền Nhân viên.
- **Đại lý:** không thấy danh sách, vì có email nhân viên.

## Dữ liệu và API
Không cần migration: bảng `invitation` đã có hạn, lúc nhận, lúc hủy và người mời.

- `GET /api/v1/invitations` → `[{ id, email, name?, role, shopRoleId?, storeIds, invitedBy?, expiresAt, expired }]`, sắp hết hạn trước. `invitedBy` là tên hiện ở quán, trống khi người ngoài quán mời
- `POST /api/v1/invitations/{id}/renewal` → `{ code, expiresAt }`. Lời mời cũ chuyển thành đã hủy, lời mời mới có mã mới.
- `PUT /api/v1/invitations/{id}/revocation` → 204

Hủy, tạo lại và nhận đều khóa dòng lời mời rồi mới kiểm trạng thái. Có vai trò riêng thì khóa vai trò trước, lời mời sau, giống lúc mời, để không khóa chéo. Chỉ mục duy nhất `invitation_pending` (mỗi email một lời mời chờ) là hàng rào cuối. Nhật ký: `INVITATION_REVOKED` cho hủy; tạo lại ghi `MEMBER_INVITED` kèm `replaces` là lời mời bị thay.

## Dữ liệu cá nhân và pháp lý
Hiện email của người chưa vào quán cho người có quyền Nhân viên. Không thu thập thêm. Lời mời đã hủy vẫn nằm trong database cùng email; thời hạn giữ: **chưa xác minh**, hỏi cùng L1.

## Phát hành
Không đổi database nên lùi bản được. Cùng PR: bài hướng dẫn nhân viên có ảnh mới, kết quả ở `docs/kiem-thu/`, sửa câu "Làm mất thì mời lại" ở hộp liên kết mời, thêm loại việc mới vào danh mục của RSK-4.

## Câu hỏi còn mở
Không có câu nào làm đổi thiết kế. Giả định: hạn 72 giờ giữ như hiện nay.

# TEN-13: Hồ sơ đầy đủ

**Trạng thái:** Đã duyệt · **Mức rủi ro:** Đỏ (dữ liệu cá nhân, migration) · **Người duyệt:** AI duyệt theo ủy quyền 25/12/2026, chờ người review

## Vấn đề
Khách, nhà cung cấp, nhân viên, quán mới có tên và một số điện thoại. Khi cần xuất hóa đơn, đòi nợ, đặt hàng, gọi người thay ca hay liên hệ chủ quán, người dùng phải tra sổ hoặc Zalo.

## Phạm vi
| Hồ sơ | Thêm | Ai sửa | Ai thấy |
|---|---|---|---|
| Khách | Email, ngày sinh, địa chỉ, ghi chú; tên đơn vị, mã số thuế, địa chỉ xuất hóa đơn | Chủ, quản lý | Chủ, quản lý. Thu ngân tìm được bằng tên đơn vị nhưng không thấy các mục này |
| Nhà cung cấp | Người liên hệ, email, địa chỉ, mã số thuế, ghi chú | Chủ, quản lý | Chủ, quản lý |
| Nhân viên | Điện thoại, ngày vào làm, ghi chú | Người quản lý được họ | Người quản lý được họ |
| Quán, đại lý | Người liên hệ, điện thoại, địa chỉ | Chủ của chính nơi đó; người mở quán điền được lần đầu | Chủ; đại lý đã mở quán; người vận hành |
| Cửa hàng | Dòng cuối phiếu (Wi-Fi, giờ mở cửa, lời cảm ơn) | Chủ | Mọi nhân viên, khách cầm phiếu |

Mọi mục đều không bắt buộc. Quầy thêm khách nhanh vẫn chỉ hỏi tên và số điện thoại.

Không làm: xuất hóa đơn điện tử; tự nhắn mừng sinh nhật; số khách mỗi bàn (sau đó đã làm cùng báo cáo ở [DIN-7](DIN-7-so-khach-moi-ban.md)); số giấy tờ tùy thân, lương, tài khoản ngân hàng của nhân viên (không cần cho việc đang làm).

## Luồng chính
1. Mở phiếu khách, điền các mục cần, lưu. Mở lại khách, mục "Hồ sơ" có đủ; bấm "Chép thông tin hóa đơn" để dán sang phần mềm hóa đơn.
2. Mở nhân viên, điền số điện thoại; trong danh sách bấm số để gọi.
3. Đại lý mở quán, điền người liên hệ; danh sách quán hiện người và số để gọi. Chủ quán nhận quán rồi tự sửa ở Cửa hàng.

## Tiêu chí chấp nhận
- AC1. Lưu hồ sơ khách rồi đọc lại đúng từng mục; bỏ trống thì thành không có. Gửi lại không tạo thêm nhật ký.
- AC2. Yêu cầu không gửi phần hồ sơ thì hồ sơ cũ giữ nguyên, không bị xóa.
- AC3. Mã số thuế, email sai dạng, ngày sinh ở tương lai bị từ chối 400.
- AC4. Xóa thông tin khách thì mọi mục mới cũng mất, và không còn tìm ra bằng tên đơn vị.
- AC5. Thu ngân tìm khách theo tên đơn vị ra đúng khách, phản hồi không chứa email, địa chỉ, mã số thuế, ngày sinh, ghi chú.
- AC6. Kho, thu ngân đọc danh sách nhà cung cấp không nhận hồ sơ; chủ và quản lý nhận đủ.
- AC7. Quản lý sửa được hồ sơ nhân viên mình phụ trách; người khác nhận 404; phục vụ nhận 403 khi đọc danh sách.
- AC8. Cho nhân viên nghỉ thì số điện thoại và ghi chú mất, ngày vào làm còn.
- AC9. Đại lý thấy người liên hệ của quán mình mở, không thấy của quán khác, và không sửa được sau khi mở.
- AC10. Nhật ký ghi việc sửa và tên mục đã đổi, không ghi nội dung.
- AC11. Dòng cuối phiếu tối đa 200 ký tự, 4 dòng; in ở cuối phiếu tạm tính. Không gửi mục này thì giữ nguyên.
- AC12. Quán tập huấn không chép số điện thoại, ghi chú nhân viên và người liên hệ.

## Ca lỗi
Hai người cùng sửa một hồ sơ: theo phiên bản có sẵn (`EDIT_CONFLICT`). Riêng nhân viên và người liên hệ: lần lưu sau thắng, vì mỗi lần gửi đủ các mục và ít người sửa.

## Lạm dụng
- Nhân viên chép danh sách khách (F-24): thu ngân, phục vụ không thấy mục mới nào.
- Đại lý lấy dữ liệu quán: chỉ thấy ba mục chủ quán biết là đại lý thấy, màn hình nói rõ trước khi lưu.
- Quán khác: RLS sẵn có của từng bảng; không thêm chính sách mới.
- Ghi chú bị dùng để ghi điều nhạy cảm (sức khỏe, tôn giáo): không chặn được bằng máy, có lời nhắc cạnh ô.

## Dữ liệu và API
V73, chỉ thêm cột có thể trống: `customer`, `supplier` (kèm `GRANT UPDATE` từng cột), `membership`, `tenant`, `store`.

- `PUT /customers/{id}`, `PUT /suppliers/{id}`: thêm `details`, trống là giữ nguyên.
- `PUT /members/{userId}/profile`; `GET /members` trả thêm `profile`.
- `GET`, `PUT /contact`: quán và đại lý dùng chung. `PUT /partner/shops/{id}`, `PUT /platform/tenants/{id}` nhận thêm `contact` lúc mở.
- `PUT /stores/{id}`: thêm `receiptNote`, trống là giữ nguyên, chuỗi rỗng là xóa.

## Dữ liệu cá nhân và pháp lý
Mục đích: giao hàng, công nợ, chuẩn bị hóa đơn, chăm sóc khách, liên hệ công việc. Giữ tới khi khách yêu cầu xóa hoặc nhân viên nghỉ. Không ra nước ngoài, không vào nhật ký, log hay URL. Căn cứ pháp lý và thời hạn lưu cụ thể **chưa xác minh**, hỏi luật sư cùng các mục ở docs/04.

## Phát hành
Chỉ thêm cột trống nên bản cũ vẫn chạy. Lùi lại: chạy lại bản cũ, cột mới nằm yên.

## Câu hỏi còn mở
- Có cần thời hạn tự xóa hồ sơ khách lâu không mua không? Tạm: không tự xóa, vì sổ nợ và tích điểm còn dùng.

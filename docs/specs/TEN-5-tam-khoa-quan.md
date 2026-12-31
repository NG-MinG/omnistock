# TEN-5: Danh sách quán và tạm khóa quán

**Trạng thái:** Claude duyệt theo ủy quyền của chủ dự án 23/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ

## Vấn đề
Người vận hành chỉ mở được quán, không xem lại được đã mở quán nào. Quán giả mạo, quán có tranh chấp chủ, hay quán bị chiếm tài khoản thì phải sửa thẳng database. Mở quán trùng mã số thuế chỉ báo "dữ liệu không hợp lệ", người vận hành không biết sai ở đâu.

## Phạm vi
Làm: danh sách và tìm quán, tạm khóa, mở lại, báo rõ trùng mã số thuế.
Không làm: khóa vì chưa trả tiền ([TEN-4](TEN-4-goi-cuoc.md)), khóa chỉ đọc, xóa quán, gộp quán, cổng partner.

## Quyết định
- **Khóa là khóa hết**, cả nhân viên lẫn khách quét QR, từ yêu cầu kế tiếp. Không có kiểu khóa một nửa: lúc nghi bị chiếm tài khoản, để hở chỗ nào là mất chỗ đó.
- **Không mất gì.** Đơn, ca, tồn kho giữ nguyên. Mở lại là làm tiếp được ngay.
- **Phải ghi lý do** cả khi khóa và khi mở lại. Người của quán chỉ thấy "đang tạm khóa, liên hệ Omnistock", không thấy lý do: nếu quán bị chiếm thì người đọc có thể là kẻ chiếm.
- **Người vận hành thấy đúng bảng `tenant`**: tên, mã số thuế, trạng thái, ngày mở. Không thấy đơn, tiền, nhân viên, khách.

## Luồng chính
1. Vào **Quán và đại lý dùng Omnistock**, tìm theo tên hoặc mã số thuế.
2. Bấm **…** → **Tạm khóa**, ghi lý do, bấm xác nhận có ghi tên quán.
3. Người của quán mở máy thì thấy quán đang tạm khóa. Khách quét QR thấy mã không dùng được.
4. Xong việc thì **Mở lại**, ghi lý do.

## Tiêu chí chấp nhận
- AC1. Khóa quán → yêu cầu kế tiếp của chủ quán, nhân viên: 403 `TENANT_SUSPENDED`; khách quét QR: như mã sai.
- AC2. Người **không** thuộc quán vẫn nhận 403 như thường, không biết quán có bị khóa hay không.
- AC3. Mở lại → làm việc tiếp ngay, dữ liệu còn nguyên.
- AC4. Danh sách quán của tôi vẫn có quán bị khóa, kèm dấu hiệu, không kèm lý do.
- AC5. Khóa, mở lại đều có nhật ký kèm lý do, trong chuỗi nhật ký của quán. Bấm lại không ghi thêm.
- AC6. Thiếu lý do → 400. Quán không tồn tại → 404.
- AC7. Chỉ người vận hành đã qua hai lớp gọi được; chủ quán không tự mở khóa được.
- AC8. Phạm vi vận hành chỉ đọc được bảng `tenant`; các bảng khác 0 dòng; không ghi được gì.
- AC9. Mở quán trùng mã số thuế → 409 `TAX_CODE_TAKEN`, web chỉ đúng vào ô mã số thuế.
- AC10. Tìm được theo một phần tên, không phân biệt hoa thường, hoặc theo một phần mã số thuế; tối đa 50 quán, mới nhất trước.

## Ca lỗi
Bấm hai lần: lần sau không đổi gì. Mất mạng: bấm lại. Hai người cùng khóa: một người ghi, người kia không thêm nhật ký. Hai lần mở quán cùng mã số thuế trong cùng lúc: ràng buộc duy nhất trong database chặn lần sau.

## Lạm dụng
- **Người vận hành khóa bừa hay bị chiếm tài khoản:** hai lớp bắt buộc, nhật ký có người và lý do. Chưa có cảnh báo khi một người khóa nhiều quán.
- **Dò quán nào bị khóa:** AC2.
- **Đọc xuyên quán:** policy chỉ có `SELECT` trên `tenant`, chỉ khi chưa chọn quán.

## Dữ liệu và API
`tenant` thêm `suspended_at`, `suspended_reason`. Policy `platform_tenants` đọc theo `app.operator_id`: ngoại lệ thứ hai của quy tắc tenant, cần review kỹ.

- `GET /api/v1/platform/tenants?q=`
- `PUT /api/v1/platform/tenants/{id}/suspension` với `{"suspended": true, "reason": "..."}` → 204
- `GET /api/v1/me/tenants` thêm `suspended`.

## Dữ liệu cá nhân và pháp lý
Lý do có thể chứa tên người: chỉ ghi điều cần thiết. Căn cứ trong hợp đồng để khóa quán: **chưa xác minh**, hỏi luật sư cùng L1.

## Phát hành
Migration chỉ thêm cột và policy. Lùi bản được: bản cũ vẫn chặn quán `SUSPENDED`.

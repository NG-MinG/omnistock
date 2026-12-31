# TEN-4: Gói cước, hạn mức, khóa mềm

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ

## Vấn đề
Omnistock không có chỗ ghi quán nào đã trả tiền tới ngày nào. Quán ngừng trả thì chỉ có cách tạm khóa cả quán (TEN-5): khách đang ngồi không thu tiền được, chủ quán mất luôn sổ sách.

## Phạm vi
Làm: người vận hành ghi từng lần đóng tiền; hạn mức cửa hàng, nhân viên; nhắc trước; quá hạn thì chỉ xem.
Không làm: thu tiền tự động, cổng thanh toán, hóa đơn cho phí thuê bao, bảng giá trong hệ thống, tự đổi gói. Gói cước của đại lý.

## Quyết định
- **Không có gói nghĩa là không giới hạn.** Quán đang chạy trước ngày này không bị gì.
- **Mỗi lần đóng tiền là một dòng**, không sửa. Ghi nhầm thì hủy dòng đó kèm lý do rồi ghi dòng mới. Dòng chưa hủy ghi sau cùng là gói đang dùng.
- **Dùng hết ngày cuối, thêm 7 ngày chờ**, rồi mới khóa mềm. Đổi ngày lúc 4 giờ sáng như ngày kinh doanh, để quán bán khuya không bị khóa giữa ca. Con số 7 là giả định.
- **Khóa mềm là không mở việc mới**, không phải khóa hết. Vẫn xem, vẫn tải file, và vẫn **làm xong việc dở**: thu tiền, hoàn tiền, đóng bàn, giao đơn, đóng ca, duyệt, ngừng nhân viên, xóa thông tin khách. Không được: mở bàn, bán mới, thêm món vào đơn, sửa thực đơn, nhập kho, mời người.
- **Tiền của khách luôn xử lý được**, dù quán nợ Omnistock bao lâu.
- **Vượt hạn mức chỉ chặn thêm mới.** Xuống gói nhỏ hơn thì cửa hàng, nhân viên đang có vẫn chạy.
- **Nhân viên không bị báo chuyện tiền thuê bao.** Trước hạn và trong 7 ngày chờ chỉ chủ quán, quản lý thấy.

## Tiêu chí chấp nhận
- AC1. Quán chưa ghi gói → mọi thứ như cũ.
- AC2. Còn hạn hoặc trong 7 ngày chờ → làm việc bình thường.
- AC3. Quá 7 ngày chờ → lệnh mở việc mới: 403 `PLAN_EXPIRED`, dữ liệu không đổi. Đọc vẫn được.
- AC4. Quá hạn mà có bàn đang mở: thu tiền, đóng bàn, đóng ca được.
- AC5. Khách quét QR hay vào trang đặt hàng vẫn xem được; gửi món, đặt mới → 409 `SHOP_PAUSED`; hủy đơn của mình thì được.
- AC6. Ghi thêm lần đóng tiền → dùng lại ngay từ yêu cầu kế tiếp.
- AC7. Thêm cửa hàng quá mức → 409 `PLAN_STORE_LIMIT`; mời người quá mức (tính cả lời mời còn hạn) → 409 `PLAN_STAFF_LIMIT`. Sửa cái đang có thì được.
- AC8. Gửi lại cùng mã → một dòng. Hủy hai lần → một lần. Hủy dòng mới nhất → quay về dòng trước.
- AC9. Chỉ người vận hành đã qua hai lớp ghi, hủy được. Ghi cho đại lý → 409 `NOT_A_SHOP`.
- AC10. Mọi lần ghi, hủy có nhật ký trong chuỗi của quán.
- AC11. Chủ quán, quản lý xem được gói, hạn, số đang dùng. Vai trò khác → 403. Số tiền đã đóng chỉ chủ quán thấy.
- AC12. Nhắc khi còn 14 ngày.

## Ca lỗi
Gửi hai lần: AC8. Hai người vận hành cùng ghi: khóa dòng `tenant`, cả hai dòng đều còn, dòng sau có hiệu lực. Hai lần thêm cửa hàng cùng lúc ở mức cuối: khóa dòng `tenant`, chỉ một lần được.

## Lạm dụng
- **Người vận hành ghi khống ngày cho quán quen:** có nhật ký, có số tiền. Chưa đối chiếu với sao kê ngân hàng; người giữ sổ của Omnistock phải đối chiếu tay.
- **Quán mở sẵn một bàn rồi thêm món mãi:** thêm món bị chặn.
- **Né hạn mức bằng nhiều lời mời:** lời mời còn hạn cũng tính.
- **Khóa mềm để ép quán:** quán luôn lấy được dữ liệu của mình.

## Dữ liệu và API
`plan_term` (chỉ thêm, chỉ sửa được cột hủy). `tenant` chép gói đang dùng: `plan_name`, `plan_ends_on`, `max_stores`, `max_staff`.

- `GET /api/v1/platform/tenants/{id}/plan-terms`, `PUT /api/v1/platform/tenants/{id}/plan-terms/{termId}`, `PUT …/{termId}/voided`
- `GET /api/v1/plan`
- `GET /api/v1/me/tenants` thêm `planState`, `planEndsOn`

## Dữ liệu cá nhân và pháp lý
Không thu thêm. Điều khoản báo trước, thời gian giữ dữ liệu sau khi ngừng dịch vụ, hóa đơn cho phí thuê bao: **chưa xác minh**, hỏi luật sư và kế toán.

## Phát hành
Migration V42 chỉ thêm. Không quán nào có gói sẵn nên không ai bị khóa khi phát hành.

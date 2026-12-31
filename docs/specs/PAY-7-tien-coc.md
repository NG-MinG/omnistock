# PAY-7: Tiền cọc

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, ca, migration)

## Vấn đề
Khách đặt bàn đông, đặt bánh, đặt hàng riêng thì quán nhận cọc. Tiền nằm trong két nhưng ghi ở sổ tay: ca thừa tiền không rõ vì sao, tới ngày thì quên trừ, hoặc nhân viên giữ luôn vì không ai biết đã nhận.

## Phạm vi
Làm: nhận cọc tiền mặt, có hoặc không gắn với một lần đặt bàn; trừ cọc vào bill; trả lại cọc; giữ cọc khi khách bỏ; xem đang giữ cọc của ai.

Không làm: cọc bằng chuyển khoản (chờ P0-13); khách tự đặt cọc qua web; tự giữ cọc theo giờ; in biên nhận (chờ máy in, P0-12).

## Quy tắc
1. Cọc là **tiền của khách**, chưa phải doanh thu. Nhận cọc cộng vào tiền phải có trong két của ca, đứng riêng một dòng.
2. Người đang mở ca nhận cọc: tên khách, số điện thoại, số tiền, cọc cho việc gì. Có hiệu lực ngay vì khách đã đưa tiền.
3. Trừ cọc vào bill là một **cách thanh toán**, không phải giảm giá: doanh thu giữ nguyên, két của ca đó không nhận thêm tiền. Trừ nhiều nhất bằng số còn thiếu của bill; phần cọc dư vẫn là tiền của khách.
4. Trả lại cọc là tiền ra khỏi két, đi cùng luồng duyệt chi: tính vào ca ngay, người khác duyệt; bị từ chối thì khoản cọc trở lại như cũ.
5. Giữ cọc (khách bỏ hẹn): chỉ chủ hoặc quản lý, phải có lý do, không đảo lại được. Két không đổi. Khoản này **không** nằm trong doanh số bán hàng; ⚖️ cách hạch toán và thuế **chưa xác minh**, hỏi kế toán (L3).
6. Hoàn tiền một bill đã trừ cọc thì trả tiền mặt, theo luồng hoàn đang có.
7. Sổ cọc chỉ ghi thêm. Số dư = nhận − đã trừ − đã trả − đã giữ. Không bao giờ âm.

## Quyền
| Việc | Ai |
|---|---|
| Nhận cọc, trừ vào bill, xin trả cọc | Chủ, quản lý, thu ngân, đang mở ca |
| Duyệt trả cọc | Như duyệt chi: chủ, quản lý, không phải người xin |
| Giữ cọc | Chủ, quản lý |
| Xem danh sách cọc | Chủ, quản lý, thu ngân. Phục vụ chỉ thấy lần đặt bàn có cọc hay không |

## Tiêu chí chấp nhận
- AC1. Nhận cọc 500.000: két phải có thêm đúng 500.000, doanh thu không đổi. Gửi lại cùng mã → một khoản; khác nội dung → 409 `DEPOSIT_REUSED`. Chưa mở ca → 409 `NO_OPEN_SHIFT`.
- AC2. Trừ vào bill 400.000: bill trả đủ, két không tăng, còn giữ 100.000. Gửi lại → một lần trừ.
- AC3. Trừ quá số còn thiếu → 409 `OVERPAID`; quá số cọc còn lại → 409 `DEPOSIT_TOO_SMALL`. Hai máy cùng trừ một khoản cọc → tổng trừ không quá số đang giữ.
- AC4. Xin trả 100.000: két của ca giảm ngay, số còn lại không dùng được cho bill khác. Duyệt → khoản cọc xong. Từ chối trước khi đóng ca → két và khoản cọc trở lại như cũ. Người xin không tự duyệt được.
- AC5. Giữ cọc: thu ngân → 403; quản lý → số dư về 0, két không đổi, có lý do trong nhật ký, doanh thu món không đổi.
- AC6. Hoàn bill đã trừ cọc → tiền mặt ra, có người duyệt.
- AC7. Gắn cọc với lần đặt bàn: cùng cửa hàng, nếu không → 404. Hủy hay ghi không tới không tự động tới tiền cọc; danh sách cọc vẫn hiện khoản đó.
- AC8. Đơn của sàn không trừ cọc → 409 `MARKETPLACE_NO_DEPOSIT`.
- AC9. Khoản đã hết số dư quá 30 ngày thì xóa tên, số điện thoại. Nhật ký không có tên, số điện thoại.
- AC10. Tenant khác, cửa hàng khác → 404. Bếp, kho, phục vụ, tài xế → 403. Role ứng dụng không sửa, không xóa được sổ cọc.
- AC11. Đóng ca đếm mù như cũ; bản kết quả ca có dòng nhận cọc, trả cọc, trừ cọc.

## Lạm dụng
- **Nhận cọc rồi không ghi:** khách không thấy khoản cọc trong hệ thống. Khi khách tới, bill không có cọc để trừ nên lộ ngay. Nên cho khách xem màn hình lúc ghi.
- **Trả cọc khống để lấy tiền két:** cần người khác duyệt, tên khách hiện lúc duyệt.
- **Ghi "giữ cọc" rồi lấy tiền:** thu ngân không làm được; két vẫn tính khoản đó nên lấy tiền là lệch ca.
- **Trừ cọc của khách này cho bill khác:** sổ ghi người làm và bill. Cọc gắn với lần đặt bàn thì có cảnh báo R13 ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)); cọc không gắn thì không.
- **Partner, tenant khác:** không có quyền, RLS chặn.

## Dữ liệu và API
Migration V40, module `payment`:
- `deposit` (tên, số điện thoại, việc, lần đặt bàn, số nhận) và `deposit_entry` (`TAKEN`, `USED`, `RETURNED`, `RESTORED` khi không được duyệt trả, `KEPT`; chỉ ghi thêm).
- `cash_movement.kind` thêm `DEPOSIT_IN`, `DEPOSIT_OUT`; `payment.method` thêm `DEPOSIT`.

Dưới `/api/v1/stores/{storeId}`: `GET deposits` · `GET deposits/bookings` (chỉ mã lần đặt bàn có cọc, phục vụ xem được) · `PUT deposits/{id}` · `PUT deposits/{id}/uses/{paymentId}` · `PUT deposits/{id}/returns/{movementId}` · `PUT deposits/{id}/kept`. Duyệt trả cọc: API duyệt chi đang có. Thứ tự khóa: đơn → khoản cọc → ca → nhật ký.

## Dữ liệu cá nhân
Tên, số điện thoại để tìm đúng người khi trả. Xóa 30 ngày sau khi hết số dư.

## Phát hành
Chỉ thêm. Lùi bản được khi chưa có khoản cọc nào.

## Câu hỏi còn mở
- Kế toán: cọc bị giữ là thu nhập gì, có xuất hóa đơn không; hóa đơn lập lúc nhận cọc hay lúc bán (Điều 9 NĐ 254).
- Có mức cọc tối đa phải chủ quán duyệt không? Hiện không giới hạn.

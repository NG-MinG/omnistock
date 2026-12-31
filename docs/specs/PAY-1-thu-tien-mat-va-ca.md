# PAY-1, PAY-3, PAY-6: Thu tiền mặt, ca và hoàn tiền

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 22/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, duyệt, migration)

## Vấn đề
Cuối ca thu ngân đếm két, thiếu tiền mà không biết thiếu ở đâu: do thối nhầm, do chi mua đá quên ghi, hay do bán không nhập máy.

## Phạm vi
Làm: ngăn tiền, mở ca, thu tiền mặt cho đơn, thu khác, chi khác, nộp két, hoàn tiền mặt có duyệt, đếm mù và đóng ca, tổng quan trong ngày.

Không làm: **chuyển khoản, thẻ, ví**. Theo luật dự án, chuyển khoản chỉ được ghi "đã trả" từ tín hiệu ngân hàng; việc đó chờ P0-13. Không có nút "đã nhận chuyển khoản" tạm thời, vì đó chính là lỗ hổng F-20. Cũng không làm: khách nợ, cọc, hóa đơn điện tử, giảm giá, làm tròn tiền mặt, chốt ngày ba chiều (P1-05).

## Quy tắc
1. Ca gắn với một ngăn tiền. Mỗi ngăn một ca mở; mỗi người một ca mở ở một cửa hàng.
2. Thu tiền phải có ca đang mở **của chính người thu**. Tiền vào ca đó.
3. Thu không quá số còn thiếu của đơn. Trả làm nhiều lần được. Tiền khách đưa phải đủ; máy tính tiền thối.
4. Tiền mặt phải có = đầu ca + thu bán hàng + thu khác − chi khác − hoàn − nộp két.
5. **Đếm mù:** khi ca còn mở, API không trả số phải có, kể cả cho người đang giữ ca. Gửi số đếm xong mới thấy số phải có và chênh lệch. Số đếm không sửa được. "Trong ngày" cũng không hiện tổng tiền mặt của ca đang mở.
6. Thu khác, chi khác, nộp két có lý do và người duyệt khác người làm, trừ khoản chi nhỏ trong mức chủ đã đặt ([TEN-9](TEN-9-cau-hinh.md), quy tắc 11). Đang chờ duyệt thì vẫn tính vào số phải có, vì tiền đã rời két thật. Bị từ chối thì không tính, nên thành khoản thiếu của ca. Ca đã đóng thì quyết định chỉ ghi lại, không đổi số của ca. Chi khác có thể ghi trả cho một nhà cung cấp; duyệt xong thì nợ giảm ([INV-5](INV-5-nhap-hang-cong-no-gia-von.md)).
7. Hoàn tiền: xin, rồi quản lý hoặc chủ khác duyệt. Tiền ra từ ca của **người xin**; ca đó đã đóng thì không duyệt được. Tổng hoàn không quá số đã thu của đơn.
8. Người xin không tự duyệt, trừ ngoại lệ một chủ ở [08, mục 9](../08-nghiep-vu-chuan.md#9-ai-được-làm-gì).
9. Giao dịch, hoàn, ca đã đóng không sửa, không xóa. Sai thì hoàn rồi thu lại.

## Quyền
Thu tiền, mở và đóng ca của mình: chủ, quản lý, thu ngân. Đóng ca của người khác: quản lý, chủ, có nhật ký (người giữ ca về mất). Duyệt: quản lý, chủ. Tổng quan trong ngày: quản lý, chủ.

## Tiêu chí chấp nhận
- AC1. Gửi lại cùng một lần thu (cùng UUID) → thu một lần. Cùng UUID khác số tiền → 409.
- AC2. Hai người cùng thu đủ một đơn → một lần thu, người sau nhận 409.
- AC3. Chưa mở ca, hoặc ca mở ở cửa hàng khác → 409.
- AC4. Số phải có đúng công thức ở quy tắc 4.
- AC5. Không phản hồi nào của ca đang mở chứa số phải có hay tổng tiền đã thu.
- AC6. Đóng ca gửi lại cùng số đếm → kết quả cũ; số đếm khác → 409.
- AC7. Người xin tự duyệt hoàn tiền hoặc chi khác → 409. Một chủ duy nhất, không có quản lý → được.
- AC8. Hoàn hai lần song song → tổng hoàn không quá số đã thu.
- AC9. Đơn thu đủ và món đã phục vụ hết → đóng bàn được; thiếu tiền → 409.
- AC10. Role ứng dụng không sửa, không xóa được giao dịch.
- AC11. Cửa hàng khác, tenant khác → 404. Phục vụ, bếp thu tiền → 403.

## Lạm dụng
- F-01 thu rồi hủy: hủy sau khi thu bị chặn (DIN-1 AC12), phải qua hoàn tiền có duyệt.
- F-07 hoàn khống: có người duyệt khác, gắn đơn, vào nhật ký. Hoàn mà không có hàng về: luật R4, xem [ORD-6](ORD-6-doi-tra-hang.md).
- F-08 bù trừ giữa các ca: đếm mù, mỗi ca một số lệch, không tự bù.
- Thu ngân đoán số phải có bằng cách cộng bill: vẫn làm được bằng giấy; đếm mù chỉ chặn việc nhìn thẳng.

## Dữ liệu và API
Module `payment`: `cash_drawer`, `cash_shift`, `cash_movement`, `payment`, `refund`. `sales_order.paid` và `refunded` do `payment` báo sang qua `ordering.Orders` trong cùng transaction; test so với sổ giao dịch.

API dưới `/api/v1/stores/{storeId}`: `drawers`, `shifts/mine`, `shifts/{id}` (mở), `shifts/{id}/count` (đếm và đóng), `shifts/{id}/movements/{movementId}`, `orders/{orderId}/payments/{id}`, `payments/{id}/refunds/{refundId}`, `cash-approvals`, `refunds/{id}/decision`, `cash-movements/{id}/decision`, `days/{date}`.

## Phát hành
Migration V5 chỉ thêm bảng. Quán chỉ nhận tiền mặt mới dùng được trọn vẹn; quán có chuyển khoản phải chờ PAY-2.

## Câu hỏi còn mở
- Quán có cần đơn trả một phần tiền mặt, một phần chuyển khoản ngay từ đầu không? Hỏi ở P0-18.

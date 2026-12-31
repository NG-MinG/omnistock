# ORD-7: Giảm giá và món tặng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, quyền, migration)

## Vấn đề
Khách quen được bớt, món ra chậm được đền. Chưa có chỗ ghi thì nhân viên xin hủy món để tặng, hoặc thu thiếu rồi bù tay. Cả hai làm sai số bán, giá vốn và che được việc giảm khống (F-04).

## Phạm vi
Làm: giảm toàn đơn theo phần trăm hoặc số tiền; tặng món (cả dòng hay một số phần); hạn mức theo vai trò từng cửa hàng; duyệt khi vượt mức; hiện trên bill, trang khách và "Trong ngày".

Không làm: voucher, đổi điểm (nay có ở [CRM-2](CRM-2-diem-hang-voucher.md)), giảm giá một phần cho một món, phí dịch vụ ([DIN-5](DIN-5-phi-dich-vu.md)), cảnh báo riêng cho giảm giá. **Chưa phân bổ** phần giảm về từng dòng món: chỉ hóa đơn (P0-14) và trả hàng cần tới; số đã lưu đủ để tính lại.

## Quy tắc
1. Thứ tự tính theo [08, mục 3](../08-nghiep-vu-chuan.md#3-tính-tiền): cộng món chưa hủy → trừ món tặng → trừ giảm toàn đơn. Phần trăm tính trên số **sau khi trừ món tặng**, làm tròn nửa lên về đồng. Giảm theo số tiền không vượt quá số đó, nên tổng không bao giờ âm.
2. Mỗi đơn có nhiều nhất một khoản giảm toàn đơn còn hiệu lực. Muốn đổi mức thì bỏ khoản cũ rồi làm khoản mới.
3. Giảm theo phần trăm đi theo đơn: gọi thêm hoặc hủy món thì số giảm tính lại.
4. Mỗi khoản có lý do chọn từ danh sách. "Khác" thì phải ghi rõ.
5. **Hạn mức** là tổng mọi khoản giảm của đơn, tính cả món tặng, chia cho tổng món chưa hủy. Bàn có nhiều bill thì tính trên cả nhóm bill. Mặc định thu ngân **0%**, quản lý **20%**; chủ quán đổi được theo từng cửa hàng. Chủ quán không có hạn mức.
6. Trong hạn mức và bill **chưa in tạm tính** thì có hiệu lực ngay. Ngược lại là yêu cầu chờ duyệt, tổng tiền chưa đổi.
7. Người duyệt là quản lý hoặc chủ, khác người xin, trừ ngoại lệ một chủ. Quản lý chỉ duyệt được khi tổng giảm nằm trong hạn mức quản lý; quá thì chủ duyệt. Chủ quán tự làm thì có hiệu lực ngay, kể cả sau khi in.
8. Không giảm được dưới số khách đã trả: phải hoàn tiền trước.
9. Bỏ khoản giảm làm bill tăng lại: chủ, quản lý, thu ngân làm được khi đơn còn mở. Bản ghi giữ nguyên, thêm người bỏ và giờ bỏ.
10. Đang chờ duyệt giảm giá thì chưa đóng được bàn. Một món không vừa chờ hủy vừa chờ tặng.
11. Phục vụ và bếp không giảm giá, không tặng món.

## Tiêu chí chấp nhận
- AC1. Với dữ liệu ngẫu nhiên (gọi, tặng, giảm, hủy, bỏ giảm xen kẽ), tổng đơn = số tính tay theo quy tắc 1, và giống nhau ở đơn, sơ đồ bàn, danh sách đơn, trang khách.
- AC2. Thu ngân mặc định xin giảm → chờ duyệt, tổng không đổi. Đúng bằng hạn mức → có hiệu lực ngay; hơn 1% → chờ duyệt.
- AC3. Chia nhỏ thành nhiều lần tặng để né hạn mức → lần vượt mức phải chờ duyệt.
- AC4. Sau khi in tạm tính, thu ngân và quản lý đều phải có người khác duyệt.
- AC5. Người xin tự duyệt → 409 `OWN_REQUEST`. Quản lý duyệt khoản vượt hạn mức của mình → 409 `NEEDS_OWNER`. Phục vụ, bếp → 403.
- AC6. Gửi lại cùng một khoản (cùng UUID) → một khoản. Cùng UUID khác nội dung → 409. Duyệt hai lần → một lần.
- AC7. Hai người cùng giảm một đơn → một khoản có hiệu lực, người sau nhận 409 `DISCOUNT_EXISTS`.
- AC8. Giảm khiến tổng nhỏ hơn số đã thu → 409 `REFUND_FIRST`; kiểm cả lúc duyệt. Hủy món cũng kiểm theo tổng đã giảm.
- AC9. Tặng 1 trong 3 phần thì tách dòng. Đơn tặng hết đóng được với 0đ và là đơn hoàn tất, không phải đơn hủy.
- AC10. Đang chờ duyệt → không đóng được đơn (`DISCOUNT_PENDING`). Đơn đã đóng → không giảm, không bỏ giảm.
- AC11. Role ứng dụng không xóa được khoản giảm, không sửa được số tiền, phần trăm, lý do, người xin.
- AC12. Cửa hàng khác, tenant khác → 404. Chỉ chủ quán đổi hạn mức.

## Ca lỗi
Mất mạng sau khi bấm: gửi lại cùng UUID. Hai người cùng thao tác: mọi lệnh khóa đơn trước nên lần lượt. Đơn đổi trong lúc chờ duyệt: hạn mức và số đã thu tính lại lúc duyệt.

## Lạm dụng
1. **Giảm khống sau khi khách trả đủ (F-04):** thu tiền trong máy rồi thì quy tắc 8 chặn. Khách trả tiền mặt nhưng chưa bấm thu: bill thường đã in, nên quy tắc 6 bắt có người thứ hai.
2. **Không in tạm tính để né duyệt:** vẫn vướng hạn mức; thu ngân mặc định 0%.
3. **Quản lý và thu ngân thông đồng:** chủ quán thấy tổng giảm giá ở "Trong ngày" và từng đơn; nhật ký có người xin, người duyệt. Chưa có luật cảnh báo tự động.
4. **Giảm số tiền cố định trong hạn mức rồi hủy bớt món để tỷ lệ tăng lên:** từng lần hủy đều phải có người khác duyệt.
5. **Tặng món đã nấu thay cho hủy:** món vẫn là đã bán với giá 0, không mất khỏi bill.

## Dữ liệu và API
Migration V9, module `ordering`:
- `order_discount` (đơn, dòng nếu là món tặng, phần trăm hoặc số tiền, lý do, trạng thái `PENDING/APPROVED/REJECTED/REMOVED`, người và giờ của từng bước). Chỉ mục duy nhất: một khoản toàn đơn đang chờ hoặc có hiệu lực mỗi đơn; một yêu cầu tặng chờ mỗi dòng.
- `order_line.gift_id` trỏ tới khoản tặng đang có hiệu lực. Dòng tách ra vì hủy một phần vẫn giữ.
- `sales_order.discount`: tổng giảm hiện tại, tính lại trong cùng transaction mỗi khi đơn đổi, để sơ đồ bàn và báo cáo ngày không phải cộng lại từng đơn.
- `discount_policy` (cửa hàng, hạn mức thu ngân, hạn mức quản lý). Không có dòng nghĩa là mặc định.

Dưới `/api/v1/stores/{storeId}`: `PUT orders/{id}/discounts/{discountId}`, `PUT order-lines/{id}/gifts/{discountId}`, `GET discounts` (đang chờ duyệt), `PUT discounts/{id}/decision`, `PUT discounts/{id}/removed`, `GET` và `PUT discount-policy`.

## Dữ liệu cá nhân và pháp lý
Không thu thêm dữ liệu khách. ⚖️ Cách ghi giảm giá và món tặng trên hóa đơn: **chưa xác minh**, hỏi cùng L5 trước khi làm P0-14.

## Phát hành
Migration V9 thêm bảng và cột có mặc định, đơn cũ có giảm giá bằng 0. Muốn lùi về bản cũ thì phải không còn đơn đang mở có giảm giá, vì bản cũ không trừ phần giảm.

## Câu hỏi còn mở
- Mức mặc định 0% và 20% là ước đoán; chỉnh sau khi quan sát quán thật (P0-18).
- Có cần chặn riêng số tiền tối đa cho đơn lớn, ngoài phần trăm, không?

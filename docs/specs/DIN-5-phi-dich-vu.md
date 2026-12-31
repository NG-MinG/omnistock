# DIN-5: Phí dịch vụ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, migration)

## Vấn đề
Quán thu phí dịch vụ 5% phải tự cộng tay, hoặc tạo một "món" phí rồi sửa số mỗi khi khách gọi thêm. Dễ sai, và khách không biết trước.

## Phạm vi
**Làm:** một mức phần trăm cho mỗi cửa hàng, chỉ áp cho đơn tại bàn; hiện trên bill, trang khách, danh sách đơn, báo cáo.

**Không làm:**
- Phụ thu theo bàn hoặc phòng: làm riêng ở [phụ thu bàn](DIN-5-phu-thu-ban.md).
- Phí giao (ORD-3), phụ thu ngày lễ, bỏ phí cho riêng một đơn (dùng giảm giá, đã có hạn mức và người duyệt).

## Quy tắc
1. Phí = phần trăm × (tổng món − mọi khoản giảm), làm tròn nửa lên về đồng. Đúng bước 4 của [08, mục 3](../08-nghiep-vu-chuan.md#3-tính-tiền). Khách trả = tổng món − giảm + phí.
2. Mức từ 0 đến 30, số nguyên; 0 là không thu. Mặc định 0. Trần 30 để chặn gõ nhầm.
3. Chỉ chủ quán đổi mức. Mỗi lần đổi ghi nhật ký mức cũ, mức mới.
4. Đơn **giữ mức lúc mở bàn**. Đổi mức không làm đổi bill đang mở hay đã đóng.
5. Bán mang đi và bán ở quầy không có phí.
6. Phí tính lại mỗi khi gọi thêm, hủy món, giảm giá, bỏ giảm giá, chuyển món. Tặng hết món thì phí bằng 0.
7. Bill tách ra giữ mức của bill gốc. Chuyển món giữa hai bill khác mức thì bill nhận dùng **mức thấp hơn**, để khách không trả nhiều hơn mức đã thấy.
8. Hạn mức giảm giá tính trên tiền món, không tính phí. Mọi phép so với số khách đã trả thì tính cả phí.
9. Khách thấy mức phí **trước khi gọi món** ở trang quét QR, và thấy số tiền phí trên bill.
10. Báo cáo: tiền bán gồm phí và có dòng riêng cho phí. Lãi gộp theo món không tính phí là tiền bán món.
11. Trả hàng chỉ hoàn tiền món, không hoàn phí. Muốn hoàn phí thì làm một lần hoàn tiền riêng, có người duyệt.

## Tiêu chí chấp nhận
- AC1. Ví dụ trong 08: 2 phở 60.000, 1 bia 30.000, giảm 10%, phí 5% → phí 6.750, khách trả 141.750.
- AC2. Với dữ liệu ngẫu nhiên (gọi, hủy, tặng, giảm, bỏ giảm), tổng = tính tay theo quy tắc 1, giống nhau ở đơn, sơ đồ bàn, danh sách đơn, trang khách, lúc thu tiền.
- AC3. Đổi mức khi bàn đang mở → bill cũ giữ mức cũ, bàn mở sau dùng mức mới.
- AC4. Mang đi, bán quầy → phí 0.
- AC5. Tách bill, gộp bill cùng mức → tổng cả bàn không đổi (giá là bội của 100). Khác mức → bill nhận dùng mức thấp.
- AC6. Thu thiếu đúng phần phí → không đóng được bàn. Thu đủ → đóng được, két khớp.
- AC7. Không phải chủ quán đổi mức → 403. Cửa hàng khác, tenant khác → 404. Mức âm, trên 30, thiếu → 400.
- AC8. Khách quét QR thấy mức phí khi bàn chưa mở, và thấy tiền phí sau khi gọi.
- AC9. Báo cáo: tổng theo ngày, giờ, loại, người vẫn bằng tiền bán; phí đứng riêng; lãi gộp không tính phí.
- AC10. Đơn cũ và quán không bật phí → mọi số như trước.

## Lạm dụng
- **Thu ngân tắt phí rồi giữ phần chênh:** không có quyền đổi mức; mức đã chốt lúc mở bàn.
- **Bỏ phí cho người quen:** phải đi qua giảm giá, có hạn mức, lý do và người duyệt.
- **Chuyển món sang bill mở trước khi bật phí để né phí:** chỉ được khi còn bill mở từ trước lúc chủ quán đổi mức; nhật ký ghi từng lần chuyển.
- **Quán thu phí mà khách không biết:** trang khách luôn hiện mức. Bảng giá giấy là việc của quán.

## Dữ liệu và API
Migration V23, module `ordering`: bảng `service_charge` (cửa hàng, phần trăm); `sales_order.service_percent`, `sales_order.service_fee` mặc định 0. Số phí lưu sẵn như số giảm giá.

`GET` và `PUT /api/v1/stores/{storeId}/service-charge`. Thêm `servicePercent`, `serviceFee` vào đơn, đơn của khách; `servicePercent` vào trang bàn của khách; `serviceFees` vào báo cáo và "Trong ngày".

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. ⚖️ Thuế suất của phí dịch vụ, cách ghi trên hóa đơn và nghĩa vụ niêm yết: **chưa xác minh**, hỏi cùng L5 trước P0-14.

## Phát hành
Cột có mặc định nên chạy được song song với bản cũ khi chưa quán nào bật phí. Lùi về bản cũ khi đang có bill tính phí thì bản cũ thu thiếu phần phí: đặt mức về 0 và đóng hết bill trước.

## Câu hỏi còn mở
- Quán có cần miễn phí dịch vụ theo khu hay theo giờ không: hỏi ở P0-18.

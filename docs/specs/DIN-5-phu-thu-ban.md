# DIN-5: Phụ thu bàn

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, migration)

## Vấn đề
Phòng riêng, bàn ngoài trời có khoản thu thêm cố định. Hiện phải bán như một món: quên thêm thì mất tiền, và khách không biết trước.

## Phạm vi
**Làm:** một số tiền cố định cho mỗi bàn; tự vào bill khi mở bàn; hiện trên sơ đồ, bill, trang khách, báo cáo; chủ quán hoặc quản lý bỏ được cho một bill.

**Không làm:** tính theo giờ (đã có [đặc tả riêng](DIN-5-tinh-gio.md)), theo đầu người, theo ngày lễ. Phần trăm thì đã có [phí dịch vụ](DIN-5-phi-dich-vu.md).

## Quy tắc
1. Khách trả = tổng món − giảm + phí dịch vụ + phụ thu. Phụ thu không bị giảm giá theo phần trăm và không chịu phí dịch vụ.
2. Phụ thu từ 0 đến 10.000.000 đồng, số nguyên; mặc định 0. Chủ quán, quản lý đặt ở phần sửa bàn, có nhật ký.
3. Số tiền **chốt lúc mở bàn**. Sửa bàn không làm đổi bill đang mở hay đã đóng.
4. Bill chưa có món, hoặc đã hủy hết món mà cả bàn không ai dùng gì, thì không thu.
5. Tách bill: phụ thu ở lại bill gốc. Dồn bill: cộng lại. Tổng cả bàn không đổi. Hủy hết món ở bill gốc nhưng bill khác của bàn vẫn có món thì bill gốc vẫn thu.
6. Chuyển sang bàn có phụ thu cao hơn số đã chốt: cộng thêm phần chênh. Sang bàn thấp hơn: giữ nguyên.
7. Gộp thêm bàn trống có phụ thu: cộng vào bill của nhóm. Tách bàn ra không tự trừ.
8. Chủ quán hoặc quản lý bỏ phụ thu của một bill đang mở, phải ghi lý do, có nhật ký. Khách đã trả khoản đó thì hoàn tiền trước. Bỏ rồi vẫn cộng thêm nếu sau đó chuyển sang bàn đắt hơn.
9. Khách thấy phụ thu **trước khi gọi món** ở trang quét QR, và thấy dòng riêng trên bill.
10. Báo cáo: tiền bán gồm phụ thu và có dòng riêng. Lãi gộp theo món không tính phụ thu. Trả hàng không hoàn phụ thu.

## Tiêu chí chấp nhận
- AC1. Bàn phụ thu 50.000, món 150.000, giảm 10%, phí 5% → khách trả 135.000 + 6.750 + 50.000 = 191.750. Thu thiếu phụ thu → không đóng được bàn; thu đủ → đóng được.
- AC2. Sửa phụ thu khi bàn đang mở → bill giữ số cũ, bàn mở sau dùng số mới.
- AC3. Bàn mở mà chưa gọi, hoặc hủy hết món → đóng được, không thu, đơn là đơn hủy.
- AC4. Tách rồi dồn bill → tổng cả bàn không đổi. Hủy hết món ở bill gốc, bill kia còn món → bill gốc vẫn thu và đóng thành đơn hoàn tất.
- AC5. Chuyển bàn 50.000 → 80.000: thêm 30.000; về lại bàn 0: vẫn 80.000. Bấm lại không cộng hai lần.
- AC6. Gộp bàn trống 80.000 → thêm 80.000; bấm lại không cộng hai lần. Gộp hai bàn đang có khách về một bill → cộng cả hai.
- AC7. Bỏ phụ thu: thu ngân, phục vụ → 403; thiếu lý do → 400; quản lý → về 0, một dòng nhật ký, bấm lại không ghi thêm; đã thu tiền → 409; đơn đã đóng → 409; người ngoài quán → 403; cửa hàng khác, tenant khác → 404.
- AC8. Khách quét QR thấy phụ thu khi bàn chưa mở, và thấy trên bill sau khi gọi.
- AC9. Báo cáo: tổng theo ngày, giờ, loại, người vẫn bằng tiền bán; phụ thu đứng riêng; lãi gộp không tính.
- AC10. Số âm hoặc quá 10.000.000 → 400. Máy bản cũ sửa bàn mà không gửi phụ thu → giữ nguyên số đang có. Bàn cũ → 0.

## Lạm dụng
- **Mở ở bàn thường rồi cho ngồi phòng riêng:** hệ thống không biết khách ngồi đâu; quản lý nhìn sơ đồ. Chuyển bàn đúng cách thì tự cộng.
- **Chuyển sang bàn thường trước khi thu để bớt phụ thu:** không bớt (quy tắc 6).
- **Bỏ phụ thu cho người quen, hoặc thu rồi giữ:** chỉ quản lý trở lên bỏ được, có lý do và nhật ký; khoản đã thu thì không bỏ được.
- **Khách không biết trước:** trang khách luôn hiện.
- **Tenant khác:** RLS như bảng bàn và đơn.

## Dữ liệu và API
Migration V29: `dining_table.surcharge`, `table_session.surcharge` (số đã chốt của lượt khách), `sales_order.surcharge` (số đã chốt của bill), `sales_order.surcharge_due` (số đang thu; 0 khi chưa có món).

`surcharge` thêm vào bàn, sơ đồ, đơn, trang bàn và bill của khách; `surcharges` vào báo cáo và "Trong ngày". `PUT /api/v1/stores/{storeId}/orders/{id}/surcharge-waived`, thân `{reason}`.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. ⚖️ Thuế suất, cách ghi trên hóa đơn, nghĩa vụ niêm yết phụ thu: **chưa xác minh**, hỏi cùng L5 trước P0-14.

## Phát hành
Cột có mặc định 0. Lùi về bản cũ khi có bill mang phụ thu thì bản cũ thu thiếu: đặt phụ thu về 0 và đóng hết bill trước.

## Câu hỏi còn mở
- Tính phòng theo giờ: đã làm ở [DIN-5 tính giờ](DIN-5-tinh-gio.md).

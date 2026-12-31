# RSK-2, RSK-3: Cảnh báo bất thường và báo tin cho chủ quán

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 22/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (không đổi tiền, đơn; có dữ liệu về nhân viên)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Món bị hủy sau khi đã đưa bill, ca thiếu tiền lặp lại, một người hủy nhiều hơn hẳn người khác: từng việc nhỏ thì không ai để ý, cộng lại là tiền mất. Nhân viên thấy việc sai nhưng ngại nói qua quản lý, nhất là khi việc đó liên quan tới quản lý.

## Phạm vi
Làm: luật R1, R2, R3, và từ 23/12/2026 R9 (giảm giá sau tạm tính), R10 (hao hụt kho), R4 (hoàn tiền không có hàng về), từ 24/12/2026 R11 (một khách tích điểm quá dày), R12 (dừng giờ lâu trước khi đóng bàn), R13 (trừ cọc vào bill khác), từ 28/12/2026 R14 (một khách mua giá nhóm quá dày), từ 29/12/2026 R15 (đóng bàn thiếu vé buffet, [DIN-9](DIN-9-ve-buffet.md)), từ 30/12/2026 R16 (đơn sàn bán dưới giá kênh, [CHN-7](CHN-7-nhap-don-tu-file-san.md)), ở [03, mục 2.4](../03-chong-gian-lan-pha-hoai.md#24-luật-cảnh-báo-ban-đầu-p1); danh sách cảnh báo có kết luận; nhân viên báo tin thẳng cho chủ quán.

Không làm, vì chưa có dữ liệu nguồn: R5 (thiết bị POS), R6 (tài khoản nhận tiền), R7 (hồ sơ khách), R8 (hóa đơn). Cũng không làm: đổi ngưỡng theo quán, báo qua Zalo hay email, tạm giữ tiền, khách báo bill sai (làm sau, ở [RSK-3](RSK-3-khach-bao-bill-sai.md)).

## Quy tắc
1. **R1, cao.** Tổng giá trị món được duyệt hủy **sau lần in tạm tính đầu tiên** của một bàn từ 100.000đ. Tính tổng mọi bill của bàn, nên chia nhỏ thành nhiều lần hủy hay [tách ra nhiều bill](DIN-1-gop-ban-tach-bill.md) vẫn bị thấy. Chủ một mình tự xin tự duyệt thì không cảnh báo.
2. **R2, trung bình.** Trong 7 ngày kinh doanh gần nhất, tỷ lệ đơn có món hủy theo yêu cầu của một người từ 3 lần trung vị của những người cùng cửa hàng. Chỉ so khi có từ 3 người, mỗi người từ 20 đơn; người bị nêu có từ 5 đơn hủy. "Đơn của một người" là đơn người đó gửi món hoặc xin hủy món.
3. **R3, trung bình.** Ca vừa đóng lệch từ 50.000đ, thừa hay thiếu, và là lần thứ 3 trở lên trong 5 ca gần nhất của người đó.
   - **R9, cao.** Bill của một bàn giảm từ 100.000đ trở lên **sau lần in tạm tính đầu tiên**. Tính số giảm tăng thêm trừ số giảm đã bỏ, cộng mọi bill của bàn, nên bỏ khoản cũ rồi giảm lại đúng bằng thế thì không tính. Khoản chủ quán tự cho hoặc tự duyệt không gây cảnh báo, nhưng vẫn nằm trong tổng khi quản lý duyệt khoản sau.
   - **R10, trung bình.** Trong 30 ngày kinh doanh, một nguyên liệu ở một cửa hàng mất từ 10% trở lên. Mất = xuất hỏng, hết hạn, đổ vỡ, mất, khác + đếm thiếu − đếm thừa. Mẫu số = mất + đã bán. Hàng bán từ trước kỳ mà hủy, trả trong kỳ thì "đã bán" tính là 0, không âm. Chỉ xét khi đã bán từ 50 phần món có nguyên liệu đó. Món nấu rồi bị hủy không tính, vì đã có R1, R2. Một người vừa lập vừa duyệt mọi phiếu (chủ làm một mình) thì không cảnh báo.
   - **R4, cao.** Một đơn **đã hoàn tất** được hoàn tiền mà không có hàng về, cộng dồn từ 100.000đ. Tính cả hoàn tay lẫn phiếu trả ghi "không nhận lại"; quy tắc đầy đủ ở [ORD-6](ORD-6-doi-tra-hang.md). Chủ một mình tự duyệt thì không cảnh báo.
   - **R11, trung bình.** Một khách tích điểm ở từ 3 bill trong một ngày kinh doanh tại một cửa hàng. Nêu tên khách, số bill, tổng tiền và những người đã gắn khách. Điểm vẫn tích bình thường ([CRM-2](CRM-2-diem-hang-voucher.md)).
   - **R12, trung bình.** Trong 7 ngày, một người có từ 3 lượt dừng giờ mà **từ 30 phút sau bàn mới đóng**, và số đó từ 10% số lượt người đó dừng ở cửa hàng. Kèm tiền giờ ước tính của các khoảng đó. Tính cả lần quản lý sửa giờ kết thúc sớm hơn. Không tính đoạn bị chốt vì khách sang bàn khác, và lượt đã cho chạy tiếp. Người dừng là chủ quán thì không cảnh báo.
   - **R13, cao.** Cọc gắn với một lần đặt bàn được trừ vào bill **không phải của lượt khách đó**, cộng mọi lần của khoản cọc từ 100.000đ. Khách chưa được nhận bàn, đã hủy hay không tới thì mọi bill đều là bill khác. Khách chuyển, gộp bàn thì bill vẫn là của họ. Chủ quán tự làm thì không cảnh báo.
   - **R14, trung bình.** Một khách mua từ 3 bill theo giá nhóm trong một ngày kinh doanh tại một cửa hàng. Khách sỉ ít khi mua nhiều lần một ngày, nên có thể tên họ bị chọn cho khách lẻ để lấy phần chênh. Nêu khách, số bill, tiền rẻ hơn giá thường và người lập bill. Không tính chuyến giao của báo giá, bill chủ quán tự lập. Bill vẫn bán bình thường ([CAT-11](CAT-11-gia-theo-nhom-khach.md)).
   - **R16, trung bình.** Trong một lần nhập đơn từ file sàn, có đơn mà một dòng hoặc cả đơn sau voucher của shop thấp hơn giá kênh từ 30%. Mỗi lần nhập một cảnh báo, nêu số đơn, tổng tiền thấp hơn, mức thấp nhất và người nhập. Đơn vẫn ghi. Chủ quán tự nhập vẫn có cảnh báo, vì cũng có thể là chọn nhầm cột tiền ([CHN-7](CHN-7-nhap-don-tu-file-san.md)).
4. R16 xét khi ghi từng đơn; R12, R15 xét khi đóng bàn; R13 xét khi trừ cọc; R11, R14 xét khi bill đóng; R4 xét khi duyệt hoàn; R1 xét khi duyệt hủy; R2, R3 xét khi đóng ca; R9 xét khi duyệt giảm giá; R10 xét khi phiếu xuất hoặc kiểm kê có hiệu lực. Ghi trong cùng transaction với việc gây ra nó.
5. Mỗi luật và mỗi đối tượng chỉ có một cảnh báo chưa kết luận; có thêm sự việc thì cập nhật số. Đã kết luận mà lại xảy ra thì thành cảnh báo mới. Riêng R2 không nhắc lại một người, R10 không nhắc lại một nguyên liệu, R12 không nhắc lại một người, R11 và R14 không nhắc lại một khách, trong 7 ngày.
6. Cảnh báo nêu sự việc, **không kết tội**. Kết luận là: đúng có vấn đề, không có vấn đề, không rõ. Kết luận không sửa được, có nhật ký.
7. Quản lý không thấy và không kết luận được cảnh báo có mình trong đó. Chủ quán thấy tất cả.
8. Báo tin chỉ chủ quán đọc được. Người báo chọn cho hiện tên hay không. Hệ thống vẫn lưu người gửi để chống phá, và giao diện nói rõ là quán ít người thì chủ có thể đoán ra. Mỗi người tối đa 10 tin một ngày.

## Tiêu chí chấp nhận
- AC1. Hủy 60.000đ rồi 50.000đ sau khi in tạm tính → một cảnh báo R1 110.000đ. Hủy trước khi in không tính.
- AC2. In lại tạm tính sau khi hủy không làm mất phần đã hủy trước đó.
- AC3. Đã kết luận R1 rồi lại hủy tiếp ở đơn đó → cảnh báo mới.
- AC4. Ba ca lệch từ 50.000đ trong 5 ca → R3 ở ca thứ ba, không sớm hơn. Ca khớp tiền không tạo cảnh báo.
- AC5. R2 đúng ngưỡng: đủ 3 lần trung vị thì có, dưới thì không; dưới 20 đơn hoặc dưới 3 người thì không.
- AC6. Quản lý đã duyệt món hủy không thấy cảnh báo đó, và kết luận thì nhận 404. Quản lý khác thấy.
- AC7. Kết luận lại cùng nội dung → như cũ; khác nội dung → 409.
- AC8. Quản lý không đọc được báo tin. Tin giấu tên không trả tên người gửi cho chủ quán.
- AC9. Gửi lại cùng một tin (cùng UUID) → một tin; khác nội dung → 409. Quá 10 tin một ngày → 409.
- AC11. Sau khi in tạm tính, quản lý duyệt giảm 60.000đ rồi duyệt tặng món 50.000đ → một cảnh báo R9 110.000đ. Giảm trước khi in không tính. Bỏ khoản 100.000đ rồi giảm lại 100.000đ không tính.
- AC12. Chủ quán duyệt giảm 200.000đ sau khi in → không có R9.
- AC13. Bán 50 phần dùng 100 g, xuất hỏng 555 g → chưa có R10 (dưới 10%); đếm thiếu thêm 1 g → có R10, ghi 556 g, 10%. Bán 49 phần thì không.
- AC14. Người lập và người duyệt phiếu, nếu là quản lý, không thấy R10 đó. Kết luận xong mà lại mất tiếp trong 7 ngày thì không nhắc.
- AC15. Hai lượt dừng giờ 40 phút trước khi đóng bàn, một lượt 29 phút → chưa có R12; thêm một lượt 45 phút → R12 ghi 3 trên 4 lượt, 250.000đ ở bàn 120.000đ một giờ. 3 trên 31 lượt → không; 4 trên 32 → có. Kết luận xong thì 7 ngày không nhắc.
- AC16. Quản lý bị nêu ở R12 không thấy cảnh báo đó. Chủ quán tự dừng, khách sang bàn không tính giờ → không có R12.
- AC17. Trừ cọc của khách đặt bàn vào hai bill khác, 60.000đ rồi 40.000đ → một R13 100.000đ, trỏ tới bill sau. Gửi lại không cộng thêm.
- AC18. Trừ cọc vào bill của chính khách đó, kể cả sau khi gộp bàn → không có R13. Cọc không gắn lần đặt bàn, chủ quán tự làm → không.
- AC19. Thu ngân bán hai bill giá nhóm cho một khách, chủ bán một bill → chưa có R14; thu ngân bán thêm hai bill → một R14 ghi 4 bill, nêu đúng thu ngân.
- AC20. Món bán từ trước kỳ bị hủy trong kỳ rồi xuất hỏng đúng lượng đó → phiếu vẫn duyệt được, không có R10.
- AC10. Thu ngân, phục vụ, bếp xem cảnh báo → 403. Cửa hàng khác, tenant khác → 404.

## Ca lỗi
Hai việc cùng làm tăng một cảnh báo: nhật ký giữ khóa của quán tới lúc commit, và luật chạy sau khi ghi nhật ký, nên luôn lần lượt. Chỉ mục duy nhất ở database là hàng rào cuối.

## Lạm dụng
- Hủy nhiều lần dưới ngưỡng: quy tắc 1 cộng cả đơn. Chia ra nhiều đơn: R2.
- Quản lý xóa dấu vết của mình: quy tắc 7; không có đường xóa cảnh báo.
- Vu khống bằng báo tin: tin chỉ là lời báo, không tự đổi gì. Người gửi có trong database.
- Lấy hàng rồi khai hỏng từng ít: R10 cộng 30 ngày. Khai ít hơn thì lần kiểm kê sau lộ ra phần thiếu, cũng cộng vào R10.
- Giảm giá **trước** khi in tạm tính, trong hạn mức, cho khách trả đủ rồi bỏ túi: R9 không thấy. Chặn bằng hạn mức mặc định 0% của thu ngân. So tỷ lệ giảm giữa các người cần nhiều thu ngân mới có nghĩa, chờ số liệu quán thật.
- Lấy cọc của khách không tới để trả bill của khách khác rồi bỏ túi tiền mặt: R13. **Cọc không gắn lần đặt bàn thì không thấy được**, chỉ còn sổ cọc ghi ai trừ, vào bill nào.
- Dừng giờ sớm rồi đóng bàn luôn trong khi khách vẫn ngồi: R12 không thấy, vì máy coi bàn đã trống. Quản lý nhìn sơ đồ.
- Cả quán cùng hủy nhiều thì trung vị cao theo, R2 không thấy. Chủ quán xem tổng món hủy ở "Trong ngày".

## Dữ liệu và API
Module `risk`, bảng `risk_alert` (V6). `ordering` phát sự kiện `ItemsCancelledAfterBill`, `BillReducedAfterPrint`, `payment` phát `ShiftClosed`, `stock` phát `StockWrittenDown`, `dining` phát `ClockStoppedEarly`, `payment` phát `DepositUsedElsewhere`; `risk` nghe và hỏi lại qua `Orders.cancelRates`, `CashShifts.recentDifferences`, `StockLosses`. Các module kia không biết `risk`. R10 lưu số lượng mất ở `amount`, tỷ lệ (phần nghìn) ở `usual` (V14).

Dưới `/api/v1/stores/{storeId}`: `GET risk-alerts`, `PUT risk-alerts/{id}/conclusion`, `PUT tips/{id}`.

## Dữ liệu cá nhân và pháp lý
Có dữ liệu về cách làm việc của nhân viên. Quán phải thông báo cho nhân viên trước khi dùng ([03, mục 5](../03-chong-gian-lan-pha-hoai.md#5-giới-hạn-cần-nói-rõ-với-khách-hàng)). Thời hạn giữ: **chưa xác minh**, hỏi cùng L1.

## Phát hành
Migration V6 chỉ thêm bảng, V14, V49 chỉ nới danh sách luật. Lùi bằng bản ứng dụng cũ.

## Câu hỏi còn mở
- Ngưỡng là điểm khởi đầu; chỉnh sau 4 tuần chạy thật. Luật có trên 70% kết luận "không có vấn đề" thì sửa hoặc tắt.
- Thời hạn giữ báo tin và cảnh báo.
- R12: 30 phút, 3 lượt, 10% là giả định; quán bida có bán đồ ăn thì khách hay ngồi lại lâu hơn.
- R14: mức 3 bill một ngày là giả định; đại lý lấy hàng lai rai cả ngày thì báo nhầm, chủ nâng số ở Thiết lập.
- R13 còn báo nhầm khi nhân viên mở thẳng bàn mà không gắn lần đặt vào bàn đó ([DIN-4](DIN-4-dat-ban-truoc.md), luồng 4). Đo ở quán thật.

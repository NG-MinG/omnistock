# DIN-9: Vé buffet, đợt 1

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (giá món, tiền phải thu, quyền, migration) · **Người duyệt:** chủ dự án

## Vấn đề
Quán buffet thu theo đầu người rồi cho gọi món thoải mái trong một khoảng giờ. Hôm nay phải tạo món giá 0 ₫ để làm việc này, nên:
- Bàn chưa mua vé vẫn gọi được món 0 ₫; bàn vé 199.000 ₫ gọi được món của vé 399.000 ₫.
- Bàn 6 khách mà tính 4 vé thì không ai biết.
- Nhân viên phải tự nhớ bàn nào sắp hết giờ.

## Phạm vi
**Làm:** loại vé và món đi kèm; bán vé theo đầu người; món theo vé tự về 0 ₫; đối chiếu số vé với số khách; giờ ăn, giờ gọi món cuối, thêm giờ.

**Không làm ở đợt này:** giới hạn số phần theo đầu người, phụ thu đồ thừa có quy trình riêng, giá vốn trên mỗi khách (đợt 2, DIN-10); hai loại vé trong một bàn; khách tự mua vé qua QR; bán vé trên web, sàn, ở Quầy; tự thu thêm tiền khi quá giờ; vé trả trước dùng sau.

## Khái niệm
- **Loại vé**, ví dụ "Buffet 299": tên, các nhóm món đi kèm, số phút ăn, số phút ngừng nhận món trước khi hết giờ.
- **Vé** là một món thuộc một loại vé, ví dụ "Vé người lớn 299.000 ₫", "Vé trẻ em 149.000 ₫", "Trẻ dưới 1 m 0 ₫". Mỗi vé tính cho **một khách**. Vé dùng lại giá theo cửa hàng và giá theo lịch, nên giá trưa, tối, ngày lễ không cần thêm gì.
- **Món theo vé** là món nằm trong nhóm đi kèm, gọi ở bàn đang có vé.

## Quy tắc

### Cài đặt
1. Bật ở **Thiết lập → Phần đang dùng → Vé buffet**, mặc định tắt. Tắt khi còn bàn đang ăn thì các bàn đó vẫn chạy tới lúc đóng.
2. Sửa loại vé cần quyền như sửa thực đơn. Mỗi loại có 1–10 vé và ít nhất một nhóm món; ăn 30–300 phút, hoặc không giới hạn giờ; ngừng nhận món trước 0–60 phút và phải ngắn hơn giờ ăn. Tối đa 20 loại đang dùng.
3. Món giữ nguyên giá bán lẻ, không cần tạo bản 0 ₫. Nhóm món có thể đặt **Chỉ bán kèm vé**: bàn không có vé đúng loại thì không gọi được.
4. Vé không qua bếp, không trừ kho, không nằm trong combo và chỉ bán tại bàn.
5. Giờ ăn, giờ ngừng nhận món và danh sách nhóm món **chốt lúc bàn mua vé đầu tiên**. Sửa loại vé không đổi bàn đang ăn. Không xóa loại vé, chỉ ngừng dùng.

### Bán vé
6. Người có quyền gọi món bán vé cho bàn: chọn loại, số lượng từng vé. Lần đầu **bắt buộc có số khách của bàn**, điền sẵn bằng tổng số vé và sửa được.
7. Đồng hồ chạy từ lúc gửi vé đầu tiên. Mua thêm vé cho người tới sau không kéo dài giờ của bàn.
8. Một bàn chỉ có **một loại vé**. Gửi vé loại khác thì từ chối. **Đổi loại vé** thay toàn bộ vé trong một lần, chỉ khi tổng tiền vé không giảm; giờ bắt đầu giữ nguyên, món gọi sau đó theo loại mới, món đã gọi không tính lại. Đổi xuống loại rẻ hơn thì đi đường xin hủy vé.
9. Giảm giá, voucher, phí dịch vụ, tích điểm tính trên tiền vé như tiền món.

### Gọi món
10. Món theo vé ghi vào bill với đơn giá **0 ₫**, kèm loại vé và giá bán lẻ lúc gọi. Đây không phải giảm giá: không tính vào hạn mức giảm và không cần duyệt.
11. Tùy chọn có giá của món theo vé vẫn tính tiền. Khách và nhân viên thấy số này trước khi gửi.
12. Món ngoài vé bán theo giá thường, chung bill. Bếp nhận món theo vé như mọi món; kho trừ như mọi món.
13. **Server quyết giá.** Máy khách không gửi giá, cũng không gửi "món này theo vé".
14. Món gọi **trước** khi bàn mua vé giữ giá cũ. Màn bán vé nhắc nếu trong bill có món như vậy; muốn bỏ thì theo đường giảm giá hay hủy đang có.
15. Khách quét QR ở bàn có vé thấy món theo vé ghi "Trong vé" thay cho giá, cùng giờ còn lại. Bàn chưa có vé thấy tên, giá vé và câu "Gọi nhân viên để mua vé"; món chỉ bán kèm vé không có nút gọi. Khách không tự mua vé.

### Giờ ăn
16. Sơ đồ bàn và màn bàn hiện số phút còn lại. Còn dưới 15 phút (chủ quán đổi được, 5–60) thì bàn đổi nhãn **Sắp hết giờ**; hết thì **Hết giờ**.
17. Qua giờ ngừng nhận món thì server từ chối món theo vé, **cả khách lẫn nhân viên**. Món ngoài vé vẫn gọi được. Lượt khách gửi trước giờ đó mà nhân viên nhận sau thì vẫn được.
18. **Thêm giờ:** 5–60 phút mỗi lần, tổng tối đa 120, có lý do và nhật ký. Bàn đã hết giờ thì tính từ lúc bấm. Mặc định quản lý và chủ quán; chủ quán giao được cho vai trò khác.
19. Hết giờ thì phần mềm chỉ báo. Không tự đóng bàn, không tự thu thêm tiền.

### Đối chiếu số khách
20. Màn bàn luôn hiện "6 khách, 6 vé". Thiếu vé thì hiện nhãn cần xem.
21. Bàn có vé mà **số vé ít hơn số khách**: in tạm tính, thu tiền và đóng bàn đều nhắc. Đóng được, nhưng phải chọn lý do. Vé trẻ em 0 ₫ cũng là vé, nên bán đủ vé thì không bị nhắc.
22. Bàn đã có vé mà **giảm số khách** thì phải có lý do và ghi nhật ký. Trước đây [DIN-7](DIN-7-so-khach-moi-ban.md) không ghi, vì lúc đó số khách không liên quan tới tiền.
23. Khi đóng bàn, chênh lệch tính theo số khách **cao nhất** từng ghi, nhân giá vé có tiền thấp nhất của loại đó. Từ 100.000 ₫ thì tạo cảnh báo **R15** cho chủ quán. Ngưỡng chỉnh được, loại này tắt được như các loại khác.

### Hủy vé
24. Bớt vé theo đường **xin hủy món**, nhưng luôn cần quản lý hoặc chủ quán duyệt: bếp không xác nhận được và không áp "hủy trước, duyệt sau".
25. Đã gọi món theo vé mà hủy tới **vé cuối cùng** thì từ chối. Khách không ăn nữa sau khi đã gọi món thì giảm giá có duyệt, để vết còn trên bill.
26. Hủy hết vé khi chưa gọi món nào theo vé: bàn về bình thường, đồng hồ bỏ.

### Chuyển, gộp, tách
27. **Chuyển bàn:** vé và giờ đi theo khách.
28. **Gộp bàn:** gộp được với bàn trống, hoặc bàn cùng loại vé. Số khách và số vé cộng lại, giờ kết thúc lấy bàn **sớm hơn**; cần hơn thì thêm giờ. Bàn khác loại vé, hoặc một bên có khách mà không có vé, thì từ chối kèm lý do.
29. **Tách bill:** vé chia như món. Món theo vé vẫn gọi được khi cả bàn còn vé, vì vé tính trên cả nhóm bill.
30. **Tách bàn:** bàn rời đi mang theo bill có vé thì có cùng loại vé và cùng giờ kết thúc. Mang bill không có vé hoặc đi tay không thì không có vé.

### In và báo cáo
31. Tạm tính, hóa đơn bán hàng in từng loại vé, món tính tiền, rồi **một dòng** "Món theo vé: 23 phần". Phiếu bếp không đổi.
32. Báo cáo doanh thu có số vé theo từng loại. Báo cáo lãi theo món và cảnh báo lãi món **không tính** món theo vé, để không báo lỗ sai; giá vốn các món đó gộp thành một dòng "Món theo vé".

## Luồng chính
1. Chủ quán bật Vé buffet, tạo loại "Buffet 299": vé người lớn, vé trẻ em, nhóm Nướng, Lẩu, Rau; ăn 120 phút, ngừng nhận món trước 15 phút.
2. Khách vào bàn 5, bốn người lớn hai trẻ em. Phục vụ bấm **Bán vé**, chọn loại, 4 và 2, gửi. Bàn hiện "6 khách, 6 vé, còn 120 phút".
3. Khách quét QR, lượt đầu chờ nhân viên nhận, rồi gọi thịt nhiều lượt, mỗi món ghi "Trong vé". Hai lon bia tính tiền riêng.
4. Còn 15 phút, bàn hiện **Sắp hết giờ**; món theo vé ngừng nhận.
5. Thu ngân in tạm tính, thu tiền vé và bia, đóng bàn.

## Tiêu chí chấp nhận
- AC1. 4 vé 299.000 + 2 vé 149.000 + 2 bia 30.000 + 10 phần thịt trong vé → khách trả 1.554.000. Phí dịch vụ 5% → 77.700.
- AC2. Không vé, gọi món trong nhóm: tính giá thường. Nhóm "chỉ bán kèm vé" → 409, cả nhân viên lẫn QR.
- AC3. Bàn vé 199 gọi món chỉ có ở vé 399: tính giá thường, hoặc bị từ chối nếu chỉ bán kèm vé.
- AC4. Gửi kèm giá hoặc cờ "theo vé" giả từ máy khách: không có tác dụng.
- AC5. Tùy chọn 20.000 của món theo vé → dòng đó 20.000.
- AC6. Gửi trùng lượt bán vé → một lần vé, một đồng hồ. Hai máy cùng bán vé khác loại cho một bàn → một bên thắng, bên kia nhận lỗi rõ.
- AC7. Bán vé không kèm số khách ở lần đầu → 400. Bán thêm vé → giờ kết thúc không đổi.
- AC8. Đúng thời điểm ngừng nhận món: từ chối món theo vé, vẫn nhận món ngoài vé. Lượt gửi trước, nhận sau: được, giá 0 ₫.
- AC9. Thêm giờ 30 phút → gọi lại được, có nhật ký. Quá 120 phút cộng dồn → 409. Phục vụ → 403.
- AC10. 6 khách, 4 vé: đóng bàn không lý do → 409; có lý do → đóng được, có R15. 6 khách, 6 vé, một vé 0 ₫ → không nhắc, không R15.
- AC11. Ghi 6 khách, bán 4 vé, sửa còn 4 khách có lý do → vẫn có R15.
- AC12. Bếp xác nhận hủy vé → 403. Hủy vé cuối khi đã gọi món theo vé → 409. Chưa gọi → hủy được sau khi duyệt, bàn hết đồng hồ.
- AC13. Đổi 199 lên 399 cho cả bàn: tổng tăng đúng, giờ giữ nguyên, món cũ không tính lại. Đổi xuống → 409.
- AC14. Chuyển, gộp, tách bill, tách bàn theo quy tắc 27–30; tổng tiền cả nhóm bill trước và sau tách bill bằng nhau, thử với dữ liệu ngẫu nhiên.
- AC15. Sửa loại vé, giá vé, nhóm món khi bàn đang ăn → bàn đó không đổi giá vé đã bán, giờ và nhóm món.
- AC16. Giá theo lịch buổi trưa áp cho vé lúc gửi; vé mua thêm sau khung giờ tính giá mới.
- AC17. Kho trừ đủ nguyên liệu của món theo vé; hủy món chưa nấu thì trả lại.
- AC18. Món theo vé không làm tăng số tiền giảm của người bán, không tạo cảnh báo lãi món.
- AC19. Cửa hàng, tenant khác → 404. Role ứng dụng không xóa được loại vé, không sửa được giá vé đã ghi trong bill.
- AC20. Tắt Vé buffet: quán không thấy gì mới, mọi test bàn, QR, bill hiện có vẫn đạt mà không sửa.
- AC21. Sơ đồ 100 bàn có vé: số câu lệnh SQL không tăng theo số bàn.

## Ca lỗi
- Mất mạng khi bán vé: gửi lại cùng mã, không bán hai lần.
- Đồng hồ máy khách sai: giờ còn lại tính theo giờ máy chủ gửi về; server mới là nơi chặn.
- Món hết hàng: như món thường.
- Hết giờ đúng lúc khách đang chọn: báo món nào không gửi được; món ngoài vé trong giỏ vẫn gửi được sau khi bỏ món kia.
- Khách về rồi mà chưa đóng bàn: đồng hồ hiện Hết giờ, không phát sinh tiền.

## Lạm dụng
| Ai | Cách | Chặn hay báo |
|---|---|---|
| Nhân viên | Thu 6 người, bán 4 vé, bỏ túi 2 vé (thêm **F-17**) | Số khách bắt buộc, lý do khi thiếu, R15, tên người bán. **Không chặn hết:** ghi sai số khách ngay từ đầu thì phần mềm không biết |
| Nhân viên | Bán vé, khách ăn xong thì hủy vé | Chỉ quản lý duyệt; vé cuối không hủy được khi đã gọi món |
| Nhân viên | Giảm số khách trước khi đóng bàn | Lấy số cao nhất, có nhật ký |
| Nhân viên | Đưa món đắt vào nhóm của vé rẻ | Cần quyền sửa thực đơn, có nhật ký; bàn đang ăn không đổi |
| Khách | Bàn không vé quét QR gọi món buffet | Server tính giá thường hoặc từ chối |
| Khách | Bàn có vé gọi giúp bàn bên không vé | Phần mềm chỉ thấy số phần tăng. Giới hạn theo đầu người để đợt 2 |
| Khách | Chụp mã QR gọi từ xa | Như [DIN-2](DIN-2-khach-quet-qr-goi-mon.md): điện thoại chưa được nhận phải chờ nhân viên |
| Đại lý | Xem loại vé, giá vé | Như thực đơn: chỉ khi quán cho phép, không sửa được |
| Tenant khác | Dùng ID loại vé, bàn của quán khác | RLS, khóa ngoại ghép, trả 404 |

## Dữ liệu và API
V93, chỉ thêm:
- `buffet_plan` (tên, phút ăn, phút ngừng nhận trước, đang dùng), `buffet_plan_category`, `buffet_ticket` (món nào là vé của loại nào). Thuộc module `catalog`. Vé là món nằm trong một nhóm riêng có ID trùng ID loại vé, nên dùng lại được giá cửa hàng và giá theo lịch. `GET /menu` không trả các nhóm này.
- `menu_category.ticket_only`.
- `order_buffet`: một dòng cho mỗi **bill chính** của bàn, gồm loại vé, phút và nhóm món đã chốt, lúc bắt đầu, lúc kết thúc, phút đã thêm, số khách cao nhất, giá vé có tiền rẻ nhất (để tính phần thiếu), những người đã bán vé, và lúc hết hiệu lực khi hủy hết vé hoặc gộp bàn. Thuộc module `ordering`, cạnh `sales_order.guests`, vì `ordering` không gọi ngược `dining`.
- `buffet_extension`: mỗi lần thêm giờ một dòng, để gửi lại không thêm hai lần.
- `order_line`: `buffet_plan_id`, `list_price` cho món theo vé; đánh dấu dòng vé.
- Mọi bảng có `tenant_id`, RLS ép buộc, khóa ngoại ghép, không cấp `DELETE`. `buffet_ticket` chỉ thêm, không sửa, không xóa: bỏ một vé là cho món đó ngừng bán. Bản trước và sau của loại vé nằm trong nhật ký.

API:
- `GET /buffet-plans`, `PUT /buffet-plans/{id}`.
- `PUT …/orders/{id}/buffet-sales/{saleId}`: bán vé, kèm số khách. `PUT …/buffet-changes/{id}`: đổi loại. `PUT …/buffet-extensions/{id}`: thêm giờ.
- `SessionView`, `FloorTable`, `GuestTable` thêm phần buffet: tên loại, số vé, giờ ngừng nhận, giờ kết thúc. Đóng bàn nhận thêm lý do thiếu vé.
- Khóa theo thứ tự đang có: phiên bàn → bàn → đơn → nhật ký.
- Nhật ký: `BUFFET_PLAN_CHANGED`, `BUFFET_SOLD`, `BUFFET_CHANGED`, `BUFFET_EXTENDED`, `BUFFET_SHORT`, `GUESTS_LOWERED`.
- Quyền mới `BUFFET_EXTEND`, mặc định quản lý. Thiết lập mới: `SHOW_BUFFET`, phút báo sắp hết giờ, ngưỡng R15.
- Quán tập huấn được chép loại vé như chép thực đơn.

## Dữ liệu cá nhân và pháp lý
Không thu thập gì thêm. Chỉ có **số** trẻ em, không có tên hay tuổi.
⚖️ Món theo vé có phải liệt kê trên hóa đơn điện tử không, và vé gồm đồ uống khác thuế suất thì tính thế nào: **chưa xác minh**, hỏi kế toán cùng L5. Trước khi có câu trả lời, yêu cầu hóa đơn lấy theo các dòng có tiền.

## Phát hành
Mặc định tắt. Migration chỉ thêm nên lùi bản được khi **không còn bàn buffet đang mở**: bản cũ không biết giá 0 ₫ theo vé và sẽ tính giá thường. Theo dõi: số R15 trên mỗi 100 bàn, số lần thêm giờ, số lần đóng bàn thiếu vé theo lý do.

## Câu hỏi còn mở
Các câu dưới đã có giả định để làm được ngay; bạn đổi thì tôi sửa đặc tả.
1. Có quán nào cho **hai loại vé trong một bàn** không? Giả định: không, vì món ở giữa bàn thì không biết ai ăn.
2. Đồng hồ chạy từ lúc **bán vé** hay lúc món đầu tiên ra? Giả định: lúc bán vé, vì dễ giải thích với khách.
3. Nhân viên có được tự gọi món theo vé sau giờ ngừng nhận không? Giả định: không, phải thêm giờ, để luôn biết ai đã cho thêm.
4. Các con số 15 phút, 120 phút, 100.000 ₫ là ước đoán, **chưa hỏi quán buffet thật**.

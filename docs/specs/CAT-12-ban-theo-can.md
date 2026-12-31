# CAT-12: Bán theo cân, theo mét

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (giá, tiền, kho, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Thịt, trái cây, cua, dây điện, vải, giặt ủi bán theo cân hoặc theo mét. Hiện số lượng chỉ là số nguyên, nên thu ngân phải tự nhân ra tiền rồi gõ một món "khác": sai giá, kho không trừ, báo cáo không biết bán bao nhiêu ký.

## Phạm vi
**Làm:** món, hàng hóa, dịch vụ bán theo kg, mét, lít; gõ số cân hoặc quét tem cân in sẵn mã vạch; bán ở Quầy, tại bàn, mang đi, kênh ngoài, đổi hàng; kho trừ theo gam, milimét, mililít; bill, bếp, báo cáo hiện số cân.

**Không làm:** nối thẳng với cân; tem có sẵn thành tiền; khách tự gọi qua QR và web; giá sỉ theo ký; nhiều cỡ, thùng, serial, combo cho món cân; trả lại một phần của một lần cân.

## Quy tắc
1. **Một lần cân là một dòng, số lượng luôn là 1.** Dòng chụp số cân (phần nghìn: gam, milimét, mililít), đơn vị và đơn giá một kg. Hai túi cân riêng là hai dòng, không cộng gộp.
2. Tiền của dòng = đơn giá × số cân ÷ 1000, làm tròn tới đồng, nửa đồng thì lên. Máy chủ tính; chỉ làm tròn một lần ở dòng. Tùy chọn cộng nguyên giá, không nhân theo cân.
3. Vì dòng có số lượng 1 và một số tiền chốt, giảm giá, tặng, tách bill, hủy, trả, hoàn đi theo quy tắc sẵn có.
4. Số cân từ 1 tới 1.000.000 phần nghìn (1 tấn, 1 km). Món cân mà thiếu số cân, món thường mà có số cân, hay số lượng khác 1 đều bị từ chối.
5. Giá riêng cửa hàng, giá kênh, lịch giá áp cho đơn giá một kg.
6. Hàng cân có mục kho theo `g`, `mm`, `ml`. Định lượng của món cân là **cho 1 kg** (1 m, 1 lít) và nhân theo số cân; định lượng của tùy chọn thì không nhân.
7. Hàng hóa đã tạo thì không đổi được cách bán, vì sổ kho tính theo đơn vị đó. Món nấu đổi được.
8. Tem cân: mã 13 số, đúng số kiểm tra, bắt đầu bằng `2`. Bảy số đầu là mã khai ở hàng, năm số sau là gam (1 tới 99.999).
9. Khách tự gọi không thấy món cân: chưa cân thì chưa biết tiền.

## Tiêu chí chấp nhận
- AC1. Giá 185.000/kg, cân 1.250 → 231.250. Giá 33.333, cân 15 → 500 (499,995). Giá 100, cân 5 → 1.
- AC2. Thiếu số cân, số cân cho món thường, số lượng 2, số cân 0 hoặc quá 1.000.000 → bị từ chối, không có dòng nào.
- AC3. Bán 1.250 g từ tồn 10.000 g → còn 8.750. Hủy trước khi giao → 10.000. Trả lại → 10.000.
- AC4. Món nấu định lượng 1.200 g cua cho 1 kg, bán 1.500 → trừ 1.800; tùy chọn 50 g → trừ đúng 50.
- AC5. Gửi lại đúng lượt → một dòng; đổi số cân, cùng mã → 409.
- AC6. Giá cửa hàng, giá kênh, lịch áp cho đơn giá một kg.
- AC7. Bếp thấy số cân, không thấy giá. Bill và đơn thấy số cân và đơn giá.
- AC8. Báo cáo cộng đúng tổng số cân; lãi gộp mỗi kg tính theo tổng số cân, không theo số lần cân.
- AC9. Bật bán theo cân cho hàng hóa đã có, kèm giá sỉ, thùng, serial, đơn vị lệch, hoặc món đang trong combo → bị từ chối.
- AC10. Khách QR và web không thấy; gọi thẳng API → 409.
- AC11. Tem cân đúng → vào giỏ đúng số cân; sai số kiểm tra → báo không đọc được.

## Lạm dụng
- **Gõ cân thấp cho người quen:** phần mềm không thấy cái cân. Kho lộ phần thiếu khi kiểm kê; bill in rõ số cân nên khách và quản lý đối chiếu được. Dùng tem cân thì khó hơn.
- **Gõ cân cao để ăn chênh:** khách thấy số cân trên bill.
- **Tem của cân in thành tiền thay cho gam:** sẽ ra số cân sai. Hướng dẫn yêu cầu quét thử một túi trước khi dùng.
- **Khách, partner, tenant khác:** không có đường vào mới.

## Dữ liệu và API
V62: `menu_item.measure`; `order_line.measured`, `measure`, `rate`, cùng trống hoặc cùng có, và khi có thì `quantity = 1`. `measure` ở món; `measured` ở dòng gọi món và hàng đổi.

## Dữ liệu cá nhân và pháp lý
Không thêm dữ liệu cá nhân. Yêu cầu kiểm định cân và cách ghi số lượng lẻ trên hóa đơn: **chưa xác minh**.

## Câu hỏi còn mở
- Cân ở cửa hàng thật in tem theo gam hay theo tiền? Đang giả định theo gam.
- Quán hải sản có muốn khách thấy giá một kg trên menu QR không?

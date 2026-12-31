# PAY-8: Làm tròn tiền mặt

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, ca, migration)

## Vấn đề
Phí dịch vụ và giảm giá theo phần trăm làm bill ra số lẻ như 141.750 ₫. Không ai thối được 250 ₫, nên thu ngân tự bớt hoặc tự lấy tròn, và ca nào cũng lệch vài nghìn. Lệch lặt vặt mỗi ngày làm người xem quen mắt, bỏ qua cả lệch thật.

## Phạm vi
**Làm:** mức làm tròn theo cửa hàng (không, 500 ₫, 1.000 ₫); áp khi thu tiền mặt ở bàn, mang đi, quầy; hoàn tiền và trả hàng; hiện riêng trong kết quả ca.

**Không làm:** làm tròn lên; làm tròn chuyển khoản; làm tròn từng lần hoàn một phần; hiện trước cho khách ở trang quét mã.

## Quy tắc
1. Mặc định **tắt**. Chỉ chủ quán đổi, có nhật ký.
2. Luôn làm tròn **xuống**: khách không bao giờ trả nhiều hơn số trên bill.
3. Chỉ áp cho lần thu **trả hết** phần còn thiếu, nên một bill chỉ bớt một lần. Khách trả từng phần thì các phần trước giữ đúng số đã nhập. Phần còn thiếu nhỏ hơn mức làm tròn thì thu đúng số.
4. Tổng bill, doanh số, giá món **không đổi**. Bill được tính là trả đủ. Số bớt nằm riêng ở lần thu (`payment.rounded_off`).
5. Máy chủ tính số bớt. Web gửi số đang hiện để đối chiếu; khác thì từ chối, không tự thu số khác với số thu ngân đã nói với khách. Bản web cũ không gửi thì thu đúng số lẻ.
6. Tiền phải có trong ca = tiền thật nhận, tức đã trừ số bớt. Kết quả ca ghi riêng "Đã bớt lẻ".
7. Hoàn hoặc trả hàng: tính theo giá trên bill như cũ. Phần hoàn vượt số tiền mặt đã nhận thì tính vào số đã bớt, nên tổng tiền trả khách không bao giờ quá số khách đã đưa.
8. Đổi hàng: số bớt trừ vào tiền mặt trả khách trước, thiếu thì chuyển sang phần cấn vào đơn đổi. Két chỉ thay đổi đúng bằng tiền mặt thật ra vào.

## Tiêu chí chấp nhận
- AC1. Bill 141.750, mức 500 → thu 141.500, bill trả đủ, thối tính trên 141.500. Mức 1.000 → 141.000. Tắt → 141.750.
- AC2. Trả từng phần: phần đầu không bớt, phần cuối bớt một lần. Còn thiếu 300 với mức 500 → thu 300.
- AC3. Web gửi số bớt khác máy chủ, hoặc bill vừa thêm món → `ROUNDING_CHANGED`, không ghi gì. Gửi lại đúng lần thu → không ghi thêm.
- AC4. Ca: phải có = đầu ca + 141.500; "Đã bớt lẻ" 250; đếm đúng thì lệch 0.
- AC5. Hoàn hết 141.750 → két ra 141.500. Hoàn hai lần → tổng ra 141.500. Yêu cầu bị từ chối rồi xin lại → vẫn 141.500.
- AC6. Đổi hàng ngang giá, đắt hơn, rẻ hơn → két đổi đúng bằng tiền mặt thật.
- AC7. Thu ngân, quản lý không đổi được mức; quán khác không thấy; mức ngoài 0, 500, 1.000 bị từ chối.
- AC8. Dữ liệu cũ nâng cấp lên có số bớt bằng 0, số của ca cũ không đổi.

## Lạm dụng
- **Thu ngân thu đủ 141.750 rồi ghi bớt 250:** lợi dưới 1.000 ₫ một bill và số bớt cộng riêng trong ca, nhìn thấy được. Không cho nhập tay số bớt.
- **Tách bill nhiều lần để bớt nhiều lần:** mỗi bill dưới 1.000 ₫, tách bill có nhật ký.
- **Chủ hạ thuế:** không giảm doanh số trên bill, nên không giấu được doanh thu.

## Dữ liệu và API
V31: bảng `cash_rounding` (theo cửa hàng, RLS); `payment.rounded_off`, `refund.rounded_off` mặc định 0. Ràng buộc `tendered >= amount - rounded_off`.
API: `GET/PUT /stores/{id}/cash-rounding`; `roundedOff` ở lần thu, lần hoàn, kết quả ca.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. Cách ghi khoản bớt trên hóa đơn và sổ kế toán: **chưa xác minh**, chờ kế toán.

## Phát hành
Chỉ thêm cột có mặc định. Mặc định tắt nên quán đang chạy không đổi gì. Lùi lại được khi chưa quán nào bật; đã bật thì bản cũ sẽ tính thừa số bớt vào tiền phải có của ca.

## Câu hỏi còn mở
- Quán thật muốn bớt hay làm tròn gần nhất? Hỏi ở P0-18.

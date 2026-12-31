# INV-11: Số serial, IMEI và bảo hành

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (migration, RLS, dữ liệu gắn với đơn đã bán) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cửa hàng điện thoại, điện máy, dụng cụ phải trả lời hai câu khi khách mang máy tới: máy này có phải mua ở đây không, và còn hạn bảo hành không. Hiện họ ghi sổ tay hoặc dán tem; mất sổ là mất căn cứ. Không ghi số máy thì khách có thể mang một máy khác tới đổi.

## Phạm vi
**Làm:** bật ghi serial cho từng hàng hóa kèm số tháng bảo hành; ghi serial vào đơn đã bán; tra đơn bằng serial; bỏ serial ghi nhầm.

**Không làm:** serial lúc nhập kho và tồn theo từng máy; phiếu nhận máy bảo hành, sửa chữa; nhắc khách sắp hết hạn; bảo hành cho dịch vụ và cho hàng bán theo thùng.

## Quy tắc
1. Mỗi hàng hóa có một ô "Bảo hành". Trống là không ghi serial. Số 0 là ghi serial nhưng không bảo hành. 1 tới 120 là số tháng. Sản phẩm nhiều loại dùng chung một mức.
2. Số tháng được chụp vào dòng món lúc bán. Đổi mức sau đó không đổi hạn của máy đã bán.
3. Hạn bảo hành tính từ ngày kinh doanh của đơn, cộng số tháng. Hạn là ngày cuối cùng còn bảo hành.
4. Serial gồm 3 tới 48 chữ, số không dấu; máy chủ bỏ khoảng trắng và đổi thành chữ hoa.
5. Trong một quán, một serial của một hàng chỉ nằm ở **một** đơn. Đơn cũ đã hủy thì serial của nó tự được thả ra; đơn cũ đã bán thì chỉ thả ra khi khách trả máy (quy tắc 10) hoặc có người bỏ số.
6. Số serial của một hàng trong đơn không vượt quá số lượng đã bán.
7. **Thiếu serial không chặn bán, thu tiền hay giao hàng.** Trang đơn hiện còn thiếu mấy số.
8. Chủ, quản lý, thu ngân ghi được. Bỏ một serial: người vừa ghi trong 15 phút, sau đó chỉ quản lý và chủ. Không xóa dòng, chỉ đánh dấu; có nhật ký ghi và bỏ.
9. Tìm đơn (ORD-8) bằng đúng serial thì ra đơn đó, không giới hạn 90 ngày.
10. **Khách trả máy** ([ORD-6](ORD-6-doi-tra-hang.md)): phiếu trả chọn đúng serial mang về. Số đó được giữ cho phiếu tới khi duyệt; duyệt thì thả ra, bán lại được ngay; từ chối thì trở lại đơn. Bắt chọn khi số máy còn ở khách ít hơn số serial còn lại. Hoàn tiền mà không nhận hàng về thì serial ở lại đơn.
11. **Dồn, tách bill:** máy chuyển sang bill nào thì serial theo sang bill đó. Chuyển một phần thì số ghi sau đi trước.
12. Đơn đã xong in được phiếu có serial và hạn bảo hành.

## Tiêu chí chấp nhận
- AC1. Bán máy bảo hành 12 tháng ngày D → ghi serial thì hạn là D cộng 12 tháng. Đổi mức hàng thành 6 tháng, xem lại đơn cũ → hạn không đổi.
- AC2. Gửi lại cùng mã với cùng nội dung → một dòng. Cùng mã, khác serial → 409 `WARRANTY_REUSED`.
- AC3. Serial đã ghi ở đơn khác → 409 `SERIAL_TAKEN`, nêu tên đơn nếu cùng cửa hàng. Hai người ghi cùng lúc → đúng một người được.
- AC4. Đơn bán 1 máy, ghi số thứ hai → 409 `ENOUGH_SERIALS`. Món không bật serial → 409 `NOT_TRACKED`.
- AC5. Bỏ serial rồi ghi lại được ở đơn khác. Đơn cũ bị hủy → ghi lại được ngay.
- AC6. Thu ngân bỏ số của người khác → 403. Phục vụ, bếp xem hay ghi → 403. Cửa hàng khác, quán khác → 404.
- AC7. Tìm đơn bằng serial gõ thường, có khoảng trắng → ra đơn. Số đã bỏ → không ra.
- AC8. Dịch vụ, thùng, ngoài 0 tới 120 tháng → 400.
- AC9. Mỗi lần ghi và bỏ có đúng một dòng nhật ký; bấm lại không thêm dòng.
- AC10. Trả 1 trong 2 máy mà không chọn serial → 409 `SERIAL_REQUIRED`; chọn quá số máy trả → 409 `TOO_MANY_SERIALS`; số vừa bị bỏ hoặc đang ở phiếu khác → 409 `SERIAL_CHANGED`. Duyệt xong bán lại được số đó; từ chối thì số còn nguyên ở đơn cũ.
- AC11. Dồn bill có 2 máy, 2 serial → bill nhận có đủ 2 serial, bill cũ không còn.

## Lạm dụng
- **Đổi serial để hợp thức hóa máy ngoài:** nhân viên bỏ số thật, ghi số của máy khách mang tới. Sau 15 phút chỉ quản lý bỏ được, và nhật ký giữ cả số cũ lẫn người làm.
- **Trả máy khác với máy đã mua:** người lập phiếu phải chọn serial, người duyệt thấy số đó trên phiếu để so với máy.
- **Ghi khống để kéo dài bảo hành:** hạn tính từ ngày của đơn, không ai nhập được ngày.
- **Dò serial của cửa hàng khác:** thông báo trùng chỉ nêu tên đơn khi cùng cửa hàng.

## Dữ liệu và API
V60: `menu_item.warranty_months`, `order_line.warranty_months`, bảng `warranty` (RLS, khóa ngoại ghép; ứng dụng chỉ được thêm dòng và điền `voided_at`, `voided_by`; chỉ mục duy nhất trên serial còn hiệu lực). V76: `warranty.return_id`; ứng dụng được sửa thêm `order_id`, `return_id`.

- `GET /stores/{s}/orders/{o}/warranties`: từng hàng cần số, đã bán mấy, các số đã ghi.
- `PUT /stores/{s}/orders/{o}/warranties/{id}` `{itemId, serial}`.
- `PUT /stores/{s}/warranties/{id}/voided`.
- `goods.warrantyMonths` ở món, `warrantyMonths` ở sản phẩm; bỏ trống là không ghi.

## Dữ liệu cá nhân và pháp lý
Serial gắn với đơn, đơn có thể gắn với khách, nên là dữ liệu liên quan tới một người. Không hiện ở trang khách, không gửi ra ngoài. Nội dung bắt buộc của phiếu bảo hành theo luật bảo vệ người tiêu dùng: **chưa xác minh**.

## Phát hành
Hàng đang có đều để trống nên không đổi gì tới khi chủ quán bật.

## Câu hỏi còn mở
- Cửa hàng có cần ghi serial ngay lúc nhập hàng để truy ra nhà cung cấp? Hỏi khi có quán điện máy thí điểm.
- Hạn tính từ ngày bán hay ngày giao với đơn giao tận nơi? Đang lấy ngày bán.

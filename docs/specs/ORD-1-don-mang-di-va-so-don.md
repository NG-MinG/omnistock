# ORD-1: Đơn mang đi, số đơn và màn Đơn hàng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, quyền, migration)

## Vấn đề
- Khách mua mang về không ngồi bàn nào. Hiện phải mượn một bàn trống để bán, nên sơ đồ bàn sai và bếp không biết món cần đóng gói.
- Đơn chưa có số. Khách đứng chờ, thu ngân và bếp không có gì chung để gọi nhau.
- Muốn tìm một đơn phải nhớ nó ở bàn nào, ngày nào. Không có chỗ nào thấy mọi đơn đang dở.

## Phạm vi
Làm: số đơn theo ngày cho **mọi** đơn; bán mang đi; giao khách và đóng đơn trong một lần bấm; danh sách đơn đang bán và đơn theo ngày, có tìm, lọc, sắp xếp.

Không làm: giao tận nơi, hẹn giờ lấy, đặt online (ORD-3), số điện thoại khách, bán lẻ quét mã vạch (làm ở [CAT-1](CAT-1-hang-hoa-bien-the-ma-vach.md)), màn hình gọi số cho khách, giá riêng cho mang đi (CAT-3).

## Quy tắc
1. Mỗi đơn có một **số** trong ngày kinh doanh của cửa hàng: 1, 2, 3… liên tục, không trùng, không dùng lại. Đơn hủy vẫn giữ số. Bill tách ra là đơn riêng nên có số riêng.
2. Đơn có **loại**: tại bàn hoặc mang đi. Không đổi loại sau khi tạo.
3. Đơn mang đi được tạo **cùng lúc** với lượt món đầu tiên, nên không có đơn mang đi rỗng. Tên khách gọi món là tùy chọn, tối đa 40 ký tự.
4. Bếp thấy "Mang đi 12 – Lan". Nấu, báo xong, hủy, giảm giá, thu tiền, hoàn tiền theo đúng quy tắc của đơn tại bàn.
5. **Thu đủ rồi mới giao.** Đơn mang đi còn thiếu tiền thì không đánh dấu giao được món nào. Khách mang đi rời quán là không gọi lại được, khác với khách ngồi bàn.
6. **Giao khách** là một lần bấm: mọi món còn lại thành đã giao và đơn hoàn tất. Bếp chưa báo xong vẫn giao được, vì quán nhỏ không dùng màn hình bếp; giao diện phải hỏi lại.
7. Mọi món đã hủy thì đơn đóng thành đơn hủy, không phải đơn bán.
8. Đơn mang đi không tách bill, không gộp, không chuyển vào bàn.
9. Danh sách **đang bán** gồm mọi đơn chưa đóng, kể cả của ngày trước, để không đơn nào bị quên. Người gọi món đều xem được. Danh sách **theo ngày** chỉ dành cho chủ, quản lý, thu ngân.

## Tiêu chí chấp nhận
- AC1. Tạo đơn mang đi 2 phở → có số, bếp thấy món, tổng đúng giá máy chủ. Gửi lại cùng mã → một đơn, một lượt món. Cùng mã khác nội dung → 409.
- AC2. Hai người tạo đơn cùng lúc → hai số liền nhau, không trùng. Đơn tạo lỗi (món hết) → không mất số.
- AC3. Cửa hàng khác, ngày khác đếm riêng từ 1. Bàn, bill tách và mang đi dùng chung một dãy số.
- AC4. Chưa thu đủ → giao một món hay cả đơn đều 409 `NOT_FULLY_PAID`. Thu đủ → giao một lần, đơn hoàn tất, bấm lại không đổi gì.
- AC5. Còn yêu cầu hủy hoặc giảm giá chờ duyệt → không giao được. Hủy hết món → đơn hủy.
- AC6. Đơn tại bàn không giao được bằng đường này (409 `AT_TABLE`); đơn mang đi không tách bill (409 `NOT_AT_TABLE`).
- AC7. Đang bán có đơn mở từ ngày trước. Đơn đã đóng không còn ở đó.
- AC8. Bếp, kho → 403. Phục vụ xem đang bán được, xem theo ngày → 403. Cửa hàng, tenant khác → 404.
- AC9. Số câu lệnh khi đọc danh sách không tăng theo số đơn.
- AC10. Tổng "Trong ngày" gồm cả đơn mang đi.

## Ca lỗi
Mất mạng sau khi bấm: gửi lại cùng mã đơn. Hai người cùng giao: khóa đơn, người sau thấy đơn đã xong. Món hết giữa lúc chọn: cả đơn bị từ chối, giỏ món vẫn còn.

## Lạm dụng
1. **Thu tiền khách mang đi mà không tạo đơn (F-01):** phần mềm không thấy được. Số đơn đọc cho khách và món phải qua màn hình bếp làm việc này khó hơn. Kho trừ theo món nên kiểm kê sẽ lệch.
2. **Tạo đơn, giao hàng, không bấm thu:** đơn nằm mãi ở "Chưa thu", hiện cả ở những ngày sau.
3. **Xóa đơn để giấu tiền (F-30):** không có chức năng xóa; hủy phải có người khác duyệt; dãy số không có lỗ.
4. **Tenant khác, cửa hàng khác:** RLS và khóa ngoại ghép như mọi đơn.

## Dữ liệu và API
Migration V17: `sales_order.kind`, `sales_order.number` (duy nhất theo cửa hàng và ngày kinh doanh, đơn cũ được đánh số theo giờ mở); `order_number` giữ số cuối của từng cửa hàng, từng ngày. Lấy số và tạo đơn cùng một transaction nên đơn lỗi thì số được trả lại. Người tạo đơn cùng cửa hàng phải chờ nhau trong khoảng đó.

Dưới `/api/v1/stores/{storeId}`: `GET orders/open`, `GET orders?date=` (thêm số, loại, người mở, số món, việc đang chờ), `PUT takeaways/{id}`, `PUT takeaways/{id}/handed-over`.

## Dữ liệu cá nhân và pháp lý
Tên gọi món là tên khách tự xưng, không bắt buộc, không kèm số điện thoại. Lưu cùng đơn. Hóa đơn cho đơn mang đi: theo P0-14, **chưa xác minh**.

## Phát hành
Đọc sai số cũ không làm hỏng tiền. Lùi bản được vì cột mới không đổi nghĩa cột cũ, nhưng bản cũ không ghi được đơn mới khi thiếu số: lùi thì phải tiến sửa.

## Câu hỏi còn mở
- Quán muốn số chạy lại từ 1 mỗi ngày hay mỗi ca? Giả định: mỗi ngày kinh doanh.

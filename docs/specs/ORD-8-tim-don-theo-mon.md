# ORD-8: Tìm đơn theo món, mã vạch

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (chỉ đọc, nhưng mở lối tới phiếu hoàn tiền)

## Vấn đề
Khách mang hàng tới trả mà mất bill thì chỉ nhớ đã mua gì và khoảng ngày nào. Thu ngân phải mở từng ngày, từng đơn để dò. Không ra đơn thì không trả hàng được ([ORD-6](ORD-6-doi-tra-hang.md)).

## Phạm vi
Làm: tìm đơn có bán một món trong khoảng tối đa 92 ngày, bằng tên hoặc mã vạch; đi thẳng tới phiếu đổi, trả.

Không làm: tìm theo số tiền (sắp xếp cột Tổng là đủ), theo số điện thoại (chưa lưu), nhiều món cùng lúc, tìm ở cửa hàng khác (hàng chỉ trả được ở nơi đã bán).

## Quy tắc
1. Chữ nhập **trùng khít một mã vạch** thì tìm theo hàng đó, kể cả hàng ngừng bán hoặc đã đổi tên. Còn lại thì tìm theo tên lúc bán.
2. Tìm theo tên: không cần dấu, không phân biệt hoa thường. Mỗi từ phải là phần đầu của một từ trong tên: "ao den l" ra "Áo thun (Đen, L)", không ra "Áo thun (Đen, M)".
3. Chỉ tính món còn trong đơn. Món đã hủy không làm đơn hiện ra.
4. Đơn mới nhất đứng trước, tối đa 100. Còn nữa thì báo để thu hẹp, không lặng lẽ cắt.
5. Chủ, quản lý, thu ngân của cửa hàng xem được, như danh sách theo ngày.

## Tiêu chí chấp nhận
- AC1. Gõ không dấu, sai thứ tự từ → ra đúng đơn; kèm tên và số lượng món khớp.
- AC2. Quét mã của hàng đã đổi tên → vẫn ra đơn cũ với tên lúc bán. Mã thùng không ra đơn mua lon lẻ.
- AC3. Món đã hủy → không ra. Ngoài khoảng ngày → không ra. Khoảng quá 92 ngày → 409 `BAD_PERIOD`.
- AC4. Hơn 100 đơn → 100 đơn mới nhất, `more = true`.
- AC5. Phục vụ, bếp, kho → 403. Cửa hàng, tenant khác → 404 và không lộ đơn.
- AC6. Số câu lệnh không tăng theo số đơn tìm thấy.
- AC7. Quán bán 400 đơn mỗi ngày, tìm 90 ngày: câu truy vấn dưới 1 giây trên máy dev.

## Lạm dụng
1. **Nhân viên tìm đơn của khách khác để lập phiếu trả khống (F-07).** Trước đây dò tay vẫn làm được, nay nhanh hơn. Vẫn phải có người khác duyệt và thấy đơn bán từ bao giờ; hoàn không có hàng thì R4 báo; ghi có hàng mà không có thì kiểm kê lệch. Không in đơn nào ra ngoài.
2. **Khách mang hàng mua nơi khác tới:** hàng cùng loại không phân biệt được bằng mã vạch. Người nhận đối chiếu ngày, số lượng với lời khách.
3. **Tra dữ liệu quán khác:** RLS và kiểm cửa hàng như mọi đơn.
4. **Gửi dồn dập:** giới hạn theo người và theo quán đã có; mỗi lần tối đa 92 ngày và 100 đơn.

## Dữ liệu và API
Không có migration. `GET /api/v1/stores/{storeId}/orders/search?q=&from=&to=` → `{orders: [{order, matched: [{name, quantity}]}], more}`.

## Phát hành
Chỉ đọc nên lùi bản lúc nào cũng được.

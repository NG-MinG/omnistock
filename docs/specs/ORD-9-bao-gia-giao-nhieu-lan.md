# ORD-9: Báo giá, giao một đơn nhiều lần

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (giá bán, tồn, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cửa hàng vật liệu, nội thất báo giá cho một công trình rồi giao dần nhiều chuyến. Hiện phải nhớ giá đã hứa và cộng tay số đã giao. Nếu lập một đơn cho tất cả ngay từ đầu thì kho bị trừ và doanh thu bị ghi trước khi hàng rời cửa hàng.

## Quyết định chính
Báo giá là **lời hứa về giá và số lượng**, không phải đơn. Nó không trừ kho, không ghi doanh thu, không thu tiền. **Mỗi chuyến giao là một đơn quầy bình thường** lấy hàng từ báo giá đó. Nhờ vậy "tạo đơn là trừ kho", ngày doanh thu, ghi nợ, trả hàng, hóa đơn đều giữ nguyên quy tắc cũ.

Đã cân nhắc: một đơn duy nhất có nhiều phiếu giao. Bỏ, vì phải đổi lúc trừ kho và lúc ghi doanh thu cho mọi loại đơn.

## Phạm vi
**Làm:** lập báo giá từ giỏ ở Quầy; giá thỏa thuận; hạn giữ giá; in; giao nhiều chuyến theo giá đã hứa; xem đã giao, còn lại, các đơn đã giao; gia hạn; kết thúc.

**Không làm:** hàng bán theo cân, món nấu, món có tùy chọn trong báo giá; sửa báo giá đã lập (lập bản mới rồi kết thúc bản cũ); giữ chỗ hàng trong kho; một chuyến lấy từ hai báo giá; chọn tiền trả nợ là trả cho công trình nào; gửi báo giá qua Zalo, email.

## Quy tắc
1. Chủ, quản lý, thu ngân lập được, từ hàng đang bán ở Quầy. Tên công trình hoặc tên gọi bắt buộc, tối đa 40 ký tự. Khách không bắt buộc.
2. Mỗi hàng một dòng, 1 tới 99.999 đơn vị, tối đa 100 dòng. Giá do máy chủ lấy như lúc bán: rẻ nhất trong giá thường, giá theo lịch, giá sỉ theo **tổng** số lượng báo giá, giá nhóm của khách.
3. Người được đổi giá bán (chủ; quản lý nếu chủ cho phép) được ghi giá thấp hơn giá máy, không được cao hơn. Thu ngân thì không. Có giá ghi tay thì có nhật ký.
4. Hạn giữ giá: từ hôm nay tới 90 ngày sau. Quá hạn mà chưa giao chuyến nào thì không bán theo báo giá được nữa. Đã giao chuyến đầu thì giá giữ tới khi giao xong hoặc kết thúc.
5. Bán theo báo giá: dòng có trong báo giá lấy **đúng giá đã hứa**, kể cả khi giá lúc này rẻ hơn. Tổng đã giao không được vượt số trong báo giá. Hàng không có trong báo giá vẫn thêm được vào chuyến, theo giá lúc này.
6. Báo giá có khách thì đơn phải ghi đúng khách đó. Chỉ bán ở kênh tại cửa hàng.
7. "Đã giao" là số trên các đơn của báo giá trừ dòng đã hủy. Khách trả hàng **không** mở lại số còn lại: cần giao lại thì bán thêm như thường.
8. Chủ, quản lý gia hạn được. Người lập được báo giá thì kết thúc được; kết thúc rồi không mở lại. Cả hai có nhật ký.
9. Đơn của báo giá mang tên công trình, nên sổ nợ và bill thấy ngay là của công trình nào.
10. Phiếu khách chia số đang nợ theo tên công trình, chủ và quản lý xem. Tiền trả trừ khoản cũ trước, cùng cách tính với nợ quá hạn; hàng trả lại trừ đúng đơn của nó. Khoản không thuộc công trình nào ghi là "Khoản khác". Cộng lại luôn bằng số đang nợ.
11. Một dòng ở Quầy bán tối đa 99.999 đơn vị (gạch, vít bán hàng nghìn). Món gọi tại bàn, mang đi vẫn tối đa 999, quá là gõ nhầm.

## Tiêu chí chấp nhận
- AC1. Lập báo giá: tồn, doanh thu, ca không đổi. Hai chuyến 30 và 20 trên 50 bao → tồn trừ 30 rồi 20, báo giá đủ.
- AC2. Sau khi tăng giá bán, chuyến kế tiếp vẫn theo giá đã hứa; hàng thêm ngoài báo giá theo giá mới.
- AC3. Giao quá số còn lại → 409 `QUOTE_EXCEEDED`, không có đơn. Hai quầy cùng giao phần cuối → đúng một đơn thành công.
- AC4. Thu ngân ghi giá → 403. Quản lý khi chủ đã tắt quyền đổi giá → 409 `PRICE_BY_OWNER`. Giá cao hơn giá máy → 409 `QUOTE_ABOVE_LIST`.
- AC5. Quá hạn, chưa giao → 409 `QUOTE_EXPIRED`; đã giao một chuyến → vẫn bán được; đã kết thúc → 409 `QUOTE_CLOSED`.
- AC6. Gửi lại đúng báo giá, đúng đơn → không sinh thêm. Cùng mã, khác nội dung → 409.
- AC7. Hủy đơn chưa thu của một chuyến → số còn lại tăng lại đúng phần đó.
- AC8. Báo giá có khách mà đơn ghi khách khác → 409 `QUOTE_BUYER`.
- AC8b. Đơn không có hàng nào của báo giá → 409 `QUOTE_UNUSED`; bán ở kênh khác cửa hàng → 400 `QUOTE_CHANNEL`.
- AC9. Cửa hàng khác, tenant khác → 404. Bếp, phục vụ → 403.
- AC10. Số câu lệnh khi đọc danh sách không tăng theo số báo giá.
- AC11. Khách nợ cũ 300.000, hai công trình, một công trình có hai báo giá cùng tên → gộp theo tên; trả 500.000 → hết khoản cũ rồi trừ vào đơn đầu; trả hàng → chỉ công trình đó giảm. Thu ngân → 403, tenant khác → 404.

## Ca lỗi
Hai quầy cùng giao: khóa dòng báo giá trước khi đếm số đã giao. Hàng ngừng bán, hết: Quầy từ chối như thường. Hồ sơ khách bị xóa: báo giá còn, không hiện tên, không bán tiếp theo khách đó được.

## Lạm dụng
- **Thu ngân** lấy giá thấp của báo giá bán cho khách lẻ rồi giữ phần chênh: giá thấp chỉ do chủ, quản lý ghi; số lấy ra bị trừ vào phần của công trình nên khách thật sẽ thấy thiếu; mọi đơn của báo giá nằm ở một chỗ. Đây là phát hiện, không phải chặn.
- **Quản lý** hứa giá quá thấp cho người quen: nhật ký ghi giá máy và giá đã ghi.
- **Giao một ít để giữ giá mãi:** chủ kết thúc báo giá. Không tự kết thúc, vì công trình kéo dài là bình thường.
- **Tenant khác** không có đường vào.

## Dữ liệu và API
V67: nới số lượng một dòng đơn và mốc giá sỉ từ 999 lên 99.999. V66: `sales_quote`, `sales_quote_line`; `sales_order.quote_id`, `order_line.quote_line_id`; thiết lập `SHOW_QUOTES`, tắt sẵn trừ ngành vật liệu, điện máy.

`GET /stores/{id}/quotes`, `GET|PUT /stores/{id}/quotes/{quoteId}`, `PUT …/valid-until`, `PUT …/closed`; `GET /customers/{id}/site-debts`; `PUT /stores/{id}/counter-sales/{id}` thêm `quoteId`.

## Dữ liệu cá nhân và pháp lý
Chỉ giữ mã khách. Tên công trình là chữ tự do: màn hình nhắc không ghi số điện thoại. Giá trị pháp lý của báo giá, thời điểm lập hóa đơn khi giao nhiều lần: **chưa xác minh**; vì mỗi chuyến là một đơn nên hóa đơn sau này lập theo chuyến.

## Giả định
Hạn mặc định 7 ngày; giữ giá sau chuyến đầu.

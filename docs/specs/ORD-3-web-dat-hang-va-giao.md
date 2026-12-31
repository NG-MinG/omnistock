# ORD-3, ORD-5, INV-2, PAY-7: Web đặt hàng, giữ hàng, giao tận nơi, tài xế thu hộ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (đường công khai, tiền, kho, quyền, migration, dữ liệu cá nhân)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
- Khách quen muốn đặt thẳng cửa hàng thì phải gọi điện hoặc nhắn Zalo; người bán chép tay, hay sai món, sai địa chỉ, quên giờ hẹn.
- Hai người cùng đặt món hàng cuối: cửa hàng nhận cả hai rồi phải xin lỗi một người.
- Giao rồi thì không biết đơn đang ở đâu, tài xế đang cầm bao nhiêu tiền của quán.

## Phạm vi
Làm: trang đặt hàng riêng của từng cửa hàng (bán lẻ và quán ăn); đến lấy, giao tận nơi, hẹn giờ; phí giao theo khu vực; giữ hàng; màn hình nhận và theo dõi đơn; tài xế của quán; tiền tài xế thu hộ nộp về két.

Đường dẫn theo nơi đăng, theo món và nhân viên nhập đơn từ tin nhắn: làm sau, ở [CHN-9](CHN-9-ban-qua-chat.md).

Không làm: thanh toán online (đang gác), bản đồ và phí tính theo km tự động (cần dịch vụ bản đồ, chủ quán đặt khu vực kiểu "Dưới 3 km" thay thế), đơn vị giao hàng ngoài (làm sau, ở [PAY-7](PAY-7-don-vi-giao-hang.md)), tin nhắn cho khách (cần Zalo ZBS), voucher và điểm trên web, tiền cọc.

## Quy tắc
1. Mỗi cửa hàng có một **mã trang** ngẫu nhiên, nằm trong đường dẫn và QR. Chủ, quản lý đổi mã được; mã cũ chết ngay. Mã bàn không dùng thay mã trang và ngược lại.
2. Chủ, quản lý đặt: đang nhận đơn hay tạm nghỉ, giờ nhận đơn, đến lấy, giao tận nơi, thời gian chuẩn bị, tiền món tối thiểu, tối đa 20 khu vực giao kèm phí, mức tiền món được miễn phí giao, có kiểm tồn kho hay không.
3. Khách gửi tên, số điện thoại, món, và địa chỉ kèm khu vực nếu giao. Máy chủ lấy giá (có thể đặt giá riêng cho kênh Web), tính phí giao. Khách thấy đúng tổng tiền trước khi gửi; tổng khác thì từ chối và báo tải lại.
4. **Giá đã báo cho khách là giá bán.** Đổi thực đơn sau đó không đổi đơn đã đặt.
5. Đơn chờ quán nhận tối đa 30 phút (đơn hẹn giờ: 12 giờ, không quá giờ hẹn), quá hạn thì hết hiệu lực. Khách tự hủy được khi quán chưa nhận.
6. **Giữ hàng (INV-2):** chỉ với hàng bán nguyên món, khi cửa hàng bật kiểm tồn. Đặt là giữ; bán được trên web = tồn trừ số đang giữ. Từ chối, hủy, hết hạn thì trả. Quán bắt đầu soạn thì thôi giữ và trừ kho như mọi đơn. Bán tại quầy không bị chặn: hàng trên tay khách đứng trước mặt là thật, chỉ có số trên web bị giới hạn.
7. Nhận đơn cần ngay: tạo đơn bán và gửi bếp luôn. Đơn hẹn giờ: nhận trước, bấm "Làm đơn" khi tới giờ mới xuống bếp.
8. Đơn bán mang kênh **Web**; loại Giao hàng hoặc Mang đi; phí giao nằm ở mục phụ thu của đơn.
9. Giao: chọn người giao khi mọi món đã xong. Người giao bấm "Đã giao" hoặc "Không giao được" kèm lý do. Không giao được thì hàng về quán: giao lại, hoặc hủy từng món theo luồng hủy có người duyệt.
10. **Đã giao chưa phải là đã thu.** Đơn nằm ở "Tài xế đang giữ tiền" tới khi thu ngân nhận tiền vào ca của mình; lúc đó mới ghi tiền mặt và đóng đơn. Tài xế không ghi được khoản thu nào.
11. Thông tin khách: đơn xong quá 30 ngày thì xóa tên, địa chỉ, ghi chú, số điện thoại chỉ còn 3 số cuối.

## Quyền
| Việc | Ai |
|---|---|
| Đặt trang, đổi mã | Chủ, quản lý của cửa hàng |
| Xem, nhận, từ chối, giao cho tài xế | Chủ, quản lý, thu ngân, phục vụ |
| Đã giao, không giao được | Người được giao; chủ, quản lý, thu ngân |
| Thu tiền tài xế nộp, đóng đơn | Người có ca đang mở, như đơn thường |
| Xem đơn giao | Vai trò mới **Tài xế**: chỉ đơn giao cho mình, chưa xong |

## Tiêu chí chấp nhận
- AC1. Sai mã, dùng mã bàn, quán bị khóa → 404. Trang tạm nghỉ → vẫn xem được, đặt thì 409 `SHOP_PAUSED`. Đổi mã → mã cũ 404.
- AC2. Đặt giao: tổng = món + phí khu vực; đủ mức miễn phí → phí 0. Khách gửi tổng khác → 409 `TOTAL_CHANGED`. Gửi lại cùng mã → một đơn; khác nội dung → 409 `ORDER_REUSED`.
- AC3. Ngoài giờ mà đặt ngay, hẹn sớm hơn thời gian chuẩn bị, hẹn ngoài giờ hoặc quá 7 ngày → 409 `TIME_NOT_AVAILABLE`. Dưới mức tối thiểu → 409 `BELOW_MINIMUM`. Khu vực đã bỏ → 409 `ZONE_GONE`.
- AC4. Hai khách cùng đặt món cuối cùng một lúc → một người được, người kia 409 `OUT_OF_STOCK`. Khách đầu hủy, hoặc đơn hết hạn → người sau đặt được.
- AC5. Nhận đơn → có đơn bán kênh Web đúng tổng khách thấy dù giá vừa đổi, kho trừ đúng một lần, hết giữ. Hai người cùng nhận → một đơn. Đơn hết hạn → 409 `WEB_ORDER_EXPIRED`.
- AC6. Đơn hẹn giờ nhận xong chưa xuống bếp; bấm làm mới xuống.
- AC7. Giao khi bếp chưa xong → 409 `NOT_READY`. Người giao không thuộc cửa hàng → 404. Đơn đến lấy → 409.
- AC8. Tài xế chỉ thấy đơn của mình, bấm được đơn của mình; đơn của người khác → 404; mọi API tiền, đơn, kho, báo cáo → 403.
- AC9. Đã giao mà chưa thu → đơn bán vẫn mở, két không đổi. Thu ngân thu rồi đóng → đơn Web xong, két tăng đúng số.
- AC10. Không giao được, hủy hết món (có duyệt) và đóng đơn → đơn Web thành đã hủy, phí giao không tính vào doanh thu.
- AC11. Một điện thoại có 3 đơn đang chờ → đơn thứ tư 409 `TOO_MANY_WAITING`. Cửa hàng có 50 đơn chờ → 409 `SHOP_BUSY`.
- AC12. Khách chỉ thấy đơn gửi từ chính máy mình; máy khác → rỗng. Đơn xong quá 30 ngày → thông tin khách đã xóa.
- AC13. Tenant khác, cửa hàng khác → 404.

## Ca lỗi
Mất mạng sau khi bấm: gửi lại cùng mã. Món vừa hết lúc quán nhận: từ chối nhận, nói tên món, quán gọi khách. Khách đổi ý sau khi quán nhận: gọi quán.

## Lạm dụng
1. **Đặt phá, bom hàng:** quán phải bấm nhận; giới hạn theo máy, theo cửa hàng, theo địa chỉ mạng (bộ đếm sẵn có); giữ hàng có hạn nên không khóa kho mãi. Số điện thoại **chưa xác thực**: quán gọi lại đơn lạ.
2. **Tài xế báo đã giao rồi giữ tiền (F-01):** số tiền và thời gian giữ hiện theo từng người, đơn còn mở tới khi nộp.
3. **Tài xế thu tiền rồi báo không giao được:** hàng phải về quán, hủy cần người duyệt; khách thấy trạng thái đó trên trang của mình.
4. **Nhân viên lấy danh sách khách:** chỉ thấy đơn đang làm và đơn trong ngày; tài xế chỉ thấy đơn đang cầm.
5. **Đoán mã trang, xem đơn người khác:** mã 128 bit; danh sách đơn theo khóa riêng của điện thoại, chỉ lưu băm.

## Dữ liệu và API
Migration V38: `web_shop`, `web_order`, `stock_hold`; `sales_order.kind` thêm `DELIVERY`; kênh thêm `WEB`; vai trò `DRIVER`.

Công khai, header `X-Shop-Code`: `GET /api/v1/public/shop`, `GET …/shop/menu`, `GET …/shop/orders`, `PUT …/shop/orders/{id}`, `PUT …/shop/orders/{id}/cancelled`.

Nhân viên, dưới `/api/v1/stores/{storeId}`: `GET|PUT web-shop`, `PUT web-shop/code`, `GET web-orders`, `GET web-orders/deliverers`, `PUT web-orders/{id}/accepted|started|rejected|dispatched|delivered|returned`, `PUT deliveries/{id}/handed-over`.

## Dữ liệu cá nhân và pháp lý
Tên, số điện thoại, địa chỉ, chỉ để giao đơn đó. Trang ghi rõ mục đích và thời hạn 30 ngày. Không tự thêm vào danh sách khách. Thông tin bắt buộc của trang bán hàng (thông báo với cơ quan quản lý, điều khoản, chính sách đổi trả): **chưa xác minh**, hỏi luật sư trước khi mở cho khách thật.

## Phát hành
Trang mặc định đóng. Lùi bản được khi chưa có đơn Web.

## Câu hỏi còn mở
- 30 phút chờ nhận, 30 ngày giữ thông tin có hợp không? Đang là giả định.
- Có cần tài xế nộp chuyển khoản? Chờ phần nhận chuyển khoản.

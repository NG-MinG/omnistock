# CHN-9: Bán qua Facebook, Zalo khi chưa nối Meta, Zalo

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 31/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (đường công khai, tiền, migration, dữ liệu cá nhân) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cửa hàng ở mọi ngành đang bán bằng bài đăng và tin nhắn. Đã có trang đặt hàng ([ORD-3](ORD-3-web-dat-hang-va-giao.md)) nhưng:
- Dán đường dẫn lên Facebook, Zalo chỉ hiện chữ "Gọi món": không tên cửa hàng, không ảnh, không giá.
- Đường dẫn luôn mở cả thực đơn, không mở đúng món trong bài đăng.
- Mọi đơn đều là "Web": không biết bài đăng ở đâu ra đơn.
- Khách chốt ngay trong tin nhắn thì nhân viên không có chỗ ghi địa chỉ, phí giao, giờ hẹn; Quầy chỉ bán đưa tay.
- Tiệm tóc, spa, sửa chữa: khách nhắn xin giờ, nhân viên phải trả lời từng người.
- Báo khách thì gõ tay, hay sai tổng tiền.

## Phạm vi
Làm: đường dẫn riêng cho Facebook và Zalo; đường dẫn tới một món; thẻ xem trước; nhân viên nhập đơn chốt trong tin nhắn; tin nhắn soạn sẵn để chép; khách tự gửi yêu cầu hẹn dịch vụ.

Không làm:
- Gom tin nhắn, tự gửi tin, tự trả lời bình luận: cần nối Meta, Zalo ([CHN-5, CHN-6](../07-tich-hop-kenh.md)).
- Ghi nhận khách chuyển khoản: chỉ được tin tín hiệu ngân hàng (PAY-2, đang gác). Tin soạn sẵn **không** có số tài khoản. Không có nút "đã nhận chuyển khoản".
- Tự xếp giờ trống cho khách hẹn dịch vụ, cho khách chọn người làm.

## Quy tắc
1. **Kênh theo đường dẫn.** Trang đặt hàng có ba đường dẫn: Web, Facebook, Zalo. Khách vào bằng đường nào thì thấy món, giá của kênh đó (CHN-0) và đơn mang kênh đó. Kênh chưa có giá riêng thì theo giá cửa hàng. Giá sỉ chỉ áp cho đơn nhân viên nhập; khách trả đúng giá đang hiện.
2. Khách sửa đường dẫn để đổi kênh được. Chấp nhận: giá ở cả ba kênh đều là giá cửa hàng đang công khai. Kênh khác ba kênh này bị từ chối.
3. **Đường dẫn tới một món** mở đúng món đó. Món đã ẩn hoặc hết thì vẫn mở trang, kèm câu mời xem thứ khác.
4. **Thẻ xem trước** là một trang HTML nhỏ ở `/s/<mã trang>`: tên cửa hàng hoặc tên món, giá theo kênh, ảnh món hoặc logo; rồi tự chuyển sang trang đặt hàng. Chỉ có thứ khách nào mở trang cũng thấy. Mã sai thì chuyển tới trang đặt hàng, ở đó báo đường dẫn hỏng.
5. **Nhân viên nhập đơn** gồm: Facebook hoặc Zalo, món, tên, số điện thoại, địa chỉ và phí giao (nếu giao), giờ hẹn, ghi chú. Máy chủ lấy giá theo kênh; nhân viên không nhập được giá, chỉ nhập phí giao.
6. Đơn nhân viên nhập là đơn **đã nhận**: không hẹn giờ thì lập đơn bán và làm luôn, có hẹn giờ thì chờ tới lúc bấm "Làm đơn". Từ đó đi đúng luồng của ORD-3 (giao, thu hộ, không giao được). Không cần mở trang đặt hàng.
7. Đơn hẹn giờ của cửa hàng bật "Chặn đặt quá tồn" thì giữ hàng như đơn khách tự đặt. Đơn làm ngay trừ kho như bán ở quầy.
8. **Tin soạn sẵn** theo đúng số đang lưu: tên món, số lượng, phí giao, tổng, tình trạng, mã vận đơn. Nhân viên tự dán.

## Quyền
| Việc | Ai |
|---|---|
| Lấy đường dẫn, bật nhận hẹn | Chủ, quản lý (`WEB_SHOP`) |
| Nhập đơn, chép tin | Chủ, quản lý, thu ngân, phục vụ (`WEB_ORDER`) |
| Trả lời yêu cầu hẹn | Chủ, quản lý, thu ngân (`APPOINTMENT`) |

## Tiêu chí chấp nhận
- AC1. Đặt qua đường dẫn Facebook → giá Facebook, đơn và báo cáo theo kênh Facebook. Không nêu kênh → Web. Kênh lạ → 400.
- AC2. Món không bán ở Zalo → không thấy trong thực đơn Zalo; đặt → 409 `ITEMS_UNAVAILABLE`.
- AC3. `/public/share/<mã>` → 200 HTML có tên cửa hàng; kèm món → tên món, giá theo kênh, ảnh. Mã sai, quán khóa → 302 về trang đặt hàng. Không cần `X-Guest-Key`.
- AC4. Tên cửa hàng, tên món có `<script>`, dấu nháy → hiện là chữ, không thành thẻ. Tham số lạ không xuất hiện trong trang.
- AC5. Nhân viên nhập đơn giao → đơn bán đúng kênh, đúng món + phí, xuất hiện ở "Đơn web", kho trừ một lần. Gửi lại → một đơn; khác nội dung → 409 `ORDER_REUSED`.
- AC6. Nhập đơn có hẹn → chờ, chưa lập đơn bán; từ chối hoặc làm được như đơn khách đặt. Giờ hẹn đã qua hoặc quá 30 ngày → 400 `INVALID_TIME`.
- AC7. Bếp, kho, tài xế nhập đơn → 403. Cửa hàng khác, tenant khác → 404. Gửi thêm `total`, `unitPrice` → không có tác dụng.
- AC8. Khách không thấy đơn nhân viên nhập ở "Đơn của tôi".
- AC9. Chưa bật nhận hẹn → 409 `APPOINTMENT_NOT_OFFERED`. Gửi món không phải dịch vụ → 409 `NOT_A_SERVICE`. Quá sớm, quá xa, ngoài giờ → 409 `TIME_NOT_AVAILABLE`.
- AC10. Gửi lại → một yêu cầu; khác nội dung hoặc máy khác → 409 `BOOKING_REUSED`. Quá số lần → 409 `TOO_MANY_WAITING`.
- AC11. Yêu cầu chờ không nằm trong lịch ngày, không ghi "khách tới" được. Nhân viên lưu kèm người làm đang bận → 409 `WORKER_BUSY`, yêu cầu vẫn chờ; lưu được → khách thấy đã nhận.
- AC12. Khách hủy trước giờ → được, gửi lại không đổi gì; máy khác → 404. Khách không thấy tên người làm.
- AC13. Khách hẹn xong quá hạn giữ thông tin → xóa tên, ghi chú.
- AC14. Khôi phục hoặc chép cấu hình không tự bật nhận hẹn (TEN-18).

## Ca lỗi
Mất mạng khi nhập đơn: gửi lại cùng mã. Món vừa hết khi lưu: từ chối cả đơn, nêu tên món. Hai người cùng trả lời một yêu cầu hẹn: người sau 409 `EDIT_CONFLICT`.

## Lạm dụng
- **Khách** đổi kênh lấy giá rẻ hơn: quy tắc 2. **Khách** gửi hẹn phá: chưa giữ ai, có mức chờ theo máy, số điện thoại, cửa hàng.
- **Nhân viên** nhập phí giao thấp rồi thu riêng: phí hiện trên phiếu giao và đơn bán; nhật ký `CHAT_ORDER_CREATED` có phí, không có tên, số điện thoại.
- **Nhân viên** nhập đơn ảo rồi hủy: theo luồng hủy có người duyệt như mọi đơn.
- **Người ngoài** dò mã qua trang xem trước: mã 128 bit; đường này theo giới hạn địa chỉ mạng và giới hạn khách của quán. Không trả gì hơn trang đặt hàng.
- **Partner** không có quyền; **tenant khác** bị RLS chặn.

## Dữ liệu và API
V95: `web_order.channel` (WEB, FACEBOOK, ZALO), `web_order.created_by`, `guest_hash` để trống được khi nhân viên nhập; `web_shop.appointments`; `appointment.guest_hash`, trạng thái `REQUESTED`.

Công khai: `GET shop/menu?channel=`, `channel` trong đơn; `GET share/{mã}?from=&item=` (HTML); `GET|PUT shop/appointments…`. Nhân viên: `PUT web-orders/{id}`, `GET appointments/requested`.

Ảnh ở thẻ xem trước cần địa chỉ đầy đủ, lấy từ cấu hình `ORDER_ORIGIN`, không lấy từ header `Host`. Thiếu cấu hình thì thẻ chỉ có chữ.

## Dữ liệu cá nhân và pháp lý
Tên, số điện thoại, địa chỉ chỉ để giao đơn hoặc giữ hẹn; xóa theo hạn đang có. Trang xem trước không có dữ liệu cá nhân. Mã trang nằm trên đường dẫn nên vào log máy chủ; chấp nhận vì cửa hàng đăng công khai chính mã đó. Thông tin bắt buộc của trang bán hàng: **chưa xác minh**, như ORD-3.

## Phát hành
Máy chủ trước, rồi trang khách, rồi trang quản lý: đường dẫn mới cần cả ba. Đường dẫn và QR cũ vẫn dùng được, tính là Web.

## Câu hỏi còn mở
- Facebook, Zalo đọc thẻ và lưu bản xem trước bao lâu: **chưa xác minh** trên bài đăng thật.
- 60 phút điền sẵn cho một lần hẹn có hợp không? Đang là giả định.

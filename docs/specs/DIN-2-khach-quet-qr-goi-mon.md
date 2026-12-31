# DIN-2: Khách quét QR tại bàn để gọi món

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (đường công khai không đăng nhập, bộ lọc bảo mật, đơn hàng, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Giờ đông, khách chờ người tới ghi món, chờ người tới tính tiền. Phục vụ chạy qua lại chỉ để chép lại lời khách.

## Phạm vi
Làm: mã QR từng bàn và trang in; khách xem thực đơn, gọi món, xem phần đã gọi, gọi nhân viên, xin thanh toán; nhân viên xác nhận hoặc từ chối.

Không làm: khách tự trả tiền (chờ PAY-2), hủy món từ điện thoại khách (nhờ nhân viên, theo DIN-1), tiếng Anh, tích điểm, đặt mang về. Trang in **không** có thông tin chuyển khoản (F-21).

## Quy tắc
1. Mã QR chỉ để **tìm bàn**, không chứng minh ai đang ngồi ở bàn. Nó in công khai nên không phải bí mật; ai cũng có thể chụp mang về.
2. Mỗi điện thoại tự sinh một khóa ngẫu nhiên. Database chỉ giữ băm của khóa.
3. **Lượt gọi đầu của mỗi điện thoại chờ nhân viên xác nhận.** Được xác nhận thì điện thoại đó gọi thẳng xuống bếp tới khi đóng bàn. Bàn chưa mở thì xác nhận cũng là mở bàn.
4. Điện thoại đã được xác nhận vẫn phải chờ khi: một món trên 10 phần, cả lượt trên 1.000.000đ, đã gửi thẳng 5 lượt trong 10 phút, hoặc bàn đã in tạm tính.
5. Mỗi điện thoại có tối đa 1 lượt đang chờ, mỗi bàn tối đa 5. Lượt chờ hết hiệu lực sau 30 phút, hoặc khi bàn đó đóng.
6. Chỉ điện thoại đã được xác nhận mới thấy món và tiền của bàn. Điện thoại khác chỉ thấy thực đơn và lượt của chính nó.
7. Chuyển bàn: điện thoại đã được xác nhận đi theo khách sang bàn mới. Đóng bàn: mọi điện thoại hết quyền.
8. Giá và món còn hay hết xét ở server, lúc gửi và lại lần nữa lúc nhân viên xác nhận. Khách chỉ gửi ID món, tùy chọn, số lượng, ghi chú.
9. Gọi nhân viên và xin thanh toán cần bàn đang mở. Mỗi loại chỉ có một lời gọi chưa xử lý cho mỗi bàn.
10. Quản lý, chủ quán đổi mã từng bàn; mã cũ chết ngay.
11. Người xác nhận được ghi là người gửi lượt đó. Lượt vào thẳng bếp không có người gửi, nên không tính cho nhân viên nào ở luật R2.

## Tiêu chí chấp nhận
- AC1. Điện thoại mới gọi món ở bàn trống → chờ; bếp chưa thấy gì. Xác nhận → mở bàn, món tới bếp, tính theo giá server lúc khách bấm gửi ([CAT-8](CAT-8-gia-theo-lich.md), quy tắc 9).
- AC2. Cùng điện thoại gọi tiếp → vào thẳng bếp. Điện thoại khác cùng bàn → chờ.
- AC3. Vượt mức ở quy tắc 4 → chờ, không bị từ chối.
- AC4. Gửi lại cùng lượt (cùng UUID) → một lượt; khác nội dung, hoặc của điện thoại khác → 409. Hai bản tới cùng lúc → một lượt.
- AC5. Hai nhân viên cùng xác nhận → món vào bếp một lần. Đã xác nhận mà từ chối → 409.
- AC6. Điện thoại chưa xác nhận không nhận được món, tổng tiền của bàn.
- AC7. Đóng bàn → điện thoại cũ mất quyền, lượt đang chờ của bàn đó không xác nhận được nữa.
- AC8. Chuyển bàn → điện thoại vẫn gọi được vào đúng đơn.
- AC9. Đổi mã → mã cũ 404. Mã sai, mã của bàn đã tắt, quán bị tạm khóa → cùng một câu trả lời.
- AC10. Món hết giữa lúc chờ → xác nhận bị từ chối, nêu tên món.
- AC11. Đường `/api/v1/public/` không cho đọc gì ngoài bàn của mã. Các đường khác vẫn đòi đăng nhập. Phản hồi không có giá chung, mã người dùng, thông tin quán khác.
- AC12. Khách gửi dồn dập → 429, nhân viên của quán đó vẫn làm việc bình thường.
- AC13. Bếp, kho không xác nhận được lượt của khách → 403. Cửa hàng khác, quán khác → 404.

## Ca lỗi
Mất mạng sau khi gửi: bấm lại dùng cùng UUID. Nhân viên mở bàn đúng lúc khách gửi: lượt chờ vào phiên đang mở. Bàn đóng đúng lúc khách gửi: khóa phiên, một bên thắng.

## Lạm dụng
- F-23 gọi món từ xa để phá: quy tắc 3, 5. Kẻ có ảnh QR làm phiền được nhân viên bằng tối đa 5 lượt chờ một bàn; đổi mã bàn là hết.
- F-22 dán đè QR giả: trang in ghi tên miền chính thức cạnh mã. Trang gọi món không bao giờ hỏi mật khẩu, OTP, số thẻ.
- Dò mã: phần ngẫu nhiên 128 bit.
- Làm nghẽn quán: hạn mức của khách tách khỏi hạn mức của nhân viên. Kẻ biết mã quán (có trong mọi QR của quán) có thể dùng hết hạn mức của **khách** ở quán đó; nhân viên không bị ảnh hưởng.
- Nhân viên từ chối lượt rồi thu tiền ngoài: khách không có món nên sẽ hỏi; món không qua bếp hệ thống là F-02.

## Dữ liệu và API
Mã trong QR là base64url của 16 byte mã quán + 16 byte ngẫu nhiên, đặt sau dấu `#` nên không vào log máy chủ. Web gửi qua header `X-Table-Code`, khóa điện thoại qua `X-Guest-Key`; không cookie nên không có rủi ro CSRF.

Migration V7: `dining_table.qr_secret`, bảng `guest_round`, `table_call`; `order_round.created_by` và `order_event.actor_id` được để trống, nghĩa là khách tự gọi.

- Công khai, `/api/v1/public`: `GET table`, `GET menu`, `PUT rounds/{id}`, `PUT calls/{kind}`.
- Nhân viên, `/api/v1/stores/{storeId}`: `GET guest-requests`, `PUT guest-rounds/{id}/decision`, `PUT table-calls/{id}/done`, `GET table-codes`, `PUT tables/{id}/qr-code`.

Hạn mức mỗi phút: 300 một mã bàn, 3.000 một địa chỉ IP (cả quán chung Wi-Fi), 6.000 khách của một quán.

## Dữ liệu cá nhân và pháp lý
Không hỏi tên, số điện thoại, không cookie theo dõi. Khóa điện thoại đổi khi quét mã khác, nên không nối được một người qua nhiều quán. Khách có thể tự gõ thông tin cá nhân vào ghi chú cho bếp.

## Phát hành
Web khách là app riêng `apps/storefront`, tên miền riêng. Quán chưa tạo mã thì không có gì đổi. Lùi lại: bản cũ vẫn chạy với V7 trừ khi đã có lượt khách gửi thẳng, vì bản cũ không hiểu `created_by` trống; lùi thì phải giữ bản API mới.

## Câu hỏi còn mở
- Các mức ở quy tắc 4, 5 là điểm khởi đầu, chỉnh sau khi xem quán thật (P0-18).
- Tên miền cho trang gọi món (P0-19). QR đã in thì không đổi tên miền được, nên phải chốt trước khi in cho quán thật.

# TEN-16: Trợ lý dựng quán

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Vàng (đổi thiết lập bằng đường đang có, không migration) · **Người duyệt:** chủ dự án

## Vấn đề
Đại lý có danh sách "Việc mở quán" cho từng quán, còn chủ quán thì không. Vào quán mới, họ thấy 93 mức mà không biết mức nào cần đặt, và không biết mình còn thiếu gì để bán được đơn đầu tiên.

## Phạm vi
Làm:
- **Hỏi vài câu, điền sẵn bản nháp** thiết lập để chủ quán xem rồi áp.
- **Việc cần làm** trên màn Trong ngày, máy tự đánh dấu, tự biến mất khi quán đã bán.

Không làm: tự tạo món, bàn, nhân viên; hỏi về tiền (phí dịch vụ, mức giảm giá); gợi ý bằng AI; nhắc qua Zalo hay email; danh sách việc cho quản lý.

## Quy tắc
### Hỏi và điền
1. Tối đa **sáu câu**, mỗi câu chạm một lần, câu nào cũng bỏ qua được. Câu không hợp ngành thì không hỏi.

| Câu | Hỏi khi | Đổi mức |
|---|---|---|
| Quán bán gì? | Chưa chọn ngành cụ thể | Ngành hàng (TEN-8) |
| Mấy người làm một ca? 1–3 · 4–9 · có quản lý trực | Có bàn hoặc bếp | Ba mẫu Gọn, Chuẩn, Chặt của [TEN-12](TEN-12-nhip-lam-viec.md) |
| Khách ngồi lại hay mang đi? | Ăn uống | `SHOW_TABLES`, `SHOW_COUNTER` |
| Có nhận đặt bàn trước không? | Có bàn | `SHOW_BOOKINGS` |
| Có nhận đơn từ web, từ sàn không? | Mọi ngành | `SHOW_WEB_ORDERS`, `SHOW_CHANNELS` |
| Mấy giờ sáng thì hết một ngày bán? | Mọi ngành | Giờ chốt ngày |

2. Câu trả lời chỉ tạo **bản nháp**. Trước khi áp, màn hình liệt kê từng mức, giá trị cũ và mới, bỏ chọn được từng dòng. Dòng không đổi thì không hiện.
3. Áp cho **cả quán**. Mức riêng của từng cửa hàng giữ nguyên; nếu có mức riêng khác thì nói rõ cửa hàng nào không theo.
4. Mức không nằm trong câu hỏi thì không đụng tới.
5. Trả lời "có quản lý trực" mà quán chưa có quản lý nào thì nhắc: việc chờ duyệt sẽ dồn về chủ quán.
6. Mở lại lúc nào cũng được từ nút **Trợ lý** ở Thiết lập. Nút này **thay** nút Mẫu sẵn, và có ở mọi ngành.

### Việc cần làm
7. Danh sách lấy từ các mốc máy đã ghi cho đại lý: có hàng bán, có bàn (nếu dùng bàn), có nhân viên, mở ca đầu tiên, bán đơn đầu tiên. Bấm một việc là tới đúng màn.
8. Không có ô tự tích. Làm xong thật thì mới thành xong.
9. "Có nhân viên" ghi là **không bắt buộc**: quán một người vẫn bán được.
10. Bán đơn đầu tiên là danh sách biến mất hẳn. Quán đã bán từ trước không bao giờ thấy.
11. **Ẩn** được. Việc ẩn chỉ nhớ trên máy đó.

## Luồng chính
1. Chủ quán nhận lời mời, vào quán lần đầu. Màn Trong ngày hiện **Việc cần làm** và nút **Trợ lý**.
2. Trả lời các câu, xem danh sách thay đổi, bỏ một dòng, bấm **Áp dụng 5 mức**.
3. Thêm món, bàn; quay lại thấy việc đó đã xong. Bán đơn đầu tiên thì danh sách mất.

## Tiêu chí chấp nhận
- AC1. Mỗi câu trả lời ra đúng các mức trong bảng; bỏ qua câu nào thì mức của câu đó không đổi.
- AC2. Chưa bấm Áp dụng thì không có lệnh ghi nào tới máy chủ. Bỏ chọn dòng nào thì mức đó giữ nguyên.
- AC3. Chạy lại với cùng câu trả lời: màn hình báo không có gì đổi, nhật ký không thêm dòng.
- AC4. Quán đã đặt riêng một mức ở chi nhánh 2: áp xong chi nhánh 2 giữ mức cũ và màn hình nói rõ.
- AC5. Bán lẻ không bị hỏi về bàn, bếp. Tiệm dịch vụ không bị hỏi về đặt bàn.
- AC6. `GET /setup-progress`: chủ quán đọc được mốc của quán mình; quản lý, vai trò khác và đại lý → 403; tenant khác không lẫn mốc.
- AC7. Quán có mốc đã bán → danh sách không hiện, kể cả khi thiếu mốc bàn vì mở trước khi có mốc đó.
- AC8. Danh sách và trợ lý làm trọn được bằng bàn phím, và ở điện thoại 390 px.
- AC9. Mức áp từ trợ lý nằm trong nhật ký như khi sửa tay.

## Ca lỗi
- **Mất mạng khi áp:** mức nghiệp vụ gửi một lần, cùng được hoặc cùng không. Ngành và giờ chốt ngày là hai lệnh riêng; lệnh nào chưa xong thì nói tên, bấm lại chỉ gửi phần còn thiếu.
- **Hai người cùng sửa:** Thiết lập hiện chưa kiểm phiên bản, ai lưu sau thì thắng. Trợ lý đọc lại mức ngay trước khi hiện danh sách thay đổi; nhật ký giữ cả hai lần.

## Lạm dụng
- **Nhân viên, quản lý:** không mở được trợ lý; API ghi chỉ nhận chủ quán.
- **Đại lý:** không gọi được API này. Họ vẫn xem tiến độ ở cổng đại lý như cũ.
- **Nới kiểm soát mà không biết:** mẫu Gọn cho phép hủy món trước khi duyệt và chi vặt tới 200.000 ₫. Hai dòng này luôn hiện trong danh sách thay đổi, không gộp vào tên mẫu.
- **Khách, tenant khác:** RLS như mọi bảng.

## Dữ liệu và API
- Thêm `GET /api/v1/setup-progress` đọc `tenant_milestone` của chính quán. Không bảng mới, không migration.
- Ghi bằng `PUT /settings`, `PUT /day-close` và lệnh đổi ngành đang có.
- Câu hỏi và mức tương ứng nằm ở web, cạnh ba mẫu của TEN-12, có test riêng.

## Dữ liệu cá nhân và pháp lý
Không thu thập gì thêm. Câu trả lời không được lưu, chỉ lưu mức đã áp.

## Phát hành
Lùi bản được ngay. Theo dõi: số ngày từ lúc chủ quán nhận lời tới đơn đầu tiên, trước và sau khi có trợ lý.

## Khác với bản duyệt
- Ghi qua ba lệnh nên có thể áp được một phần khi mất mạng giữa chừng. Màn hình nói rõ phần nào đã áp, phần nào chưa; bấm lại chỉ gửi phần còn thiếu.

## Câu hỏi còn mở
- Sáu câu này do suy ra từ các mức đang có, **chưa hỏi chủ quán thật**. Nên thử với 3 quán thí điểm rồi chỉnh.

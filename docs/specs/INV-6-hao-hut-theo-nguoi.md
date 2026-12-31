# INV-6: So hao hụt kho theo người

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, chờ người trong đội review · **Mức rủi ro:** Vàng (chỉ đọc) · **Người duyệt:** AI (ủy quyền)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Người lấy hàng có thể khai là hỏng (F-12). Từng phiếu đều có người duyệt, nhưng mỗi phiếu nhỏ và trông hợp lý. Chỉ khi cộng lại theo người mới thấy ai khai nhiều hơn hẳn. Bảng **Ra vào** hiện chỉ cộng theo nguyên liệu.

## Phạm vi
**Làm:** cộng giá vốn hàng khai hỏng theo người lập phiếu, so với người khác và với kỳ trước, mở ra từng phiếu có ảnh.

**Không làm:** cảnh báo tự động theo người. Ngưỡng ở quy tắc 5 chưa có số liệu thật, và thủ kho thường khai nhiều vì đó là việc của họ. Có số liệu 4 tuần rồi mới xét.

## Quy tắc
1. Chỉ tính **phiếu xuất đã có hiệu lực** với lý do hỏng, hết hạn, đổ vỡ, mất, khác. Không tính dùng nội bộ, trả nhà cung cấp, phiếu chờ duyệt hay bị từ chối.
2. Tính cho **người lập phiếu**, theo ngày kinh doanh lúc phiếu có hiệu lực. Người lập chưa chắc là người làm hỏng; màn hình nói rõ điều này.
3. **Không gán cho ai**, hiện thành tổng riêng: hàng đếm thiếu khi kiểm kê (gán cho người đếm thì ai đếm kỹ lại mang tiếng), và món nấu rồi hủy, hàng khách trả bị hỏng.
4. Tiền là **giá vốn ước tính** lúc xuất. Hàng chưa biết giá thì không cộng và phải báo là số còn thiếu, không coi là 0 đồng.
5. **"Cần xem lại"** khi người đó có từ 3 phiếu và từ 100.000 đ trong kỳ, đồng thời:
   - gấp từ 3 lần **trung vị của những người khác** có khai (cần ít nhất 2 người khác); hoặc
   - gấp từ 3 lần **kỳ liền trước của chính họ**, cùng số ngày. Kỳ trước còn hàng chưa biết giá thì không so, vì số đó thấp hơn thật.
6. Không trả nhãn này cho chính người đang xem.
7. Đếm số phiếu không có ảnh. Lý do "mất" không chụp được nên không tính là thiếu ảnh.
8. Chủ quán, và quản lý ở cửa hàng mình phụ trách. Kỳ tối đa 3 tháng như các báo cáo khác.

## Tiêu chí chấp nhận
- AC1. Bếp lập, quản lý duyệt → tính cho bếp. Phiếu chờ, bị từ chối, dùng nội bộ, trả nhà cung cấp → không tính.
- AC2. Đếm thiếu và món nấu rồi hủy → vào tổng riêng, không vào ai. Đếm thừa không bù cho đếm thiếu.
- AC3. Hàng chưa có giá → tiền trống và có cờ thiếu giá; ghi giá sau không đổi dòng cũ.
- AC4. Đúng ngưỡng 3 phiếu, 100.000 đ, 3 lần → có nhãn; thấp hơn một trong ba → không.
- AC5. Chỉ có một người khác → không so với người khác, vẫn so với kỳ trước.
- AC6. Người đang xem không nhận nhãn về mình; người khác xem thì thấy.
- AC7. Thu ngân, phục vụ, bếp, thủ kho → 403. Cửa hàng không phụ trách, quán khác → 404.
- AC8. Danh sách phiếu của một người chỉ gồm phiếu đã tính ở quy tắc 1, trong đúng kỳ.
- AC9. Số câu lệnh không tăng theo số người, số phiếu.

## Lạm dụng
- **Khai dưới tên người khác:** người lập lấy từ phiên đăng nhập, không nhận từ màn hình.
- **Chia nhỏ phiếu:** tính theo tổng tiền nên chia nhỏ không giấu được.
- **Khai "dùng nội bộ" để né:** không vào bảng này nhưng hiện ở cột Nội bộ của bảng theo nguyên liệu.
- **Không khai, để tới lúc kiểm kê mới thiếu:** lộ ở tổng "Đếm thiếu".
- **Quản lý tự khai nhiều:** quản lý thấy số của mình, không thấy nhãn; chủ quán thấy cả hai.
- **Dùng bảng này để kết tội:** chỉ nói "cần xem lại", kèm phiếu và ảnh.
- **Khách, partner, tenant khác:** không có đường vào.

## Dữ liệu và API
Không migration, không bảng mới; đọc `stock_entry` nối `stock_document`.

`GET /stores/{s}/stock-losses?from&to`; `GET /stores/{s}/stock-losses/{userId}/documents?from&to` (100 phiếu mới nhất).

## Dữ liệu cá nhân và pháp lý
Tên nhân viên và số liệu công việc đã có trong hệ thống; không thu thêm. Có phải báo trước cho nhân viên rằng số liệu này được xem hay không: **chưa xác minh**, hỏi luật sư.

## Phát hành
Chỉ thêm đường đọc. Lùi lại bằng cách bỏ màn hình.

## Câu hỏi còn mở
- Ngưỡng 3 phiếu, 100.000 đ, 3 lần là điểm khởi đầu, chưa có số liệu quán thật.

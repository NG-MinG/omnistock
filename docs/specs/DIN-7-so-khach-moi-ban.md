# DIN-7: Số khách mỗi bàn

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 28/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (thêm cột vào đơn, thêm số ở báo cáo; không đổi số tiền nào) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Chủ quán ăn hỏi: hôm nay bao nhiêu khách, mỗi khách ăn bao nhiêu tiền. Doanh thu tăng vì đông hơn hay vì mỗi người gọi nhiều hơn là hai chuyện khác nhau. [TEN-13](TEN-13-ho-so-day-du.md) từng bỏ mục này vì chưa có báo cáo nào dùng; nay làm cùng báo cáo.

## Phạm vi
**Làm:** ghi số khách của bàn đang ngồi; thấy trên sơ đồ bàn; báo cáo số khách và tiền bình quân mỗi khách tại bàn.

**Không làm:** bắt buộc nhập khi mở bàn; phân biệt người lớn, trẻ em (quán buffet phân biệt bằng loại vé, [DIN-9](DIN-9-ve-buffet.md)); số khách của đơn mang đi, giao hàng, bán ở quầy; phụ thu theo đầu người.

## Quy tắc
1. **Không bắt buộc, không chặn việc gì.** Bàn chưa ghi vẫn gọi món, thu tiền, đóng như thường. Mở bàn không hỏi thêm câu nào.
2. Từ 1 tới 200, sửa hoặc xóa được khi bàn còn mở. Chủ, quản lý, thu ngân, phục vụ.
3. Nhận khách đặt bàn thì lấy số khách của lần đặt. Gắn lần đặt vào bàn đang mở thì chỉ điền khi bàn chưa ghi số.
4. Số khách thuộc **cả bàn**, không thuộc từng bill. Tách bill không nhân số khách lên.
5. Gộp hai bàn có khách thì cộng số khách. Tách bàn ra lại thì số ở lại bàn chính, bàn vừa tách chưa có số, nhân viên sửa nếu cần.
6. Báo cáo chỉ tính bàn có đơn hoàn tất trong kỳ. **Bình quân mỗi khách** = tiền bán của các bàn **đã ghi số khách** chia cho số khách của đúng các bàn đó. Luôn nói rõ ghi được bao nhiêu trên tổng số bàn, để không ai đọc nhầm khi nhân viên quên ghi.

## Tiêu chí chấp nhận
- AC1. Ghi 4 khách → phiên bàn và sơ đồ bàn đều thấy 4. Gửi lại → không đổi. Xóa số → trống.
- AC2. 0, 201 → 400. Bàn đã đóng → 409 `SESSION_CLOSED`. Bếp, kho → 403; cửa hàng, tenant khác → 404.
- AC3. Nhận khách đặt 6 người → bàn có 6. Gắn vào bàn đã ghi 5 → vẫn 5.
- AC4. Gộp bàn 4 khách với bàn 2 khách → 6. Gộp bàn trống → không đổi. Tách ra → bàn chính 6, bàn tách trống.
- AC5. Hai bàn, một bàn 2 khách trả 200.000 thành hai bill, một bàn chưa ghi trả 50.000 → 2 bàn, 1 bàn đã ghi, 2 khách, tiền của bàn đã ghi 200.000.
- AC6. Đơn mang đi, đơn hủy, bàn đang mở không tính.

## Lạm dụng
Số khách không đi vào tiền phải thu, hoa hồng hay cảnh báo, nên khai sai không được lợi gì. Không ghi nhật ký. Khách quét QR không thấy và không sửa được.

## Dữ liệu và API
V78: `sales_order.guests` (trống được), chỉ có ở bill chính của đơn tại bàn. `PUT /api/v1/stores/{storeId}/sessions/{id}/guests`. `SessionView`, `FloorTable` thêm `guests`; `SalesReport` thêm `guests`.

## Câu hỏi còn mở
- Có quán nào muốn bắt buộc nhập không? Chờ quán dùng thử.

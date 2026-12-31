# RPT-1: Báo cáo bán hàng theo khoảng ngày

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (đọc số tiền, không ghi, không migration)

## Vấn đề
Màn Trong ngày trả lời "hôm nay thế nào". Chủ quán còn hỏi: tuần này so với tuần trước ra sao, món nào bán chạy, món nào không ai gọi, giờ nào cần thêm người, ai bán nhiều, ca của ai hay lệch.

## Phạm vi
Làm: một cửa hàng, khoảng ngày tùy chọn tới 92 ngày; tổng quan, theo món, theo nhân viên, theo ca; so với kỳ liền trước; tải bảng món về CSV.

Không làm: gộp nhiều cửa hàng, doanh thu theo kênh online (chưa có kênh), lãi (RPT-2), gửi báo cáo tự động, thuế.

## Quy tắc
1. Cùng định nghĩa với "Trong ngày" (`docs/08` mục 8): chỉ tính đơn **đã hoàn tất**, theo **ngày kinh doanh**. Báo cáo một ngày phải bằng đúng màn Trong ngày của ngày đó.
2. **Bán được** = tiền món − giảm giá. Hoàn tiền ghi riêng, không trừ vào bán được.
3. **Kỳ trước** là khoảng cùng số ngày, liền trước. Kỳ đang xem có cả hôm nay thì kỳ trước chỉ tính tới **cùng thời điểm**, để buổi sáng không bị so với trọn ngày.
4. **Theo món:** số phần và tiền theo giá lúc bán, **trước khi giảm giá cả đơn**, vì khoản đó không thuộc món nào. Món tặng đếm riêng, không tính là tiền. Tên là tên lúc bán gần nhất. Tổng tiền món + tiền món tặng = doanh số gộp.
5. **Theo nhân viên:** tính cho người **mở đơn**. Đây là khối lượng việc, không phải thước đo giỏi kém; giao diện ghi rõ.
6. **Theo ca:** chỉ ca đã đóng. Ca đang mở không hiện con số nào (đếm mù).
7. **Dịch vụ và hàng:** tách bán được thành tiền dịch vụ và tiền hàng khách thực trả, sau giảm giá, chưa trừ hoàn. Phí dịch vụ, phụ thu, phí giao ghi riêng.
8. Chỉ chủ quán và quản lý được giao cửa hàng đó.
9. **Số khách, tiền mỗi khách:** chỉ từ bàn đã ghi số khách, luôn nêu ghi được bao nhiêu trên tổng số bàn ([DIN-7](DIN-7-so-khach-moi-ban.md)).

## Tiêu chí chấp nhận
- AC1. Báo cáo một ngày bằng số ở "Trong ngày": bán được, giảm giá, hoàn, hủy, số đơn.
- AC2. Tổng theo ngày = tổng theo giờ = tổng theo nhân viên = tổng theo loại đơn = bán được của cả kỳ.
- AC3. Tiền món + món tặng = bán được + giảm giá.
- AC3b. Tiền dịch vụ + tiền hàng + phí, phụ thu = bán được.
- AC4. Đơn đang mở, đã hủy, đã dồn không tính. Đơn lúc 01:00 thuộc ngày hôm trước.
- AC5. Kỳ trước tính tới cùng thời điểm.
- AC6. Đổi tên món: một dòng, tên mới nhất.
- AC7. Thu ngân, phục vụ, bếp, kho → 403. Cửa hàng, tenant khác → 404. Khoảng ngược hoặc quá 92 ngày → 409 `BAD_PERIOD`.
- AC8. Ca đang mở không xuất hiện.
- AC9. Số câu lệnh không tăng theo số đơn.

## Lạm dụng
- **Che doanh thu (F-30):** không có tham số nào để loại bớt đơn khỏi báo cáo. Bộ lọc trên màn hình chỉ đổi danh sách đang xem; số ở Tổng quan và tệp CSV luôn đủ cả kỳ.
- **Nhân viên dò số phải có của ca:** ca chưa đóng không hiện; thu ngân không vào được.
- **Mang số liệu ra ngoài:** CSV chỉ có tên món và số bán, không có khách hay nhân viên.
- **Truy vấn nặng để phá:** giới hạn 92 ngày, cùng mức giới hạn số lần gọi như mọi API.

## Dữ liệu và API
`GET /api/v1/stores/{storeId}/sales-report?from&to` · `GET /api/v1/stores/{storeId}/shifts?from&to`. Không bảng mới; dùng chỉ mục `sales_order_day`.

## Câu hỏi còn mở
- Bill tách ra tính cho người tách. Quán có muốn tính cho người mở bàn không? Giả định: không.

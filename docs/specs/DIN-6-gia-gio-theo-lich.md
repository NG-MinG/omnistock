# DIN-6: Giá phòng, bàn theo khung giờ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, migration)

## Vấn đề
Phòng hát, bàn bida gần như luôn có hai giá: trưa rẻ, tối và cuối tuần đắt. Hiện mỗi bàn chỉ có một giá giờ ([DIN-5](DIN-5-tinh-gio.md)), nên nhân viên phải sửa giá bàn mỗi chiều, và khách ngồi vắt qua giờ đổi giá thì phải tính tay.

## Phạm vi
**Làm:** dùng lại **Giá theo lịch** ([CAT-8](CAT-8-gia-theo-lich.md)), thêm loại lịch "tiền giờ": phần trăm, số tiền hoặc đặt thẳng giá, cửa hàng, khoảng ngày, thứ, khung giờ. Khách ngồi vắt qua giờ đổi giá thì mỗi phút tính theo giá của phút đó.

**Không làm:** giá theo số người · gói giờ trả trước · lịch riêng cho từng phòng hay khu · lịch giảm hẳn một số tiền.

## Quy tắc
1. Mỗi lịch áp cho **món** hoặc cho **tiền giờ**, không cả hai. Muốn giảm cả hai thì tạo hai lịch. Lịch tiền giờ không chọn nhóm món, không áp cho đơn web.
2. Giá một giờ sau lịch = giá giờ của bàn đổi theo phần trăm, số tiền, hoặc đúng giá đã đặt (CAT-8, quy tắc 3). Trùng lịch thì chọn một, theo thứ tự của CAT-8, quy tắc 6.
3. **Chốt lúc đồng hồ bắt đầu:** giá thường và các mốc đổi giá của 3 ngày tới được chụp vào đồng hồ. Tạo, sửa, tắt lịch sau đó không đổi đồng hồ đang chạy. Quá 3 ngày thì về giá thường.
4. Phút thứ n tính theo giá đang áp lúc phút đó bắt đầu. Tiền giờ = tổng (giá × số phút ở giá đó) ÷ 60, bỏ phần lẻ dưới một đồng **một lần** ở tổng.
5. Phần làm tròn lên tính theo giá của **phút cuối khách đã ngồi**: khách về 17:50 không bị tính giá sau 18:00.
6. Chuyển sang bàn cùng giá thường, cùng cách làm tròn thì đồng hồ chạy tiếp với các mốc đã chụp. Khác thì bàn mới chụp lại từ đầu. Chạy tiếp khi đã thu tiền: giữ các mốc đã chụp.
7. Khách quét QR thấy giá đang áp, và mốc đổi giá kế tiếp trong 12 giờ tới, trước khi gọi món.
8. Nhân viên thấy bill chia theo từng giá: "60 phút × 60.000 ₫, 30 phút × 90.000 ₫".
9. Quyền đặt lịch, nhật ký, giới hạn 50 lịch đang bật: như CAT-8.

## Tiêu chí chấp nhận
- AC1. Giá 60.000, sau 18:00 tăng 50% (90.000). Ngồi 17:00–18:30 → 60.000 + 45.000 = 105.000.
- AC2. Bước 30 phút, ngồi 17:00–17:50 → 60 phút × 60.000 = 60.000, không có phút nào giá 90.000.
- AC3. Ngồi qua hai mốc, qua nửa đêm, qua ngày lịch không áp: số phút từng giá cộng lại đúng số phút tính tiền.
- AC4. Tắt hay sửa lịch khi đồng hồ đang chạy → tiền không đổi. Mở bàn khác sau đó → theo lịch mới.
- AC5. Lịch món không đổi tiền giờ, lịch tiền giờ không đổi giá món nào. Lịch của cửa hàng khác không áp.
- AC6. Không có lịch: mọi số như trước, kể cả đồng hồ mở trước khi nâng cấp.
- AC7. Quản lý sửa giờ kết thúc sớm hơn → tính lại theo các mốc đã chụp.
- AC8. Lịch tiền giờ có nhóm món, hoặc áp cho đơn web → 400.
- AC9. Trang khách: giá đang áp và mốc kế tiếp khớp với tiền sẽ tính.

## Lạm dụng
- **Quản lý tạo lịch giảm giá cho người quen:** đồng hồ đang chạy không đổi; mọi lần tạo, tắt có nhật ký; quán chọn được chỉ chủ đặt giá.
- **Mở bàn trước giờ cao điểm để giữ giá:** các mốc đã chụp gồm cả giờ cao điểm, nên không giữ được giá rẻ.
- **Khách nói không biết giá đổi:** trang khách nói trước mốc kế tiếp. Niêm yết ngoài phòng là việc của quán.
- Tenant khác: RLS như cũ.

## Dữ liệu và API
V54: `price_schedule.table_time`; `table_clock.rates` (jsonb, chỉ ghi lúc tạo, ứng dụng không có quyền sửa). `catalog` công khai `TimePricing` cho `dining`.

`PUT /menu/price-schedules/{id}` nhận thêm `tableTime` · đồng hồ có thêm `parts` · trang khách có thêm `nextRate`.

⚖️ Niêm yết giá thay đổi theo giờ: **chưa xác minh**, hỏi cùng CAT-8.

## Phát hành
Chỉ thêm cột có mặc định. Lùi về bản cũ khi còn đồng hồ đang chạy có mốc: bản cũ tính theo giá thường; dừng hết đồng hồ trước.

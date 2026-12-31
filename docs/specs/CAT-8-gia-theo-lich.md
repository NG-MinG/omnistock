# CAT-8: Giá theo lịch

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (giá bán, migration)

## Vấn đề
Mỗi món chỉ có một giá cố định. Quán cà phê bán giờ vàng 14:00–17:00, quán ăn phụ thu ngày Tết, cửa hàng quần áo xả hàng cuối tuần đều phải sửa giá từng món lúc bắt đầu, rồi sửa lại lúc hết giờ. Quên một bên là bán sai giá cả buổi.

## Phạm vi
**Làm:** lịch giảm hoặc tăng giá theo phần trăm, theo số tiền, hoặc một đồng giá (bổ sung 25/12/2026); chọn được món nào, cửa hàng nào, khoảng ngày nào, thứ và giờ nào; tự áp và tự hết.

**Không làm:** giá cố định riêng từng món theo giờ · cộng dồn nhiều lịch · mua 2 tặng 1 · đổi giá tùy chọn · đẩy giá lên sàn · báo cáo riêng số tiền giảm theo lịch.

## Quy tắc
1. Lịch gồm: tên khách nhìn thấy, **đúng một** cách đổi (phần trăm: giảm 1–90, tăng 1–100; số tiền: giảm hoặc tăng; đồng giá), mọi món hoặc một số nhóm món, cả quán hoặc một cửa hàng, ngày bắt đầu và kết thúc (có thể trống), khung giờ và thứ trong tuần (có thể trống), đang bật hay tắt.
2. Giá tính từ **giá thường**: giá riêng của cửa hàng, không có thì giá chung. Sửa giá thường trong lúc lịch chạy thì giá bán đổi theo.
3. Đổi theo phần trăm thì làm tròn tới 1.000 ₫; món dưới 10.000 ₫ tới 100 ₫. Làm tròn không làm giá giảm thành cao hơn hay giá tăng thành thấp hơn giá thường. Đổi theo số tiền và đồng giá thì **không làm tròn**.
   - Bớt số tiền mà món còn dưới 10% giá thường thì món đó **giữ giá thường**, để món rẻ không thành cho không.
   - Đồng giá **không làm món đang rẻ hơn đắt lên**. Riêng tiền giờ của bàn thì đặt đúng giá đó, cao hay thấp hơn giá thường.
   - Món 0 đồng, bàn không tính giờ thì không đổi.
4. Tùy chọn (topping) giữ nguyên giá. Combo theo nhóm chứa combo.
5. Giờ Việt Nam. Đúng giờ bắt đầu là áp, đúng giờ kết thúc là hết. Khung giờ qua đêm tính theo **ngày bắt đầu**, cho cả thứ và khoảng ngày. Ngày kết thúc vẫn còn áp.
6. Một món một lúc chỉ theo **một** lịch, không cộng dồn. Trùng nhau thì chọn lần lượt: lịch có ngày, lịch của riêng cửa hàng, lịch theo nhóm món, lịch tạo sau.
7. Lịch luôn áp cho khách mua tại quán. Áp cho đơn web và các kênh khác thì phải bật riêng. Món có **giá riêng của kênh** thì kênh đó giữ giá riêng.
8. Giá chốt **lúc gửi món**, chụp vào dòng đơn như mọi giá khác. Lịch bắt đầu hay hết không đổi món đã gọi.
9. Khách quét QR phải chờ nhân viên nhận thì trả **giá lúc khách bấm gửi**, kể cả khi nhân viên nhận sau giờ hết hạn.
10. Giá vừa đổi mà điện thoại khách còn hiện giá cũ thì máy chủ từ chối lượt gửi và khách xem lại giá mới; không âm thầm tính giá khác.
11. Khách và nhân viên thấy giá đang bán kèm tên lịch; giá giảm thì thấy cả giá thường.
12. Không xóa lịch, chỉ tắt. Tối đa 50 lịch đang bật.

## Quyền
Như đặt giá: chủ quán, hoặc quản lý phụ trách mọi cửa hàng khi quán cho quản lý đặt giá ([TEN-9](TEN-9-cau-hinh.md), quy tắc 11). Tắt lịch cũng là đổi giá. Quản lý không được đặt giá vẫn xem được danh sách.

## Tiêu chí chấp nhận
- AC1. Giảm 20% món 45.000 → bán 36.000 ở màn nhân viên, trang khách và dòng đơn; hết lịch về 45.000; món đã gọi giữ giá cũ.
- AC2. Làm tròn đúng quy tắc 3, gồm món 2.000, 12.300 tăng 1%, món 0 đồng.
- AC3. Đúng phút bắt đầu, đúng phút kết thúc, qua đêm sang ngày sau ngày kết thúc, ngày không nằm trong thứ đã chọn.
- AC4. Bốn bậc ưu tiên ở quy tắc 6; hai lịch cùng chạy không cộng dồn.
- AC5. Lịch của cửa hàng 1 không đổi giá cửa hàng 2; lịch theo nhóm không đổi nhóm khác.
- AC6. Lịch chỉ tại quán: đơn web và Zalo giữ giá thường. Bật các kênh: theo lịch, trừ kênh có giá riêng.
- AC7. Khách gửi lượt trong giờ vàng, nhân viên nhận khi lịch đã tắt → bill theo giá giờ vàng.
- AC8. Khách gửi kèm tổng tiền cũ sau khi giá đổi → 409 `TOTAL_CHANGED`, không có món nào vào bếp.
- AC9. Thu ngân, quản lý một chi nhánh → 403. Quản lý khi quán chỉ cho chủ đặt giá → 409 `PRICE_BY_OWNER`, cả lúc tắt lịch.
- AC10. Nhóm món, cửa hàng của quán khác → 404. Phần trăm 0, −91, 101; ngày kết thúc trước ngày bắt đầu; giờ sai dạng → 400.
- AC11. Gửi lại cùng nội dung không tạo bản hai; sửa từ bản cũ → 409. Mọi thay đổi có nhật ký.
- AC12. Đọc thực đơn dùng số câu lệnh không đổi theo số lịch. Lịch bật thứ 51 → 409.
- AC13. Bớt 10.000: món 45.500 còn 35.500, món 12.000 còn 2.000, món 11.000 và 8.000 giữ giá. Thêm 5.000: 45.000 thành 50.000, món 0 đồng vẫn 0.
- AC14. Đồng giá 29.000: món 45.000 còn 29.000, món 15.000 giữ giá. Tiền giờ 60.000 đặt 99.000 từ 18:00 tới 22:00 → đúng 99.000 trong khung đó.
- AC15. Không chọn cách nào, chọn hai cách, số tiền 0, đồng giá 0 → 400. Trang cũ chỉ gửi phần trăm vẫn chạy.

## Ca lỗi
- Mất mạng lúc lưu: gửi lại cùng mã, không trùng.
- Màn hình nhân viên mở sẵn qua giờ đổi giá: tự tải lại; giá trong đơn luôn do máy chủ tính lúc gửi.

## Lạm dụng
- **Giữ món khách đã trả giá thường, chờ giờ vàng mới gửi:** nhân viên không tắt mở được lịch; món gửi bếp có giờ gửi. Bếp làm trước khi có phiếu là dấu hiệu của [F-01](../03-chong-gian-lan-pha-hoai.md).
- **Quản lý bật giảm giá cho người quen rồi tắt:** quán chọn chỉ chủ đặt giá; mọi lần bật, tắt có nhật ký với người làm và giờ.
- **Khách chỉnh giờ điện thoại:** máy chủ quyết theo giờ của nó.
- **Khách gửi lượt trong giờ vàng rồi để đó:** lượt chờ hết hạn theo mức đã đặt ở Thiết lập.
- Tenant khác: RLS, khóa ngoại ghép.

## Dữ liệu và API
V51: bảng `price_schedule`, `price_schedule_category`, đều có `tenant_id`, RLS ép buộc, khóa ngoại ghép; ứng dụng không có quyền xóa lịch. V57: `percent` được trống, thêm `amount`, `fixed_price`, ràng buộc đúng một cột có giá trị.

`GET /menu/price-schedules` · `PUT /menu/price-schedules/{id}` · `GET /stores/{id}/menu` thêm `usualPrice`, `schedule` ở từng món · `GET /public/menu` thêm `usualPrice`, `schedule` · `PUT /public/rounds/{id}` nhận thêm `total` không bắt buộc, trang cũ vẫn chạy.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. ⚖️ Mức giảm tối đa khi khuyến mại, việc thông báo khuyến mại và niêm yết giá có phụ thu: **chưa xác minh**, hỏi luật sư trước khi hướng dẫn quán.

## Phát hành
Chỉ thêm bảng. Quán không tạo lịch thì không đổi gì. Lùi lại: tắt mọi lịch. Bản trước V57 không đọc được lịch theo số tiền hay đồng giá, kể cả lịch đã tắt: trước khi lùi phải đổi chúng về phần trăm.

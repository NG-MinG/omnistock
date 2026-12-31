# 10. Báo cáo bán hàng

Dành cho chủ cửa hàng và quản lý. **Trong ngày** ([bài 5](5-thu-tien-ca.md#6-chủ-cửa-hàng-quản-lý-xem-trong-ngày)) trả lời "hôm nay thế nào"; **Báo cáo** trả lời "tuần này, tháng này thế nào".

## Quy trình xem mỗi tuần

| Bước | Xem ở | Để quyết định |
|---|---|---|
| So với kỳ trước | Tổng quan | Có cần tìm hiểu vì sao tăng, giảm |
| Giờ đông, ngày đông | Tổng quan | Xếp người, chuẩn bị hàng |
| Mặt hàng bán chạy, mặt hàng chưa bán được | Hàng | Giữ, bỏ hay đổi mặt hàng |
| Mặt hàng còn lãi bao nhiêu | Lãi gộp ([bài 11](11-nhap-hang.md#7-xem-lãi-gộp)) | Đổi giá, đổi nguồn nhập |
| Ca hay lệch tiền | Ca | Hỏi lại người giữ ca |
| Cả năm đã bán bao nhiêu | [Doanh thu cả năm](10-bao-cao.md#5-xem-doanh-thu-cả-năm) | Hỏi kế toán về hóa đơn, thuế đúng lúc |

**Quy tắc**
- Chỉ tính đơn **đã xong**. Đơn đang bán và đơn hủy không tính.
- **Bán được** là tiền mặt hàng sau khi giảm giá. Hoàn tiền ghi riêng, vào ngày duyệt hoàn chứ không phải ngày bán. Thu nhầm rồi hoàn trước khi đóng đơn thì không tính.
- Đơn sau nửa đêm, trước 4 giờ sáng, tính cho ngày hôm trước.
- Thu ngân, nhân viên bán hàng, thủ kho không xem được báo cáo.

## 1. Xem tổng quan
Vào **Báo cáo**.

![Tổng quan báo cáo](anh/10-1-tong-quan.png)

1. Khoảng ngày đang xem. Bấm để đổi.
2. Tiền bán được, số đơn, và hơn kém bao nhiêu so với khoảng liền trước. Kỳ chưa hết thì chỉ so tới **cùng giờ**.
3. Từng ngày. Bấm một cột để mở đúng ngày đó. Xem nhiều ngày thì gộp thành tuần; bấm một tuần để xem riêng tuần đó.
4. Năm mặt hàng nhiều tiền nhất.

Có đơn bán qua sàn, mạng xã hội hay web thì ngay dưới số bán được có **Theo kênh bán**: tiền, số đơn và phần trăm của từng kênh. Hôm nay thì xem ở **Trong ngày**.

Chi nhánh có dịch vụ thì dưới số bán được có thêm tiền **dịch vụ** và tiền **hàng**, đã trừ giảm giá, chưa trừ hoàn tiền.


## 2. Đổi khoảng ngày

![Chọn khoảng ngày](anh/10-2-chon-ngay.png)

1. Chọn nhanh: tuần này, tháng này, tháng trước…
2. Hoặc bấm ngày đầu, rồi ngày cuối. Muốn xem một ngày thì bấm ngày đó hai lần. Mỗi lần xem nhiều nhất 3 tháng.

## 3. Xem từng mặt hàng

![Báo cáo mặt hàng](anh/10-3-mon.png)

1. **Chưa bán**: mặt hàng đang có mà không bán được cái nào trong khoảng này.
2. Chỉ xem một nhóm hàng.
3. Tải bảng về máy, mở bằng Excel hoặc Google Trang tính. Tệp luôn có đủ mọi mặt hàng, không theo bộ lọc.
4. Bấm tên cột để sắp xếp.

Tiền của từng mặt hàng là trước khi giảm giá cả đơn. Mặt hàng tặng đếm ở cột **Tặng**, không tính là tiền.

## 4. Xem nhân viên và ca
Phần **Nhân viên** tính cho **người mở đơn**, kể cả khi người khác nhân viên bán hàng hay thu tiền. Dùng để biết ai đang làm nhiều, không đủ để kết luận ai bán giỏi hơn.

![Các ca đã đóng](anh/10-4-ca.png)

1. Chỉ xem các ca lệch tiền.
2. Thiếu hoặc thừa bao nhiêu. Bấm vào hàng để mở ngày đó và xem cách tính.

Ca đang mở không hiện ở đây, để người giữ ca đếm tiền xong mới biết số phải có.

## 5. Xem doanh thu cả năm
Chỉ **chủ cửa hàng** xem được. Ở cuối phần **Tổng quan**, bấm **Doanh thu cả năm, mọi chi nhánh**.

![Doanh thu cả năm](anh/10-5-ca-nam.png)

1. Tiền bán được từ 01/01 của mọi chi nhánh, mọi kênh bán, chưa trừ tiền hoàn. Có cộng số đã bán trước khi dùng Omnistock nếu bạn đã nhập.
2. Đã tới bao nhiêu phần trăm của mức cần nhắc.
3. **Đặt mức cần nhắc** hoặc **Sửa mức**: nhập mức cả năm và số đã bán trước khi dùng Omnistock. Bỏ trống mức thì không nhắc.
4. Từng tháng. Cửa hàng có nhiều chi nhánh thì bên dưới có thêm phần của từng chi nhánh.

Khi bán được 80% mức đã đặt, màn **Trong ngày** hiện một dòng nhắc; tới mức thì đổi câu. Omnistock không chặn bán.

**Omnistock không biết mức nào đúng với cửa hàng bạn** và không kết luận cửa hàng có phải xuất hóa đơn hay nộp thuế hay không. Hãy hỏi kế toán rồi nhập con số họ đưa. Sang năm mới, mức cũ được giữ lại, còn số đã bán trước tính lại từ 0.

*Đặc tả: [RPT-1](../specs/RPT-1-bao-cao-ban-hang.md), [EIN-5](../specs/EIN-5-doanh-thu-ca-nam.md) · Kết quả kiểm thử: [báo cáo](../kiem-thu/14-bao-cao.md), [doanh thu cả năm](../kiem-thu/49-doanh-thu-ca-nam.md)*

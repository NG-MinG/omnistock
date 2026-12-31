# 12. Bán lẻ: hàng hóa, mã vạch, bán ở quầy

Dành cho quán có bán thứ đưa ngay cho khách: nước lon, bánh gói, áo, bia thùng.

> Chỉ bán lẻ thì chọn đúng ngành của mình, ví dụ **Tạp hóa** hay **Thời trang** ([bài 1, mục 6](1-mo-quan-nhan-su.md#6-chọn-ngành)): mục **Thực đơn** thành **Hàng hóa**, nút **Thêm hàng** tạo ngay hàng có sẵn. Ảnh dưới đây chụp ở quán bán cả đồ ăn.

## Quy trình

| Bước | Ai làm |
|---|---|
| Tạo hàng, gắn mã vạch, in tem | Chủ quán; quản lý phụ trách mọi cửa hàng |
| Nhập hàng vào kho | Thủ kho, quản lý, chủ quán |
| Bán ở quầy | Thu ngân, quản lý, chủ quán |
| Đếm hàng | Như [kiểm kê kho](7-kho.md) |

**Quy tắc**
- Hàng hóa không qua bếp. Tạo xong là kho tự theo dõi, bán một trừ một.
- Mỗi mã vạch chỉ gắn cho một loại hàng. Hàng ngừng bán vẫn giữ mã.
- Thu đủ tiền mới giao được hàng.
- Kho báo hết vẫn bán được ở quầy, vì hàng đang trên tay khách. Kho sẽ âm: nhập bù phiếu còn thiếu hoặc kiểm kê lại.

Máy quét loại cắm USB hoặc Bluetooth, gõ như bàn phím và tự bấm Enter sau mỗi mã, là dùng được. Chưa quét được bằng máy ảnh điện thoại.

## 1. Thêm hàng hóa
Vào **Thực đơn**, bấm **…**, chọn **Thêm hàng hóa**.

![Thêm hàng hóa](anh/12-1-hang-hoa.png)

1. **Bán nguyên món** đã bật sẵn. Món đang có, như lon bia, thì mở món đó và bật lên.
2. Quét mã trên bao bì. Hàng có nhiều mã thì quét lần lượt.
3. Đơn vị: chai, lon, hộp. Lưu rồi thì **không đổi được**.
4. Bán cả thùng: tạo hàng lẻ trước, rồi tạo thùng và chọn hàng lẻ ở đây. Ghi số lượng trong thùng ngay bên dưới. Bán một thùng, kho trừ 24 chai.
5. Bấm **Lưu hàng**.

### Bán cả hộp, cả vỉ, cả viên
Tạo **viên** trước. Rồi tạo **vỉ** là thùng của viên, 10 viên; tạo **hộp** cũng là thùng của **viên**, 100 viên. Cả hộp lẫn vỉ đều chọn viên, không chọn hộp là thùng của vỉ.

Lúc nhập, kiểm kê, đặt hàng thì chọn **hộp** hay **vỉ** ngay cạnh ô số lượng, máy tự đổi ra viên. Màn **Kho** ghi cả hai cách: 234 viên và 2 hộp 3 vỉ 4 viên.

### Dịch vụ: cắt tóc, sửa máy, công lắp đặt
Bấm **…**, chọn **Thêm dịch vụ**; ở phiếu hàng hóa thì bật **Là dịch vụ**. Bán chung đơn với hàng, nhưng không có tồn và không bao giờ báo hết. Khách trả lại thì chỉ hoàn tiền. Lưu rồi thì không đổi qua lại giữa hàng và dịch vụ được.

### Giá sỉ: mua nhiều thì rẻ hơn

![Giá sỉ theo số lượng](anh/12-9-gia-si.png)

1. Bấm **Thêm mức**, tối đa 5 mức.
2. Mua từ bao nhiêu.
3. Giá **mỗi cái** khi đạt mức đó. Phải thấp hơn giá bán, và mức sau rẻ hơn mức trước.

Mua 12 chai thì cả 12 chai tính 9.000 ₫, không chỉ chai thứ 12. Hàng nhiều cỡ, màu thì cộng chung: 3 áo đỏ và 3 áo xanh là 6 áo. Giỏ hàng ghi "giá sỉ" cạnh giá.

Giá sỉ áp cho đơn nhân viên lập ở quầy, tại bàn, mang đi, Zalo, Facebook. Đơn sàn và đơn khách tự đặt vẫn theo giá thường.

### Bán theo cân, theo mét, theo lít

![Hàng bán theo kg](anh/12-12-ban-theo-can.png)

1. Giá của **một kg** (một mét, một lít).
2. Chọn **Kg**, **Mét** hoặc **Lít**. Hàng lưu rồi thì không đổi được.
3. Cân của cửa hàng in được tem mã vạch: ghi **7 số đầu** của tem vào đây. Không có tem thì để trống.

Kho tự tính theo gam, milimét, mililít. Hàng cân không có giá sỉ, thùng, serial, và không nằm trong combo. Món phải nấu như cua, tôm cũng chọn **Kg** được, ở phần **Cách bán** của món.

Khách tự gọi qua QR và web **không thấy** hàng cân, vì chưa cân thì chưa biết tiền.

### Bảo hành: máy có số serial, IMEI

![Bật ghi serial](anh/12-10-bao-hanh.png)

1. Bật **Ghi số serial**.
2. Số tháng bảo hành. Ghi 0 nếu chỉ cần số máy, không bảo hành.

Quán chọn ngành ăn uống không thấy phần này. Đổi số tháng chỉ áp cho máy bán từ lúc đó; máy đã bán giữ hạn cũ. Cách ghi số máy: xem mục 4.

## 2. Thêm hàng nhiều cỡ, màu
Bấm **…**, chọn **Thêm hàng nhiều cỡ, màu**.

![Thêm áo nhiều cỡ, màu](anh/12-2-nhieu-loai.png)

1. Giá chung cho mọi loại.
2. Gõ một màu rồi bấm Enter, hoặc chọn màu gợi ý. Lặp lại cho màu kế tiếp.
3. Cỡ cũng vậy. Không cần thì bấm ✕ để bỏ. Có thể thêm thuộc tính khác, tối đa ba.

Mỗi màu ghép với mỗi cỡ thành một loại. Kéo xuống để xem từng loại:

![Giá và mã từng loại](anh/12-3-gia-ma-tung-loai.png)

1. Loại nào giá khác thì ghi giá riêng. Để trống là theo giá chung.
2. Quét mã của loại đó. Không có mã thì bấm hình đũa thần ở cuối ô để tạo.
3. Không có loại này thì tắt đi.
4. Bấm **Lưu hàng**.

Mã tự tạo bắt đầu bằng số 2, chỉ dùng trong quán.

## 3. In tem
Bấm **…**, chọn **In tem mã vạch**.

![In tem](anh/12-4-in-tem.png)

1. Chọn giấy: cuộn tem 40 × 30 mm, hoặc giấy A4 rồi cắt.
2. Nhập số tem cho từng loại.
3. Bấm in. Ở hộp thoại in, chọn đúng máy in và để tỉ lệ **100%**.

In thử một tem và quét lại trước khi in nhiều.

## 4. Bán ở quầy
Mở ca trước, rồi vào **Quầy**.

![Bán ở quầy](anh/12-5-quay.png)

1. Quét hàng, con trỏ ở đâu cũng nhận. Không có máy quét thì bấm hàng, hoặc tìm theo tên. Hàng nhiều cỡ thì chọn cỡ, màu.
2. Xem lại hàng và số lượng. Bấm − về 0 là bỏ hàng đó.
3. Nhập số tiền khách đưa, hoặc bấm mệnh giá gợi ý. Đưa vừa đủ thì bỏ qua.
4. Bấm **Thu**, rồi đưa hàng cho khách.
5. **Khách, giảm giá, thu sau**: chuyển sang trang của đơn để tích điểm, giảm giá, nhập voucher rồi thu.

Trên điện thoại, bấm **Tính tiền** để mở phần này.

![Thối tiền](anh/12-6-thoi-tien.png)

1. Số tiền phải thối, giữ trên màn hình cho tới khách sau.
2. Bấm **Khách tiếp theo**, hoặc quét luôn hàng của khách sau.

**Mất mạng khi đang thu:** bấm **Thu** lại. Phần mềm làm tiếp chỗ dở, không thu hai lần.

**Chưa thu xong mà phải bán cho khách khác:** đơn đó nằm ở **Đơn hàng**, vào đó thu tiếp.

Phở, cà phê và món phải làm thì bán ở **Bàn** hoặc **Mang đi**. Hai màn này cũng bán được hàng hóa.

### Cân hàng rồi bán

![Nhập số cân](anh/12-13-nhap-so-can.png)

1. Bấm hàng, gõ số trên mặt cân. `1,25` và `1.250` đều là một ký hai rưỡi.
2. Xem tiền, bấm **Thêm**.

Có tem cân thì quét tem, khỏi gõ.

![Giỏ có hàng cân](anh/12-14-gio-co-hang-can.png)

1. Gõ nhầm thì bấm vào số cân để sửa.
2. Bỏ cả lần cân.

Mỗi lần cân là một dòng riêng. Khách trả thì trả cả túi, không trả một phần của túi.

**Trước khi dùng tem cân:** quét thử một túi, so số ký trên màn hình với số trên tem. Lệch nghĩa là cân đang in tiền thay cho gam: đổi kiểu tem trên cân, hoặc gõ tay.

### Ghi số serial của máy vừa bán
Thu tiền xong, bấm **Ghi số serial**. Để sau cũng được: mở đơn ở **Đơn hàng**.

![Ghi serial vào đơn](anh/12-11-ghi-serial.png)

1. Quét mã trên máy, hoặc gõ rồi bấm **Ghi**. Đơn có hai loại máy chưa đủ số thì bấm vào ô của đúng máy trước khi quét.
2. Hạn bảo hành tính từ ngày bán.
3. Ghi nhầm thì bấm ✕. Thu ngân tự bỏ được số mình vừa ghi trong 15 phút; sau đó cần quản lý.

**Khách mang máy tới bảo hành:** vào **Đơn hàng**, mở **Tìm theo hàng** (quán ăn: **Tìm theo món**), quét serial. Đơn cũ mấy năm vẫn ra.

**Báo "Serial này đã ghi ở…":** máy đó đã bán ở đơn khác. Khách đang trả máy thì chờ quản lý duyệt phiếu trả, số tự thả ra. Ghi nhầm ở đơn kia thì mở đơn đó, bỏ số.

**Giao phiếu cho khách:** đơn đã xong thì bấm **In phiếu kèm serial**. Phiếu có số máy và ngày hết bảo hành.

## 5. Quét khi nhập, xuất, đếm kho
Vào **Kho**, mở phiếu nhập, xuất hoặc kiểm kê rồi quét.

![Quét khi nhập kho](anh/12-7-quet-kho.png)

1. Hàng vừa quét và số đang ghi.
2. Mỗi lần quét cộng thêm một. Quét mã thùng thì cộng cả thùng. Sửa tay được.

## Khách trả hàng
Hàng **đã giao**: làm theo [bài 13. Đổi, trả hàng](13-doi-tra-hang.md). Hàng **chưa giao** mà khách bỏ: hủy ở trang của đơn, quản lý duyệt, hàng về kho.

*Đặc tả: [CAT-1](../specs/CAT-1-hang-hoa-bien-the-ma-vach.md), [INV-11](../specs/INV-11-serial-bao-hanh.md), [CAT-12](../specs/CAT-12-ban-theo-can.md) · [Kết quả kiểm thử](../kiem-thu/16-ban-le.md)*

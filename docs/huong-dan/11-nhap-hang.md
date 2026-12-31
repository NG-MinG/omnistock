# 11. Nhập hàng, công nợ, lãi gộp

Dành cho chủ cửa hàng và quản lý; thủ kho chỉ cần đọc phần 2. Đang nợ ai bao nhiêu, hàng đắt lên chưa, mặt hàng nào còn lãi.

## Quy trình

| Bước | Ai làm | Điều gì đổi |
|---|---|---|
| Đặt hàng (có thể bỏ qua) | Chủ, quản lý | Chưa đổi gì |
| Nhận hàng | Thủ kho, quản lý, chủ | Kho tăng |
| Ghi giá theo giấy giao | Chủ, quản lý | Thành nợ, tính lại giá vốn |
| Trả tiền | Chủ, quản lý; thu ngân nếu chi từ két | Nợ giảm |
| Xem lãi gộp | Chủ, quản lý | |

**Quy tắc**
- Người nhận hàng không thấy giá. Người ghi giá thấy số đã đặt và số thực nhận.
- Mỗi đơn đặt chỉ nhận một lần. Giao thiếu thì đặt đơn mới cho phần còn lại.
- Không xóa được khoản nợ nào. Ghi sai thì ghi lại, sổ thêm một dòng bằng phần chênh.
- Nợ tính riêng từng chi nhánh.

### Lần đầu: đưa nhà cung cấp vào
Ít người thì bấm **Thêm nhà cung cấp**. Đang nợ sẵn thì mở nhà cung cấp đó, bấm "…", chọn **Điều chỉnh nợ** rồi nhập số đang nợ.

Có sẵn bảng Excel thì bấm "…", chọn **Nhập từ Excel**, dán bảng có cột **Tên**; thêm **Số điện thoại**, **Còn nợ**, **Trả trong (ngày)** nếu có. Bấm **Xem trước**.

![Nhập nhà cung cấp từ Excel](anh/11-0-nhap-nha-cung-cap.png)

1. Tên đã có thì bỏ qua cả dòng, kể cả nợ. Muốn sửa nợ của người đó thì dùng **Điều chỉnh nợ**.
2. So lại từng số nợ với sổ của bạn. Lúc này chưa ghi gì.
3. Bấm **Thêm … nhà cung cấp**. Nợ ghi vào chi nhánh đang mở.

Chỉ chủ cửa hàng nhập được dòng có nợ. Mất mạng giữa chừng thì bấm lại, nợ không bị cộng hai lần.

## 1. Đặt hàng
Vào **Nhập hàng**, phần **Đơn đặt**, bấm **Đặt hàng**.

![Đặt hàng](anh/11-1-dat-hang.png)

1. Chọn nhà cung cấp.
2. Nhập số lượng. Đã hẹn giá thì ghi thành tiền, chưa thì để trống.
3. Bấm **Ghi đơn đặt**.

Phần mềm không tự gửi đơn đi. Mở đơn, bấm "…", chọn **Chép để gửi Zalo** rồi dán cho nhà cung cấp; bản chép không kèm giá.

## 2. Nhận hàng
Thủ kho vào **Kho**, bấm **Nhập**. Quản lý bấm **Nhận hàng** ở **Nhập hàng**.

![Nhận hàng](anh/11-2-nhan-hang.png)

1. Chọn đơn đang chờ, hoặc nhà cung cấp nếu không đặt trước. Đi chợ thì để **Mua lẻ, đi chợ**.
2. Cân, đếm rồi ghi số **thực nhận**. Số đã đặt ghi ngay dưới tên hàng.
3. Bấm **Nhập kho**. Kho tăng ngay, chưa thành nợ.

## 3. Ghi giá
Vào **Nhập hàng**, phần **Phiếu nhập**, bấm phiếu có nhãn **Chờ ghi giá**. Quản lý tự nhận hàng thì màn hình này tự mở.

![Ghi giá](anh/11-3-ghi-gia.png)

1. Số thực nhận so với số đã đặt.
2. Chép **thành tiền** của dòng đó trên giấy giao hàng. Hàng tặng thì ghi 0.
3. Lệch từ 10% so với giá bình quân thì có nhãn. Xem lại có gõ thừa số 0 không, hay hàng đắt lên thật.
4. Bấm **Ghi nợ**. Mua lẻ đã trả tiền ngay thì chỉ ghi giá, không thành nợ.

Ghi sai thì bấm lại phiếu đó và sửa.

Trả lại hàng: vào **Kho**, bấm **Xuất**, chọn lý do **Trả nhà cung cấp**. Người khác duyệt xong, phiếu hiện ở đây để ghi giá, và nợ giảm.

## 4. Xem công nợ

![Công nợ](anh/11-4-cong-no.png)

1. Tổng đang nợ mọi nhà cung cấp ở chi nhánh này.
2. Số phiếu chưa ghi giá. Còn phiếu chờ thì tổng nợ **chưa đủ**.
3. Bấm vào để mở sổ nợ.

### Nhắc khi tới hạn trả
Mỗi nơi cho nợ một khác: xưởng bao bì 7 ngày, nhà phân phối bia 30 ngày. Mở nhà cung cấp, bấm "…", chọn **Sửa nhà cung cấp**.

![Đặt số ngày được nợ](anh/11-8-han-tra.png)

1. Số ngày được nợ, tính từ ngày **nhận hàng**. Ghi 0 là trả ngay, để trống là không nhắc.
2. Bấm **Lưu nhà cung cấp**.

![Khoản tới hạn](anh/11-9-toi-han.png)

1. Tổng đã quá hạn ở chi nhánh này.
2. Chỉ xem những nơi quá hạn hoặc sắp tới hạn.
3. Mỗi nơi quá hạn bao nhiêu, hoặc hạn gần nhất là ngày nào.

**Trong ngày** cũng nhắc có mấy nơi tới hạn trả. Tiền bạn trả luôn trừ vào khoản cũ nhất trước. Muốn được nhắc sớm hơn thì vào **Thiết lập**, phần **Kho**, sửa **Nhắc trả nhà cung cấp trước**.

## 5. Trả tiền nhà cung cấp

![Sổ nợ](anh/11-5-so-no.png)

1. Còn nợ bao nhiêu.
2. Từng lần nợ thêm, trả bớt, và còn nợ sau lần đó.
3. **Ghi đã trả**: chuyển khoản, hoặc tiền mặt không lấy từ két.
4. Sửa tên, số điện thoại, số ngày được nợ; chủ cửa hàng có thêm **Điều chỉnh nợ**.

![Hồ sơ nhà cung cấp](anh/11-10-ho-so.png)

1. **Hồ sơ**: người liên hệ, địa chỉ, mã số thuế, giờ giao. Nhập ở **Sửa nhà cung cấp**. Thủ kho không thấy phần này.
2. Bấm số để gọi.

**Lấy tiền trong két để trả** thì ghi ở **Tiền và ca**, chọn **Chi khác**, rồi chọn nhà cung cấp ở ô **Trả cho**. Người khác duyệt xong nợ mới giảm.

Phần mềm chưa đối chiếu được khoản chuyển khoản với ngân hàng. Mỗi tháng nên so sổ này với sổ của nhà cung cấp.

## 6. Khai chi phí nhỏ của combo
Ruy băng, thiệp, băng keo: không cần đếm từng thứ. Vào **Kho**, phần **Định lượng**, mở combo.

![Chi phí nhỏ mỗi combo](anh/11-6-chi-phi-nho.png)

1. Ước một số tiền cho mỗi combo. Giá vốn ước tính hiện ngay bên dưới.
2. Bấm **Lưu định lượng**.

## 7. Xem lãi gộp
Vào **Báo cáo**, phần **Lãi gộp**.

![Lãi gộp](anh/11-7-lai-gop.png)

1. Tiền bán được trừ giá vốn. Đây là **ước tính**, chưa trừ lương, mặt bằng, điện nước.
2. Tiền bán của những mặt hàng chưa biết giá vốn. Số này không cộng vào lãi.
3. Mỗi mặt hàng: giá vốn một cái, lãi và phần trăm giữ lại.
4. Các mặt hàng còn thiếu giá vốn. Ghi giá ở phiếu nhập thì những lần bán **sau đó** mới tính được.

Giá vốn tăng từ 5% so với kỳ trước thì có nhãn và một dòng nhắc ở đầu trang. Mặt hàng đã bán giữ giá vốn lúc bán, giá hàng đổi sau đó không làm đổi lãi cũ.

Các số này để quyết định giá bán, không dùng cho sổ kế toán.

*Đặc tả: [INV-5](../specs/INV-5-nhap-hang-cong-no-gia-von.md), [INV-8](../specs/INV-8-ton-dau-ky-tu-file.md), [INV-10](../specs/INV-10-han-tra-nha-cung-cap.md) · Kết quả kiểm thử: [nhập hàng, lãi gộp](../kiem-thu/15-nhap-hang-lai-gop.md), [số đầu kỳ](../kiem-thu/31-ton-dau-ky.md), [hạn trả](../kiem-thu/57-han-tra-nha-cung-cap.md), [hồ sơ](../kiem-thu/69-ho-so-day-du.md)*

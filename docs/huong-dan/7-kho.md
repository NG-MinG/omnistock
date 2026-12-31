# 7. Kho: xuất, nhập, kiểm kê

## Quy trình

| Bước | Ai làm |
|---|---|
| Đặt mức nhắc; thêm vật tư không bán lẻ như túi, giấy gói | Chủ cửa hàng, hoặc quản lý phụ trách mọi chi nhánh |
| Khai định lượng: một combo tốn thêm bao nhiêu vật tư | Như trên |
| Nhập hàng | Thủ kho, quản lý, chủ cửa hàng. Có hiệu lực ngay. Đặt hàng, ghi giá, công nợ: [bài 11](11-nhap-hang.md) |
| Bán hàng | Máy **tự trừ** kho, không ai phải ghi |
| Xuất hàng hỏng, hết hạn, đổ vỡ, mất, dùng nội bộ | Thủ kho, quản lý, chủ cửa hàng |
| Kiểm kê | Thủ kho, quản lý, chủ cửa hàng |
| Chuyển hàng sang chi nhánh khác, nhận hàng chuyển tới | Thủ kho, quản lý, chủ cửa hàng của chi nhánh đó |
| Ghi hạn dùng | Thủ kho, quản lý, chủ cửa hàng |
| Duyệt xuất và kiểm kê | Quản lý hoặc chủ cửa hàng, không phải người lập |

**Quy tắc**
- Phiếu xuất và kiểm kê do nhân viên hay quản lý lập phải chờ **người khác** duyệt. Chủ cửa hàng lập thì có hiệu lực ngay.
- Thủ kho chỉ thấy **Còn, Sắp hết, Hết**, không thấy số. Nhờ vậy số đếm là số thật.
- Mỗi mặt hàng tạo ở **Hàng hóa** tự có trong kho, bán một trừ một. Hủy hàng khỏi đơn thì hàng trả về kho.
- Kho không chặn bán. Bán khi sổ đã hết thì tồn thành **số âm**: kiểm tra phiếu nhập bị quên hoặc bán nhầm mã.
- Không sửa, không xóa phiếu đã ghi. Ghi nhầm thì kiểm kê lại mục đó.

## 1. Thêm vật tư
Hàng để bán thì tạo ở [Hàng hóa](2-hang-hoa.md), không thêm ở đây. Phần này cho thứ không bán lẻ mà vẫn cần đếm: túi, giấy gói, ruy băng. Vào **Kho**, bấm **…**, chọn **Thêm vật tư**.

![Thêm vật tư](anh/7-1-them-nguyen-lieu.png)

1. Ảnh, không bắt buộc. Có ảnh thì người đếm kho đỡ nhầm hai thứ giống tên.
2. Tên vật tư.
3. Cân, đong hay đếm. **Không đổi được về sau.**
4. Còn dưới số này thì máy báo **Sắp hết**.

Mặt hàng có hạn dùng như sữa, bia, mỹ phẩm thì mở mặt hàng đó trong **Kho** rồi bật thêm **Theo dõi hạn dùng**: xem [mục 10](7-kho.md#10-theo-dõi-hạn-dùng).

### Có sẵn bảng Excel thì nhập một lần
Dùng khi mới mở sổ kho. Chủ cửa hàng, hoặc quản lý phụ trách mọi chi nhánh làm được. Chọn đúng chi nhánh trước, vì tồn ghi vào chi nhánh đang mở.

Bấm **…**, chọn **Nhập tồn từ Excel**. Chép cả bảng rồi dán, cần ba cột **Tên**, **Đơn vị**, **Tồn**; thêm **Nhắc khi còn dưới**, **Giá vốn**, **Hạn dùng**, **Số lô** nếu có. Bấm **Xem trước**.

![Xem trước tồn đầu kỳ](anh/7-1b-nhap-ton.png)

1. Dòng lỗi ghi rõ lý do. Bấm **Sửa bảng** để chữa.
2. So lại từng số với bảng của bạn. Lúc này chưa ghi gì.
3. Bấm **Ghi … vật tư**.

| Chuyện | Cách máy hiểu |
|---|---|
| `kg`, `g`, `lít`, `ml` | Hàng cân, hàng đong. Đơn vị khác là hàng đếm |
| `1.250` kg | Hỏi lại, vì không rõ là 1,25 hay 1250. Viết `1250` hoặc `1,25` |
| Mặt hàng đang có tồn | Bỏ qua, giữ số cũ. Muốn sửa số thì **Kiểm kê** |
| Mất mạng giữa chừng | Bấm lại, không bị cộng hai lần |
| Giá vốn | Giá của một đơn vị trong bảng, như 250.000 một kg. Không ghi thành nợ. Để trống là chưa biết: phiếu đó nằm ở **chờ ghi giá** |
| Hạn dùng | Viết ngày trước, tháng sau: `31/03/2027`. Mỗi mặt hàng một hạn; còn đợt khác thì ghi thêm ở [mục 10](7-kho.md#10-theo-dõi-hạn-dùng) |

Số này nằm ở **Phiếu**, là một hoặc hai phiếu nhập (hàng có giá và chưa có giá tách riêng), ghi chú "Tồn đầu kỳ".

## 2. Khai định lượng cho combo
Hàng bán lẻ không cần khai. Combo thì kho tự trừ từng mặt hàng bên trong; chỉ khai phần tốn **thêm**, như giỏ, giấy gói. Vào **Định lượng**, bấm vào combo.

![Định lượng của một combo](anh/7-2-dinh-luong.png)

1. Lượng dùng cho **một combo**. Vật tư không dùng thì để trống.
2. Bấm **Lưu định lượng**. Từ đơn sau, bán combo này là kho tự trừ thêm.

Tùy chọn của combo, như "Gói giấy đỏ", khai riêng ở cuối trang.

## 3. Thủ kho: nhập và đếm

![Màn hình của thủ kho](anh/7-3-man-thu-kho.png)

1. **Nhập**: ghi số thực nhận, không ghi số trên hóa đơn.
2. **Xuất**: hàng ra ngoài việc bán.
3. Nút **…**, chọn **Kiểm kê**: đếm tới đâu ghi tới đó. Hết sạch thì ghi **0**, chưa đếm thì **để trống**. Hàng bán theo hộp, vỉ: chọn đơn vị **hộp** ngay trong ô, ghi phần chưa đủ hộp vào ô **Lẻ**.
4. Hàng xếp theo nhóm **Hết**, **Sắp hết**, **Còn**. Hai nhóm đầu là thứ cần mua thêm.

## 4. Xuất kho

![Phiếu xuất kho](anh/7-4-xuat-kho.png)

1. Chọn lý do.
2. Nhập số lượng, xem lại số quy ra gam ngay dưới tên để khỏi nhầm kg với g.
3. Chụp ảnh hàng hỏng. Trên điện thoại, nút này mở thẳng máy ảnh. Không chụp được thì vẫn gửi, người duyệt sẽ thấy ghi là không có ảnh.
4. Bấm **Xuất kho**. Phiếu nằm chờ duyệt, xem lại ở **Phiếu của tôi**.

## 5. Duyệt phiếu kho
Quản lý, chủ cửa hàng vào **Cần duyệt**.

![Duyệt phiếu kho](anh/7-5-duyet-kho.png)

1. Bấm vào ảnh để xem to.
2. Hàng hỏng, mất: xem lý do và ảnh rồi bấm **Cho xuất** hoặc **Không xuất**. Hàng đắt tiền thì nên xem tận nơi.
3. Kiểm kê: số đậm là số đếm được, nhãn cho biết thiếu hay thừa bao nhiêu so với sổ.
4. **Sửa sổ theo số đếm** nếu tin số đếm. Nghi ngờ thì bấm **Không sửa** rồi cho đếm lại.

Bán thêm trong lúc chờ duyệt không làm sai số: máy chỉ cộng phần chênh lệch.

## 6. Xem hàng đi đâu
Vào **Ra vào**.

![Bảng xuất nhập](anh/7-6-xuat-nhap.png)

1. Chọn trong ngày, 7 ngày hoặc 30 ngày.
2. **Hao hụt**: hàng hủy, hỏng, mất. Thanh **Hàng ra** cho thấy phần này chiếm bao nhiêu: màu xanh là bán được, màu nâu là hao.
3. **Lệch đếm**: số âm là thiếu mà không ai ghi lý do.

## 7. So hao hụt theo người
Chủ cửa hàng, quản lý vào **Ra vào**, bấm **Theo người**. Nên xem 7 hoặc 30 ngày; xem một ngày thì ít số để so.

![Hao hụt theo người](anh/7-8-theo-nguoi.png)

1. Chuyển qua lại giữa xem theo mặt hàng và theo người.
2. Nhãn vàng: người này khai nhiều hơn hẳn người khác, hoặc hơn hẳn chính họ kỳ trước. **Cần xem lại, không phải kết luận**: thủ kho thường khai nhiều vì đó là việc của họ.
3. **Đếm thiếu**, **Mặt hàng hủy, trả** đứng riêng, không tính cho ai. Người đếm kho không bị mang tiếng vì đếm ra thiếu.
4. Số phiếu đáng lẽ chụp được mà không có ảnh. Hàng báo **Mất** thì không cần ảnh.

Bấm vào tên để xem từng phiếu trước khi hỏi người đó:

![Phiếu của một người](anh/7-9-phieu-cua-mot-nguoi.png)

1. Mức chung là mức ở giữa của những người khác cùng khai trong kỳ.
2. Khai những gì, bao nhiêu tiền.
3. Ảnh, giờ lập, người duyệt của từng phiếu.

Nhãn chỉ hiện khi người đó có từ 3 phiếu, từ 100.000 đ và gấp từ 3 lần. Bạn không thấy nhãn về chính mình; chủ cửa hàng thấy của quản lý.

Tiền là **giá vốn ước tính**. Thấy chữ **Trên** hoặc **Chưa có giá** thì còn phiếu nhập chưa [ghi giá](11-nhap-hang.md).

## 8. Xem thẻ kho
Cần xem từng lần thì vào **Tồn**, bấm vào mặt hàng:

![Thẻ kho](anh/7-7-the-kho.png)

Biểu đồ là lượng tồn theo thời gian, vạch đứt là mức nhắc. Mỗi dòng (1) ghi việc gì, ai làm, lúc nào, còn lại bao nhiêu.

## 9. Chuyển hàng sang chi nhánh khác
Phần này chỉ hiện khi cửa hàng có từ hai chi nhánh.

**Nơi gửi**, lúc hàng rời đi: ở **Kho**, bấm nút **…**, chọn **Chuyển kho**.

![Lập phiếu chuyển kho](anh/7-10-chuyen-di.png)

1. Chọn chi nhánh nhận.
2. Nhập số lượng từng thứ.
3. Bấm **Chuyển đi**. Kho nơi gửi trừ ngay, hàng nằm ở mục **Đang đi**.

**Nơi nhận**, lúc hàng tới: vào **Kho → Chuyển**, bấm phiếu ở mục **Chờ nhận**.

![Nhận hàng chuyển tới](anh/7-11-nhan-hang-chuyen.png)

1. Đếm rồi ghi số **thực nhận** từng thứ. Không nhận được thì ghi **0**. Thủ kho không thấy số bên kia đã gửi, nên số đếm là số thật.
2. Bấm **Nhận vào kho**.

Chủ cửa hàng, quản lý xem lại ở **Kho → Chuyển**:

![Danh sách phiếu chuyển](anh/7-12-phieu-chuyen.png)

1. Lọc hàng chuyển đến hay chuyển đi.
2. Hàng còn trên đường. Quá một ngày chưa ai nhận thì hiện nhãn vàng.
3. **Lệch**: số nhận khác số gửi. Bấm vào phiếu để xem thiếu gì, ai gửi, ai nhận.

- Người gửi không tự nhận hàng mình gửi, trừ chủ cửa hàng.
- Lập nhầm mà hàng chưa đi: quản lý nơi gửi mở phiếu, bấm **Hủy, đưa hàng về kho**.
- Phần thiếu dọc đường nằm ở cột **Lệch đếm** của nơi nhận, trong **Ra vào**.
- Giá vốn đi theo hàng, không phải ghi giá lại.

## 10. Theo dõi hạn dùng
Mở mặt hàng ở **Kho → Tồn**, bấm **Sửa**, bật **Theo dõi hạn dùng**. Chỉ bật cho thứ mau hỏng hoặc có in ngày. Từ đó phiếu nhập hỏi thêm ngày hết hạn:

![Nhập hàng có hạn dùng](anh/7-13-nhap-co-han.png)

1. Số lượng của **cùng một ngày hết hạn, cùng một lô**.
2. Gõ liền số, ví dụ `050127`, máy tự thêm dấu gạch. Nhìn chữ **Còn … ngày** bên cạnh để biết có gõ nhầm không.
3. **Số lô** in trên vỏ hộp, hiện ra sau khi có ngày. Không bắt buộc, nhưng có thì mới tra được khi nhà sản xuất thu hồi. Ghi rồi không sửa được: ghi nhầm thì bỏ đợt rồi ghi lại.

4. Chuyến giao có hai lô, hai hạn của cùng một hàng: bấm **Thêm lô**, ghi số lượng, hạn, số lô của lô kia. Nhìn dòng **Tổng** để đối với giấy giao. Phiếu và giá nhập vẫn tính một dòng cho cả hàng đó.

Hàng đã nằm sẵn trong kho: bấm nút **…**, chọn **Ghi hạn dùng**. Hàng chuyển tới thì ghi ngay lúc nhận.

Mỗi sáng mở **Kho → Hạn**:

![Hàng sắp và đã hết hạn](anh/7-14-han-dung.png)

1. Số trên nút là số đợt đã hết hạn hoặc còn không quá 7 ngày.
2. Bấm vào tên để lập phiếu xuất. Hàng quá hạn thì máy chọn sẵn lý do **Hết hạn** và số lượng; vẫn cần duyệt như [mục 4](7-kho.md#4-xuất-kho).
3. Số còn lại là **ước tính**: máy coi như đợt gần hết hạn được bán trước. Thủ kho không thấy số này.
4. Trên kệ không còn đợt đó, hoặc ghi nhầm ngày: chủ cửa hàng, quản lý bấm để **bỏ đợt**. Tồn kho không đổi.

Máy chỉ nhắc, **không tự chặn bán** hàng quá hạn. Thấy trong danh sách thì gỡ khỏi kệ ngay. Hàng cũ xếp phía trước để bán trước thì số ước tính mới đúng.

### Nhà sản xuất báo thu hồi một lô
Chủ cửa hàng, quản lý mở **Kho**, bấm **…**, chọn **Tra số lô**:

![Tra số lô khi thu hồi](anh/7-16-tra-lo.png)

1. Gõ từ 2 ký tự của số lô. Viết hoa, viết thường đều được.
2. Lô đó đang ở chi nhánh nào, vào kho lúc nào, lấy của ai. Quản lý chỉ thấy chi nhánh của mình.
3. Ước còn bao nhiêu để đi gỡ khỏi kệ. Đợt đã bán hết vẫn hiện ở nhóm **Đã hết hoặc đã bỏ**.

Thủ kho tìm số lô ngay ở **Kho → Hạn**. Máy **không biết khách nào đã mua lô nào**, vì mã vạch lúc bán không có số lô.

## 11. Hết trong kho thì khách không đặt được
Dành cho cửa hàng giữ số tồn đúng. Mặc định tắt.

![Mặt hàng kho báo hết trên màn bán](anh/7-15-kho-bao-het.png)

1. Chủ cửa hàng mở **Thiết lập → Kho**, bật **Hết trong kho thì khách không gọi được**, bấm **Lưu thiết lập**. Muốn chỉ một chi nhánh thì chọn chi nhánh đó trước.
2. Mặt hàng hết trong sổ kho sẽ báo hết với khách đặt trên web.
3. Nhân viên thấy nhãn **Kho báo hết** nhưng vẫn bán được, vì trên kệ còn hay hết thì nhân viên thấy rõ hơn sổ.

Nhập hàng xong, mặt hàng tự có lại. Mặt hàng nhân viên tự tay báo hết thì phải tự tay mở lại. Thứ chưa từng nhập hay đếm thì không tự báo hết.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Tồn là số âm | Tìm phiếu nhập bị quên, rồi kiểm kê mục đó |
| Còn hàng mà khách thấy hết | Sổ kho đang thiếu so với thật. Kiểm kê mặt hàng đó |
| Bán combo mà túi, giấy gói không trừ | Combo chưa khai phần tốn thêm. Vào **Định lượng** |
| Báo đã có kiểm kê khác duyệt sau | Có người đếm cùng thứ đó và đã được duyệt. Bấm **Không sửa**, đếm lại nếu cần |
| Không duyệt được phiếu của mình | Đúng quy định. Nhờ quản lý khác hoặc chủ cửa hàng |
| Báo ảnh đã dùng cho phiếu khác | Mỗi phiếu cần ảnh riêng. Chụp ảnh mới |
| Số tiền có chữ **Trên** | Còn hàng chưa biết giá vốn nên số thật cao hơn. Ghi giá phiếu nhập để các lần sau tính đủ |
| Ghi hạn dùng mà báo sổ đã hết hàng | Nhập kho hoặc kiểm kê mục đó trước rồi ghi hạn |
| Mất mạng lúc gửi phiếu | Bấm lại. Máy không ghi hai lần |

## Chưa có
Biết khách nào đã mua lô nào · tự chặn bán hàng quá hạn.

*Đặc tả: [INV-1](../specs/INV-1-xuat-nhap-ton.md), [INV-4](../specs/INV-4-han-dung.md), [INV-6](../specs/INV-6-hao-hut-theo-nguoi.md), [INV-7](../specs/INV-7-chuyen-kho.md), [INV-8](../specs/INV-8-ton-dau-ky-tu-file.md), [INV-9](../specs/INV-9-tu-bao-het-theo-kho.md), [INV-12](../specs/INV-12-so-lo-va-don-vi-nhieu-bac.md) · Kết quả kiểm thử: [kho](../kiem-thu/10-kho.md), [hao hụt theo người](../kiem-thu/21-hao-hut-theo-nguoi.md), [chuyển kho](../kiem-thu/26-chuyen-kho.md), [hạn dùng](../kiem-thu/27-han-dung.md), [tồn đầu kỳ](../kiem-thu/31-ton-dau-ky.md), [hết theo kho](../kiem-thu/54-het-theo-kho.md), [số lô, hộp và vỉ](../kiem-thu/65-so-lo-hop-vi.md)*

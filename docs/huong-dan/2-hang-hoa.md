# 2. Hàng hóa, giá, báo hết hàng

## Quy trình

| Bước | Ai làm |
|---|---|
| Tạo nhóm hàng, mặt hàng và giá chung | Chủ cửa hàng; quản lý phụ trách mọi chi nhánh |
| Tạo combo, đặt giờ bán cho nhóm hàng | Như trên |
| Đặt giá riêng cho một chi nhánh | Chủ cửa hàng; quản lý chi nhánh đó |
| Báo hết, báo còn | Chủ cửa hàng, quản lý, thu ngân của chi nhánh đó |

**Quy tắc**
- Giá là số đồng chẵn, đã gồm thuế.
- Chi nhánh có giá riêng thì bán giá riêng. Không có thì bán giá chung.
- Đổi giá chỉ áp dụng cho đơn lập **sau đó**. Đơn đã lưu giữ giá cũ.
- Không xóa mặt hàng, chỉ ngừng bán. Mọi lần đổi giá đều được lưu.

## 1. Xem danh sách hàng chung
Vào **Hàng hóa**.

![Danh sách hàng chung](anh/2-1-thuc-don.png)

1. Chọn danh sách chung hoặc một chi nhánh.
2. Mở **Tùy chọn** để quản lý các lựa chọn của combo, như kiểu gói quà.
3. Bấm **Thêm hàng**. Cửa hàng mới thì tạo nhóm trước: nút **…**, chọn **Thêm nhóm hàng**.
4. Bấm vào mặt hàng để sửa ảnh, tên, giá, hoặc xem **Lịch sử giá**.

Bấm nút **Lưới ảnh** cạnh bộ lọc để xem mặt hàng bằng ảnh lớn. Danh sách dài thì chuyển trang ở cuối danh sách. Bấm tiêu đề cột **Tên**, **Giá** để sắp xếp. Bấm hình cây bút ở tên nhóm để đổi tên hay thứ tự nhóm.

## 2. Tạo tùy chọn
Dùng cho **combo** cho khách chọn thêm, như kiểu gói quà hay thiệp kèm theo. Tạo tùy chọn trước, rồi gắn vào combo. Hàng có nhiều cỡ, màu thì không dùng tùy chọn: tạo [hàng nhiều cỡ, màu](12-ban-le.md) để mỗi loại có mã vạch và số tồn riêng.

![Thêm nhóm tùy chọn](anh/2-3-nhom-tuy-chon.png)

1. Đặt tên nhóm.
2. Khách phải chọn ít nhất mấy cái. Để `0` là không bắt buộc, `1` là bắt buộc. Ô bên cạnh là số chọn nhiều nhất.
3. Nhập tên từng tùy chọn.
4. Nhập giá cộng thêm, `0` nếu không thêm tiền.
5. Bấm **Lưu nhóm tùy chọn**.

### Tùy chọn chỉ bán ở một số kênh
Ví dụ: gói giấy đỏ chỉ làm ở cửa hàng, không nhận qua web.

![Tùy chọn theo kênh](anh/2-10-tuy-chon-theo-kenh.png)

1. Bấm **…** ở hàng của tùy chọn. Bỏ cả tùy chọn cũng ở đây.
2. Bỏ dấu ở kênh không bán.
3. Kênh đã tắt ghi ngay dưới hàng. Nhớ bấm **Lưu nhóm tùy chọn**.

### Tùy chọn không bán ở một chi nhánh
Chọn chi nhánh ở ô **Áp dụng cho**, mở **Tùy chọn**, bấm **…** ở hàng của tùy chọn rồi chọn **Không bán ở đây**. Từ đó không ai ở chi nhánh này thấy tùy chọn đó, chi nhánh khác vẫn bán. Chỉ tạm hết thì gạt công tắc như thường.

Nhóm bắt buộc mà kênh nào không còn tùy chọn để chọn thì combo đó không bán được ở kênh đó. Màn **Kênh bán**, phần **Hàng bán** sẽ ghi rõ.

## 3. Thêm hàng

![Thêm hàng](anh/2-2-them-mon.png)

1. Bấm **Thêm ảnh** để chụp hoặc chọn ảnh. Không bắt buộc.
2. Nhập tên hàng.
3. Nhập giá bán. Kiểm tra lại **Nhóm hàng** ngay bên dưới.
4. Bấm **Lưu hàng**. Còn mặt hàng nữa thì bấm **Lưu và thêm tiếp**: phiếu trống mở ngay, giữ nguyên nhóm.

Ô có dấu * là phải điền.

**Về ảnh mặt hàng**
- Chụp từ trên xuống, mặt hàng nằm giữa, đủ sáng. Máy tự cắt vuông và thu nhỏ.
- Ảnh hiện ở màn bán hàng và trên điện thoại của khách. Mặt hàng chưa có ảnh thì nhân viên thấy **ảnh mẫu** theo tên hàng, khách thì không.
- Muốn khách cũng thấy ảnh mẫu thì mở mặt hàng, bấm **Dùng ảnh mẫu** rồi lưu. Ảnh mẫu không phải mặt hàng của cửa hàng, nên hãy thay bằng ảnh thật khi có thể.
- Vị trí chụp ghi trong ảnh bị xóa trước khi lưu.
- Ai có đường dẫn đều xem được ảnh, nên đừng chụp dính mặt người, giấy tờ.

Bỏ hẳn một mặt hàng thì tắt **Đang bán**. Chỉ hết trong hôm nay thì báo hết như phần 4. Chỉ bán ở vài kênh (tại cửa hàng, web, Shopee…) thì bấm **Chọn kênh** ở phiếu, xem [bài 17](17-kenh-ban.md).

## 4. Giá riêng và báo hết hàng

![Giá riêng và báo hết](anh/2-4-gia-rieng-bao-het.png)

1. Chọn chi nhánh.
2. Bấm vào giá để đặt giá riêng cho chi nhánh này.
3. Gạt công tắc tắt đi, mặt hàng hiện nhãn **Hết**. Nhân viên và khách không mua, bán được mặt hàng này ở chi nhánh đó nữa; chi nhánh khác không đổi. Có hàng lại thì gạt bật lên. Danh sách từ tám mặt hàng có thêm bộ lọc **Đang hết**.

## 5. Bán combo
Combo có giá riêng, bán như một mặt hàng. Ở **Hàng hóa**, bấm nút **…**, chọn **Thêm combo**.

![Tạo combo](anh/2-5-combo.png)

1. Đặt tên combo.
2. Nhập giá bán cả combo.
3. Chọn từng mặt hàng bên trong.
4. Bấm **+** hoặc **−** để đổi số phần. Máy ghi luôn giá mua lẻ để so.
5. Bấm **Lưu combo**.

- Kho tự trừ từng mặt hàng bên trong. Tốn thêm túi, giấy gói thì khai ở [định lượng](7-kho.md#2-khai-định-lượng-cho-combo).
- Một mặt hàng bên trong hết thì combo tự hết ở chi nhánh đó. Có lại thì combo bán lại.
- Sửa combo không đổi đơn đã lưu.
- Không cho vào combo được: combo khác, thùng hàng, hàng bán theo cân.

## 6. Chỉ bán theo giờ
Dùng cho nhóm hàng chỉ bán vào một khung giờ, như bánh mì buổi sáng. Bấm hình cây bút ở tên nhóm.

![Đặt giờ bán cho nhóm hàng](anh/2-6-gio-ban.png)

1. Bật **Chỉ bán theo giờ**.
2. Nhập giờ bắt đầu và giờ kết thúc. Bán qua đêm thì nhập như thường, ví dụ `22:00` đến `02:00`.
3. Bỏ chọn ngày không bán.
4. Bấm **Lưu nhóm**.

Ngoài giờ, khách vào trang web vẫn thấy mặt hàng và giờ bán, nhưng không đặt được:

<img src="anh/2-7-khach-ngoai-gio.png" alt="Khách xem mặt hàng chưa tới giờ bán" width="250">

Nhân viên **vẫn bán được** ngoài giờ, để chiều khách quen hay bán nốt.

## 7. Nhập cả danh sách hàng từ Excel
Đã có danh sách mặt hàng trong Excel hay Google Sheets thì không cần gõ lại. Ở **Hàng hóa**, bấm **…**, chọn **Nhập từ Excel**. Cửa hàng chưa có mặt hàng nào thì nút này nằm giữa màn hình.

![Dán bảng mặt hàng](anh/2-8-dan-bang.png)

1. Chép cả bảng trong Excel rồi dán vào ô này. Cần ba cột: **Nhóm**, **Tên**, **Giá**. Cột khác thì tùy, xem ở tệp mẫu.
2. Hoặc chọn tệp CSV. Chưa có bảng thì bấm **Tải tệp mẫu**, điền rồi nhập.
3. Bấm **Xem trước**. Lúc này chưa thêm gì.

![Xem trước khi thêm](anh/2-9-xem-truoc.png)

1. So số mặt hàng mới với bảng của bạn.
2. Dòng lỗi ghi rõ số dòng và lý do. Bấm **Sửa bảng** để chữa.
3. Bấm **Thêm … mặt hàng**. Dòng lỗi và mặt hàng trùng không được thêm.

| Chuyện | Cách máy hiểu |
|---|---|
| Giá | Viết `45000`, `45.000` hay `45k` đều được. Máy không tự đoán `45` là 45.000 |
| Ô Nhóm để trống | Lấy nhóm của dòng trên |
| Đơn vị | Cái, hộp, chai… Để trống là cái |
| Kiểu bán | Để trống là bán bình thường. Ghi `dịch vụ` cho công việc, `cân` cho hàng bán theo kg, m, lít |
| Giá sỉ | Viết `10: 45000; 50: 42000`: từ 10 cái giá 45.000, từ 50 cái giá 42.000 |
| Bảo hành | Số tháng. Có số thì khi bán phải ghi serial |
| Mặt hàng đã có | Không thêm, **không đổi giá**. Muốn đổi giá thì sửa mặt hàng đó |
| Mất mạng giữa chừng | Bấm lại để thêm tiếp, không bị trùng |
| Ảnh, tùy chọn, combo | Thêm sau ở từng mặt hàng |

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Lưu báo có người vừa sửa | Người khác đã đổi trước bạn. Tải lại trang, xem giá mới, rồi sửa tiếp |
| Combo tự thành hết dù hàng còn | Nhóm tùy chọn bắt buộc của combo đã hết. Báo còn tùy chọn đó |
| Combo tự thành hết | Một mặt hàng bên trong đã hết. Chọn chi nhánh, dòng combo ghi rõ mặt hàng nào |
| Khách nói không đặt được mặt hàng | Xem nhóm hàng đó có đặt giờ bán không |
| Đổi giá chung mà một chi nhánh không đổi | Chi nhánh đó đang có giá riêng |
| Không chọn được ảnh | Ảnh hỏng hoặc máy không đọc được kiểu ảnh đó. Chụp lại, hoặc lưu thành JPEG |
| Quản lý không sửa được giá chung | Đúng quy định nếu chỉ phụ trách một vài chi nhánh. Dùng giá riêng |

*Đặc tả: [CAT-2](../specs/CAT-2-thuc-don.md), [ảnh mặt hàng](../specs/CAT-4-anh-mon-nguyen-lieu.md), [combo, giờ bán](../specs/CAT-6-combo-thuc-don-theo-gio.md) · Kết quả kiểm thử: [phần 2](../kiem-thu/2-thuc-don-gia.md), [phần 11](../kiem-thu/11-anh-mon.md), [phần 25](../kiem-thu/25-combo.md)*

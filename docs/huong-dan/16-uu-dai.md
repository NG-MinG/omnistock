# 16. Tích điểm, hạng khách, voucher

## Quy trình

| Bước | Ai làm |
|---|---|
| Bật tích điểm, đặt công thức | Chủ cửa hàng |
| Thử công thức | Quản lý, chủ cửa hàng |
| Tạo voucher | Chủ cửa hàng |
| Gắn khách vào bill, dùng điểm, nhập mã voucher | Thu ngân, quản lý, chủ cửa hàng |
| Duyệt ưu đãi thêm vào bill đã in tạm tính | Quản lý, chủ cửa hàng |
| Xem ai dùng voucher, xem sổ điểm, dừng voucher | Quản lý, chủ cửa hàng |
| Cộng, trừ điểm bằng tay | Chủ cửa hàng |

**Quy tắc**
- 1 điểm trừ được 1 đồng. Mặc định mỗi lần dùng ít nhất 1.000 điểm, nhiều nhất 50% tiền mặt hàng; đổi được ở **Giới hạn**.
- Khách được tích khi bill **đóng xong**, tính trên tiền mặt hàng sau khi giảm. Phí giao không tích.
- Mặt hàng có mức riêng thì theo mức riêng, không thì theo mức của nhóm, không nữa thì theo hạng của khách. Đợt nhân điểm nhân lên từ mức đó.
- Đổi công thức chỉ áp cho bill đóng sau lúc lưu. Điểm khách đang có giữ nguyên.
- Phải gắn khách **trước khi đóng bill**. Đóng rồi thì không gắn thêm được.
- Mỗi bill một voucher **hoặc** một khoản giảm giá. Điểm thì dùng thêm được.
- Trả hàng thì điểm đã tích bị thu lại, điểm đã dùng được trả lại, theo đúng phần hàng trả.

## 1. Bật tích điểm
Vào **Ưu đãi → Tích điểm**, bấm **Bật tích điểm**.

![Luật tích điểm](anh/16-1-luat-tich-diem.png)

1. Để bật. Sau này tắt thì khách không tích thêm, điểm cũ vẫn dùng được.
2. Điểm dùng được bao nhiêu tháng kể từ ngày tích.
3. Mỗi hạng tích bao nhiêu phần trăm, lẻ tới 0,1%. Ngay dưới ô có ví dụ mua 100.000đ được mấy điểm.
4. Mua từ bao nhiêu trong 365 ngày gần nhất thì lên hạng này. Khách mua ít đi thì tự xuống hạng. Số ngày đổi được ở **Thiết lập**.
5. Bấm **Lưu luật**.

![Xem lại trước khi áp dụng](anh/16-12-luu-luat.png)

1. Mức cao nhất một bill có thể được, đã tính cả đợt nhân điểm. Thấy số lạ thì đóng hộp này và sửa lại.
2. Bấm **Áp dụng**. Có hiệu lực ngay ở mọi chi nhánh của cửa hàng.

Bấm **Thêm hạng** để có nhiều nhất 5 hạng, hoặc dấu ✕ để bỏ bớt.

### Mức riêng cho vài mặt hàng
Dùng khi hàng lãi mỏng (thuốc lá, thẻ cào) không nên tích như mặt hàng khác, hoặc muốn đẩy một mặt hàng.

Ở **Tích điểm**, bấm **Thêm** cạnh **Mức riêng theo hàng**.

![Mức riêng theo hàng](anh/16-13-muc-rieng.png)

1. Chọn một mặt hàng, hoặc cả nhóm. Mặt hàng thêm vào nhóm sau này cũng theo mức đó.
2. Gõ mức. Gõ 0 là không tích điểm. Mức này áp cho mọi hạng khách.
3. Bấm ✕ để bỏ, mặt hàng trở lại tích theo hạng.

### Đợt nhân điểm
Bấm **Thêm** cạnh **Đợt nhân điểm**.

![Đợt nhân điểm](anh/16-14-dot-nhan-diem.png)

1. Nhân 1,5, 2, 3 hoặc 5 lần. Sau khi nhân, không mặt hàng nào được quá 30%.
2. Ngày cuối của đợt, dài nhất 92 ngày.
3. Chọn thứ trong tuần. Ở đây chỉ còn thứ Ba.
4. Bật để chọn khung giờ. Máy xét **lúc bill đóng**, không phải lúc khách ngồi vào.

Hai đợt trùng nhau thì lấy đợt nhân cao hơn, không nhân chồng.

### Giới hạn
Bấm **Sửa** cạnh **Giới hạn**.

![Giới hạn](anh/16-15-gioi-han.png)

1. Bill nhỏ hơn mức này không tích điểm, nhưng vẫn tính vào tiền xét hạng.
2. Trần điểm của một bill. Để trống là không có trần.
3. Mỗi lần dùng ít nhất bao nhiêu điểm.
4. Điểm trả được nhiều nhất bao nhiêu phần trăm tiền mặt hàng.

### Thử trước khi lưu
Phiếu nào ở trên cũng có ô **Thử công thức** bên cạnh, tính theo số **đang gõ**. Muốn thử công thức đang chạy thì bấm nút ở đầu trang.

![Trang Tích điểm](anh/16-16-trang-tich-diem.png)

1. Thử công thức đang chạy. Quản lý cũng dùng được nút này.
2. Sửa hạng khách, tắt tích điểm, đổi hạn dùng.
3. Mỗi phần có nút sửa riêng. Chỉ chủ cửa hàng thấy các nút này.

![Thử công thức](anh/16-17-thu-cong-thuc.png)

1. Khách hạng nào.
2. Chọn hàng, rồi sửa số tiền nếu cần.
3. Bấm **Tính thử**. Không ghi gì vào sổ điểm.
4. Mỗi mặt hàng được bao nhiêu điểm và vì sao.

## 2. Gắn khách vào bill
Đơn Shopee, TikTok Shop, Lazada không gắn khách và không nhập voucher được.

Mở đơn, trước khi thu tiền.

![Nút gắn khách](anh/16-2-nut-gan-khach.png)

1. Bấm **Khách tích điểm**, ngay trên dòng tổng tiền.

![Chọn khách](anh/16-3-chon-khach.png)

1. Gõ từ 3 ký tự của tên hoặc số điện thoại.
2. Bấm đúng khách. Để giữ kín, chỉ hiện 3 số cuối.
3. Bấm **Gắn vào bill**.

Chưa có khách này thì bấm **Thêm khách mới**, ghi tên và số điện thoại khách đọc.

Bán ở **Quầy** thì bấm **…**, chọn **Khách, giảm giá, thu sau** để mở trang của đơn, rồi làm như trên.

## 3. Dùng điểm
Trên bill đã có khách, bấm **Dùng điểm**.

![Dùng điểm](anh/16-4-dung-diem.png)

1. Số điểm muốn trừ. Máy điền sẵn mức nhiều nhất bill này dùng được.
2. Nhờ khách đọc **đủ số điện thoại**, không đoán từ 3 số cuối.
3. Bấm **Dùng**. Tổng tiền giảm ngay.

Bấm nhầm thì bấm ✕ ở dòng **Dùng điểm** trên bill, điểm trở lại cho khách.

## 4. Tạo voucher
Vào **Ưu đãi**, bấm **Tạo voucher**.

![Tạo voucher](anh/16-5-tao-voucher.png)

1. Giảm theo phần trăm thì phải có mức giảm tối đa.
2. Mã để khách đọc hoặc đưa cho thu ngân: chữ không dấu và số.
3. Tổng số lượt dùng của cả chương trình.
4. Số tiền cửa hàng giảm **nhiều nhất** nếu khách dùng hết lượt. Xem kỹ số này trước khi tạo.
5. Bấm **Tạo voucher**. Tạo xong **không sửa được**, chỉ dừng được.

Để **Mỗi khách một lần** bật thì bill phải gắn khách có số điện thoại.

**Chỉ dùng buổi trưa, hay chỉ ở một chi nhánh:** kéo xuống phần **Khi nào, ở đâu**.

![Voucher theo giờ](anh/16-10-voucher-theo-gio.png)

1. Bật để chọn khung giờ. Tắt là cả ngày.
2. Giờ bắt đầu và giờ kết thúc. Kết thúc sớm hơn bắt đầu là qua đêm, tính theo ngày bắt đầu.
3. Bấm để bỏ hoặc chọn thứ trong tuần.

Cửa hàng có từ hai chi nhánh thì bật thêm **Chỉ ở một số chi nhánh** rồi chọn chi nhánh. **Chỉ ở một số kênh** dùng khi muốn mã riêng cho khách nhắn Zalo, Facebook hay đặt web.

**Chỉ giảm vài mặt hàng:** bật **Chỉ giảm một số mặt hàng** ở phần **Mức giảm**.

![Voucher theo hàng](anh/16-11-voucher-theo-mon.png)

1. Bật để chọn hàng. Tắt là giảm trên cả bill.
2. Chọn từng mặt hàng, hoặc **Cả nhóm**. Giảm cả nhóm thì mặt hàng thêm vào nhóm sau này cũng được giảm.
3. **Chọn lẻ**: đổi cả nhóm thành danh sách từng mặt hàng, để bỏ bớt vài mặt hàng. Mặt hàng thêm sau thì không tự được giảm nữa.
4. Bấm ✕ để bỏ mặt hàng hoặc nhóm không giảm. Ô **Khách thấy** cho xem trước voucher.

- Mức giảm chỉ tính trên tiền của các mặt hàng đó. **Đơn từ** thì vẫn xét cả bill.
- Bill đã áp mã giữ danh sách mặt hàng lúc áp, danh sách hàng đổi sau đó không ảnh hưởng.
- Khách trả hàng thì mỗi mặt hàng hoàn đúng số khách đã trả cho mặt hàng đó.

## 5. Nhập mã voucher
Trên bill, bấm **…** cạnh **In tạm tính**, chọn **Nhập voucher**, gõ mã.

![Bill có voucher và điểm](anh/16-6-bill-uu-dai.png)

1. Khách của bill: hạng, số điểm đang có và số sẽ được cộng.
2. Từng khoản được trừ. Bấm ✕ để bỏ một khoản.
3. **Nhập voucher** nằm trong nút này.

Bill đã in tạm tính thì ưu đãi phải **chờ duyệt**, tổng tiền chưa đổi. Quản lý duyệt ở **Cần duyệt**.

## 6. Theo dõi voucher
Vào **Ưu đãi**.

![Danh sách voucher](anh/16-7-danh-sach.png)

1. Số tiền còn có thể giảm nếu khách dùng hết lượt.
2. Bấm vào một voucher để xem chi tiết.

![Một voucher](anh/16-8-mot-voucher.png)

1. Mỗi lần dùng: bill nào, ai áp, khách nào, giảm bao nhiêu (hiện khi bill đóng xong). Thấy một người áp quá nhiều thì nên hỏi.
2. **Dừng voucher** khi không muốn chạy nữa. Dừng rồi không mở lại được.

## 7. Xem sổ điểm của khách
Vào **Khách hàng**, bấm vào khách.

![Sổ điểm](anh/16-9-so-diem.png)

1. Bấm **Điểm**.
2. Từng lần tích, dùng, hết hạn, và hạn của điểm.
3. Chủ cửa hàng bấm **…**, chọn **Cộng, trừ điểm** để chuyển điểm từ thẻ giấy cũ. Phải ghi lý do.

Bấm **Cách tính** dưới một lần tích để xem từng mặt hàng được bao nhiêu điểm. Bill đóng trước khi có phần này thì không có nút đó.

## Hay gặp

| Gặp | Làm |
|---|---|
| Khách đã trả tiền mới nói có tích điểm | Bill chưa đóng thì vẫn gắn được. Đóng rồi thì nhờ chủ cửa hàng cộng tay |
| "Số điện thoại không đúng với khách đang chọn" | Hỏi lại khách. Khách đổi số thì nhờ quản lý sửa trong **Khách hàng** |
| Không thấy nút **Dùng điểm** | Khách chưa đủ mức dùng ít nhất, bill đã trả đủ, hoặc đang nợ quá hạn |
| Voucher báo chưa đủ đơn tối thiểu | Tính trên tiền mặt hàng, đã trừ mặt hàng tặng |
| Hủy bớt mặt hàng, voucher còn giảm 0đ | Bill xuống dưới đơn tối thiểu. Thêm hàng thì voucher tự giảm lại |
| "Voucher này chỉ dùng 11:00–14:00" | Đọc khung giờ đó cho khách. Máy xét lúc nhập mã, nên khách ngồi quá giờ mà đã nhập rồi thì vẫn được giảm |
| "Voucher này không dùng ở chi nhánh này" | Mã của chi nhánh khác. Xem chi nhánh được dùng ở **Ưu đãi** |
| "Bill chưa có mặt hàng nào được giảm" | Voucher chỉ cho một số mặt hàng. Xem mặt hàng nào ở **Ưu đãi** |
| "Voucher này không dùng cho đơn…" | Voucher chỉ cho một số kênh, bill này thuộc kênh khác |
| Bill đã có giảm giá | Bỏ khoản giảm đó trước rồi mới nhập voucher |
| Khách nói được ít điểm hơn lần trước | Bấm **Cách tính** trong sổ điểm: có thể mặt hàng có mức riêng, đợt nhân điểm đã hết, hoặc bill dưới mức bắt đầu tích |
| "… tích 20% nhân 2 thành 40%, quá 30%" | Hạ mức của mặt hàng đó, hoặc hạ số lần nhân |
| Điểm của khách bị âm | Khách trả hàng sau khi đã tiêu điểm. Lần mua sau tự bù |

*Đặc tả: [CRM-2](../specs/CRM-2-diem-hang-voucher.md), [CRM-4](../specs/CRM-4-voucher-co-dieu-kien.md), [CRM-5](../specs/CRM-5-voucher-theo-mon-va-kenh.md), [CRM-6](../specs/CRM-6-cong-thuc-tich-diem.md) · Kết quả kiểm thử: [34](../kiem-thu/34-diem-voucher.md), [81](../kiem-thu/81-cong-thuc-tich-diem.md)*

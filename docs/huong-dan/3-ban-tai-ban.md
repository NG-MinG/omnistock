# 3. Bán tại bàn, bếp, hủy món

## Quy trình

| Bước | Ai làm | Món chuyển sang |
|---|---|---|
| Mở bàn, gọi món, gửi bếp | Phục vụ, thu ngân | Đã gửi bếp |
| Bắt đầu nấu | Bếp | Đang nấu |
| Nấu xong | Bếp | Chờ mang ra |
| Đã ra món | Phục vụ, thu ngân | Đã phục vụ |
| In tạm tính, thu tiền. Thu đủ thì bàn tự đóng | Thu ngân ([cách thu](5-thu-tien-ca.md#2-thu-tiền)) | |

Quán ít người bớt được bước: bỏ **Bắt đầu nấu**, bỏ cả màn hình bếp. Nhờ [trợ lý](23-thiet-lap.md#2-để-trợ-lý-đặt-giúp) ở Thiết lập.

**Quy tắc hủy món.** Món đã gửi bếp thì không tự xóa được, phải xin hủy và có người khác đồng ý:

| Lúc xin hủy | Ai cho hủy |
|---|---|
| Bếp chưa nấu, chưa in tạm tính | Bếp hoặc quản lý |
| Đang nấu, nấu xong, đã ra món, hoặc đã in tạm tính | Chỉ quản lý hoặc chủ quán |

Chưa được đồng ý thì món vẫn tính tiền. Món đã nấu mà hủy thì ghi hao hụt.

## 1. Sắp xếp bàn
Chủ quán, quản lý vào **Bàn → Sắp xếp bàn**.

![Sắp xếp bàn](anh/3-1-sap-xep-ban.png)

1. **Thêm bàn**: nhập khu vực và tên bàn.
2. **Sửa**: đổi tên, đổi thứ tự, hoặc tắt bàn không dùng.
3. **Mã QR**: in mã cho [khách tự gọi món](4-khach-quet-qr.md).

## 2. Mở bàn, chọn món

<img src="anh/3-2-so-do-ban.png" alt="Sơ đồ bàn" width="300">

1. Bấm bàn khách ngồi. Hai người cùng bấm một bàn thì vẫn chỉ có một bill.

Bàn có khách thì tô xanh nhạt, cần người ra thì thêm viền xanh. Biểu tượng trong ô bàn:

| Biểu tượng | Nghĩa |
|---|---|
| Đĩa thức ăn trên tay, kèm số | Số món nấu xong, chờ mang ra |
| Dấu ✕ trong vòng tròn, kèm số | Số món đang xin hủy |
| Mũ đầu bếp, kèm số | Số món đang chờ bếp |
| Máy in | Đã in tạm tính |
| Dấu ✓ trong vòng tròn | Đã thu đủ |
| Hai ô ghép lại, kèm tên bàn | Bàn này đang gộp với bàn đó. Bấm vào thì mở bàn đó |
| Tờ bill, kèm số | Bàn có nhiều bill |
| Hai người, kèm số | Số khách của bàn, nếu đã ghi |
| Đồng hồ | Khách ngồi bao lâu: 48′ là 48 phút, 1h35 là 1 giờ 35 phút |

**Chọn món**

<img src="anh/3-3-chon-mon.png" alt="Chọn món" width="300">

1. Tìm món theo tên khi thực đơn dài.
2. Bấm món để thêm. Bấm lần nữa là thêm một phần.

Mở nhầm bàn? Bấm **Trả bàn trống** ở đầu trang. Nút này mờ đi khi đã chọn món.

**Món có tùy chọn**

<img src="anh/3-4-tuy-chon.png" alt="Chọn cỡ và ghi chú" width="300">

1. Chọn cỡ, topping.
2. Ghi chú cho bếp, ví dụ "ít đá".
3. Bấm **Thêm**, số tiền ghi ngay trên nút.

**Ghi số khách**

<img src="anh/3-16-so-khach.png" alt="Ghi số khách" width="300">

Bấm **Số khách** ở đầu trang bàn, chạm số người là ghi xong. Đoàn trên 10 người thì gõ số rồi bấm **Ghi**.

Không ghi cũng được, vẫn gọi món và thu tiền như thường. Ghi thì chủ quán xem được mỗi khách ăn bao nhiêu tiền trong [báo cáo](10-bao-cao.md). Khách đã đặt bàn thì máy tự điền số người lúc nhận khách.

## 3. Gửi bếp
Trên điện thoại, bấm vào số tiền ở thanh dưới để mở danh sách món đã chọn. Đọc lại cho khách nghe, chỉnh số phần bằng nút − và +. Bấm **Ghi chú** dưới tên món để dặn bếp, ví dụ "không hành"; món nào cũng ghi được. Rồi bấm **Gửi bếp**, máy báo "Đã gửi bếp" kèm số món.

<img src="anh/3-5-gui-bep.png" alt="Gửi bếp" width="300">

Khách gọi thêm thì mở bàn, bấm **Gọi món** và làm lại.

## 4. Bếp nấu
Để màn hình **Bếp** mở suốt ca. Món mới tự hiện.

![Màn hình bếp](anh/3-6-bep.png)

Các món gọi cùng lượt nằm trên một phiếu.

1. Nút bên cạnh món: chỉ bấm cho món đó.
2. **Nấu cả phiếu**: bấm khi cầm phiếu lên làm. Bấm đúng lúc, vì từ đây bếp không tự cho hủy được nữa.

Món sẵn sàng mang ra thì bấm **Nấu xong** hoặc **Xong cả phiếu**.

Bấm nhầm **Nấu xong** thì bấm **Hoàn tác** ở cột "Chờ mang ra", món về lại "Đang nấu". Nút này chỉ có trong 2 phút và khi món chưa mang ra. Món vẫn tính là đã nấu.

Món xong quá 10 phút tự rời cột "Chờ mang ra". Quán bật **Phải ghi "Đã mang ra"** thì món ở đó tới khi phục vụ ghi.

<img src="anh/3-6b-hoan-tac.png" alt="Nút Hoàn tác ở món vừa nấu xong" width="720">

Có người xin hủy món chưa nấu thì thẻ món có viền đỏ và dòng "Xin hủy món này". Trả lời ngay trên thẻ đó: **Chưa nấu, cho hủy** hoặc **Không hủy**. Nút cho cả phiếu bỏ qua món này.

### Bếp và bar xem riêng
Quán có quầy pha riêng thì chia món về đúng nơi làm:

1. Vào **Thực đơn**, bấm bút chì ở nhóm món, điền **Nơi làm**, ví dụ "Bar". Làm với từng nhóm. Việc này của chủ quán, quản lý.
2. Trên máy đặt ở bar, mở **Bếp** rồi bấm **Bar**. Tải lại trang vẫn ở khu đó.

![Chọn khu trên màn hình bếp](anh/3-6c-khu.png)

Nhóm chưa điền nơi làm thì khu nào cũng thấy, để không món nào bị sót. Đổi nơi làm chỉ có tác dụng với món gửi sau đó. Combo có món ở cả hai nơi thì cả hai nơi cùng thấy, và chỉ cần một nơi bấm **Nấu xong**: hai bên báo nhau trước khi bấm.

## 5. Bàn đang ăn, xin hủy món

Món xếp theo chặng, việc cần làm ngay ở trên cùng: chờ mang ra, đang nấu, đã gửi bếp, đã phục vụ, đã hủy.

![Bàn đang ăn](anh/3-7-ban-dang-an.png)

1. **Đã ra hết món**: bấm khi đã mang đủ. Mang từng món thì bấm nút ✓ ở món đó. Không bấm cũng thu tiền, đóng bàn được, trừ khi quán bắt buộc ghi.
2. Nút ✕: xin hủy món.
3. Nút **…** ở đầu trang: **Chuyển bàn**, **Gộp bàn**, **Đóng bàn**.
4. **In tạm tính**: đưa khách xem trước khi trả tiền.
5. **Thu**: thu tiền, chỉ thu ngân, quản lý, chủ quán.

Nút **…** cạnh **In tạm tính** là việc của riêng bill: **Giảm giá**, **Tách bill**.

<img src="anh/3-8-xin-huy.png" alt="Xin hủy món" width="300">

1. Chỉnh số phần hủy bằng nút − và +. Bàn gọi 2, hủy 1 thì để số 1.
2. Chạm vào lý do.
3. Bấm **Xin hủy**. Món hiện "Chờ duyệt hủy" tới khi có người trả lời.

> Không dùng hủy món để tặng khách, hãy dùng [Giảm giá, tặng món](5-thu-tien-ca.md#7-giảm-giá-tặng-món). Hủy sau khi in tạm tính có thể tạo cảnh báo cho chủ quán.

## 6. Duyệt hủy
Quản lý, chủ quán vào **Cần duyệt**.

![Duyệt hủy món](anh/3-9-duyet-huy.png)

1. **Cho hủy**: món ra khỏi bill. Nhãn "Đang nấu", "Chờ mang ra" hay "Đã phục vụ" cho biết bếp đã nấu, hủy là hao hụt.
2. **Không hủy**: món vẫn tính tiền.

Người xin không tự duyệt được. Ngoại lệ là quán chỉ có một chủ và không có quản lý.

## 7. Chuyển bàn
Mở bàn, bấm **…**, chọn **Chuyển bàn**.

![Chuyển bàn](anh/3-10-chuyen-ban.png)

1. Chạm vào bàn trống khách muốn sang. Các bàn xếp theo khu vực.
2. Bấm **Chuyển sang**. Món và bill đi theo khách.

## 8. Gộp bàn
Dùng khi nhóm đông ngồi nhiều bàn, hoặc kê thêm bàn trống. Mở bàn chính, bấm **…**, chọn **Gộp bàn**.

![Gộp bàn](anh/3-11-gop-ban.png)

1. Chọn bàn muốn gộp vào. Bàn có khách thì hiện số tiền.
2. Bấm **Gộp**.

Bàn kia đã có món thì máy hỏi thêm **Khách trả tiền** thế nào:

| Chọn | Kết quả |
|---|---|
| **Chung một bill** | Món dồn hết về bàn chính. Dưới mỗi món dồn sang có ghi tên bàn cũ |
| **Để riêng bill** | Mỗi bàn một bill, thu riêng |

Hai bàn đều đã ghi số khách thì máy cộng lại.

Bàn kia đã thu tiền một phần thì bill luôn để riêng. Khách ở bàn gộp vẫn quét QR gọi món được.

## 9. Tách bill
Dùng khi khách ngồi chung nhưng trả riêng. Ở bàn đang ăn, bấm **…** cạnh **In tạm tính**, chọn **Tách bill**.

![Chọn món để tách](anh/3-12-tach-bill.png)

1. Đánh dấu món của người trả riêng. Món nhiều phần thì hiện nút − và + để chọn số phần.
2. Bấm **Chuyển sang bill mới**. Bàn đã có nhiều bill thì chọn được bill muốn chuyển sang.

![Bàn có nhiều bill](anh/3-13-nhieu-bill.png)

1. Bấm vào bill để xem và thu. Số bên cạnh là tiền còn thiếu; dấu ✓ là đã thu đủ.
2. Bàn đang gộp chung. Muốn cho ra riêng thì xem mục 10.
3. **Thu**, **In tạm tính**, **Giảm giá** chỉ tính cho bill đang xem.
4. Nút **…**, chọn **Dồn về bill 1**: gộp lại khi tách nhầm hoặc khách đổi ý trả chung.

### Khách về trước: đóng riêng một bill
Bàn còn người ngồi mà một nhóm trả tiền rồi về: thu đủ bill của nhóm đó là bill tự đóng, bàn vẫn mở.

![Đóng riêng một bill](anh/3-15-dong-bill.png)

1. Bill đã đóng nằm ở cuối hàng này, bấm vào để xem lại. Các bill khác giữ nguyên số.

Bill còn món bếp chưa xong thì chưa tự đóng. Bếp xong, chỗ nút **Thu** hiện **Đóng bill 2**, bấm là xong.

- Bill nào về trước cũng được, kể cả bill 1. Món gọi thêm sau đó vào bill còn mở.
- Bill đã đóng thì không mở lại, không thêm món. Thu nhầm thì vào bill đó bấm **Hoàn tiền**.
- Đóng bill cuối cùng là đóng bàn.
- Từ lúc có bill đã đóng, món khách tự gọi qua QR phải chờ nhân viên xác nhận, để người đã về không gọi nhầm vào bill của người ở lại.

Muốn đóng bằng tay thì bấm **…**, chọn **Đóng bàn**: mọi bill đóng một lần, còn thiếu bill nào thì máy nêu tên bill đó. Bếp chưa xong món thì máy hỏi lại.

> Chỉ muốn chia đều tiền, không cần biết ai ăn món gì? Không cần tách bill. Bấm **Thu** nhiều lần, mỗi lần nhập số tiền một người trả.

## 10. Tách bàn đang gộp
Ở đầu trang bàn chính, bấm **…**, chọn **Tách Bàn 2**.

![Tách bàn](anh/3-14-tach-ban.png)

1. Chọn bill bàn đó mang theo, hoặc **Không, trả bàn trống**. Muốn mang vài món thì tách bill trước.
2. Bấm **Tách**. Bàn đó lại có bill và đóng bàn riêng.

Số khách vẫn nằm hết ở bàn chính. Cần thì sửa lại ở từng bàn.

Khách ở bàn chính đã trả và đóng bill hết thì tách xong bàn chính cũng trống luôn.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Gửi bếp bị từ chối, nêu tên món | Món vừa hết. Cả lượt **chưa** được gửi. Bỏ món đó rồi gửi lại |
| Mất mạng lúc bấm gửi | Bấm gửi lại. Hệ thống không nhân đôi món |
| Bếp không thấy nút Hoàn tác | Đã quá 2 phút hoặc món đã mang ra. Báo miệng cho phục vụ; muốn bỏ món thì xin hủy |
| Thu đủ mà bàn chưa tự đóng | Bếp chưa báo xong, đồng hồ còn chạy, còn việc chờ duyệt, hoặc quán tắt **Thu đủ thì tự đóng bàn**. Bấm **…**, chọn **Đóng bàn** |
| Không thấy nút Đóng bill | Bill đó còn món bếp chưa xong, còn việc chờ duyệt, hoặc chưa thu đủ. Bàn chỉ có một bill thì dùng **Đóng bàn** |
| Không đóng được bàn | Còn yêu cầu hủy đang chờ, hoặc chưa thu đủ tiền. Quán bật **Phải ghi "Đã mang ra"** thì còn món chưa ghi |
| Mở nhầm bàn, chưa gọi gì | Bấm **Trả bàn trống** |
| Tách bill báo đang có giảm giá | Bỏ khoản giảm toàn đơn, tách xong thì giảm lại cho từng bill |
| Tách bill báo "phải hoàn tiền trước" | Bill đó khách đã trả tiền. Chuyển ít món hơn, hoặc hoàn tiền trước |
| Gộp bàn báo "Bàn vừa thay đổi" | Có người vừa mở hoặc đóng bàn đó. Xem lại rồi bấm lại |
| Gộp nhầm, đã chung một bill | Tách bill các món có ghi tên bàn cũ, rồi **Tách bàn** và mang theo bill đó |

*Đặc tả: [TEN-12](../specs/TEN-12-nhip-lam-viec.md), [DIN-1](../specs/DIN-1-ban-don-huy-mon.md), [gộp bàn và tách bill](../specs/DIN-1-gop-ban-tach-bill.md) · Kết quả kiểm thử: [phần 3](../kiem-thu/3-ban-tai-ban-huy-mon.md), [phần 9](../kiem-thu/9-gop-ban-tach-bill.md), [phần 19](../kiem-thu/19-dong-rieng-bill.md), [phần 72](../kiem-thu/72-so-khach-moi-ban.md)*

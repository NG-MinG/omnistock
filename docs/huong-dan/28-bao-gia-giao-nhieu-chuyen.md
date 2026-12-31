# 28. Báo giá, giao nhiều chuyến

## Quy trình

| Bước | Ai làm |
|---|---|
| Chọn hàng, lập báo giá | Chủ, quản lý, thu ngân |
| Ghi giá thấp hơn giá bán | Chủ, quản lý |
| In báo giá đưa khách | Người lập |
| Giao từng chuyến, thu tiền hoặc ghi nợ | Thu ngân |
| Gia hạn giữ giá | Chủ, quản lý |
| Kết thúc khi khách không lấy nữa | Chủ, quản lý, thu ngân |

**Quy tắc**
- Báo giá **không trừ kho, chưa phải doanh thu**. Mỗi chuyến giao là một đơn riêng, trừ kho và tính doanh thu vào ngày giao.
- Hàng trong báo giá bán **đúng giá đã hứa**, dù giá ở cửa hàng đã tăng hay giảm.
- Không giao được quá số đã báo.
- Quá hạn mà chưa giao chuyến nào thì phải gia hạn mới bán được. Đã giao chuyến đầu thì giá giữ tới khi giao đủ hoặc kết thúc.
- Báo giá có ghi khách thì mọi chuyến đều tính cho khách đó.

Không thấy mục **Báo giá** thì bật ở [Thiết lập](23-thiet-lap.md). Ngành vật liệu, điện máy có sẵn.

## 1. Lập báo giá
Vào **Quầy**, bấm các hàng khách hỏi. Khách quen thì bấm **Chọn khách** để máy lấy giá của họ.

![Mở lập báo giá ở Quầy](anh/28-1-lap-bao-gia.png)

1. Bấm nút **…** cạnh nút thu, chọn **Lập báo giá**.

![Điền báo giá](anh/28-2-dien-bao-gia.png)

1. Gõ tên công trình hoặc tên gọi. Tên này hiện trên đơn, nên đừng ghi số điện thoại.
2. Chọn ngày giữ giá. Sẵn 7 ngày, xa nhất 90 ngày.
3. Chủ, quản lý ghi được giá thấp hơn giá bán. Thu ngân chỉ thấy giá, không sửa được.
4. Gõ số lượng. Đạt mức giá sỉ thì giá tự giảm.
5. Bấm **Lập báo giá**.

Không sửa được báo giá đã lập. Cần đổi thì lập bản mới rồi kết thúc bản cũ.

## 2. In đưa khách
Mở báo giá, bấm **…**, chọn **In báo giá**. Khổ giấy chọn ở [Mẫu in](29-phieu-in.md#4-chọn-khổ-giấy-nội-dung-phiếu).

![Bản in báo giá](anh/28-3-ban-in.png)

## 3. Giao một chuyến
Vào **Báo giá**, mở đúng công trình, bấm **Giao hàng**. Máy sang Quầy và điền sẵn phần còn lại.

![Giao một chuyến](anh/28-4-giao-mot-chuyen.png)

1. Kiểm lại số báo giá đang giao.
2. Sửa số lượng theo xe chở lần này. Hàng không đi chuyến này thì bớt về 0.
3. Thu tiền. Khách nợ thì bấm **…**, chọn **Khách, giảm giá, thu sau**.

Bấm thêm hàng ngoài báo giá vẫn được, theo giá bán lúc đó.

## 4. Xem còn phải giao bao nhiêu

![Còn phải giao](anh/28-5-con-lai.png)

1. Từng hàng đã giao bao nhiêu trên tổng số.
2. Các chuyến đã đi. Bấm vào để mở đơn: thu nợ, trả hàng đều ở đó.
3. Giao chuyến kế tiếp.

## 5. Xem mỗi công trình còn nợ bao nhiêu
Chủ hoặc quản lý vào **Khách hàng**, bấm tên khách.

![Nợ theo công trình](anh/28-7-no-theo-cong-trinh.png)

1. Số còn nợ của từng công trình. **Khoản khác** là nợ không thuộc báo giá nào.

Khách trả tiền thì máy trừ vào khoản cũ nhất trước, không hỏi là trả cho công trình nào. Khách trả lại hàng thì chỉ công trình đó giảm nợ.

## 6. Kết thúc
Khách không lấy nữa thì bấm **…**, chọn **Kết thúc báo giá**.

![Kết thúc báo giá](anh/28-6-ket-thuc.png)

1. Bấm **Kết thúc**. Không mở lại được.

## Hay gặp

| Gặp | Làm |
|---|---|
| Không thấy **Lập báo giá** trong nút … | Giỏ có hàng bán theo cân, đang bán cho sàn, hoặc mục Báo giá đang tắt |
| "chỉ còn … chưa giao trong báo giá" | Quầy khác vừa giao. Mở lại báo giá để xem số còn lại |
| Báo giá ghi **Quá hạn** | Chủ hoặc quản lý bấm **Gia hạn** |
| Khách trả lại hàng của một chuyến | Lập phiếu trả ở đơn đó. Số còn phải giao **không** tăng lại; cần giao lại thì bán thêm |
| "Đang hết hoặc ngừng bán" | Hàng đó không vào giỏ. Mở bán lại rồi bấm **Giao hàng** lần nữa |
| Muốn giữ sẵn hàng trong kho cho công trình | Chưa có. Báo giá chỉ giữ giá |

*Đặc tả: [ORD-9](../specs/ORD-9-bao-gia-giao-nhieu-lan.md) · Kết quả kiểm thử: [phần 64](../kiem-thu/64-bao-gia-giao-nhieu-lan.md)*

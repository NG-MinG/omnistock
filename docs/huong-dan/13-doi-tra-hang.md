# 13. Đổi, trả hàng

Khách mang hàng tới trả, đổi cỡ, đổi màu, hoặc báo mặt hàng bị lỗi sau khi đã trả tiền.

## Quy trình

| Bước | Ai làm |
|---|---|
| Kiểm hàng, lập phiếu | Thu ngân, quản lý, chủ cửa hàng; phải đang mở ca |
| Duyệt | Quản lý hoặc chủ cửa hàng, **không phải người lập phiếu** |
| Trả tiền cho khách, hoặc thu phần khách bù | Người lập phiếu, từ ngăn tiền ca của mình |

**Quy tắc**
- Phải tìm được đơn khách đã mua. Mất bill thì [tìm theo hàng](9-don-hang-mang-di.md#5-tìm-đơn-khi-khách-mất-bill).
- Chưa duyệt thì tiền và hàng trong kho chưa đổi. **Đừng đưa tiền trước.**
- Số hoàn do phần mềm tính theo số khách **thực trả**. Đơn có giảm giá thì mỗi mặt hàng giảm một phần tương ứng.
- Quá 30 ngày kể từ lúc bán thì chủ hoặc quản lý mới lập được phiếu.
- Cửa hàng chỉ có một mình chủ thì chủ tự duyệt được.

## 1. Mở đơn khách đã mua
Vào **Đơn hàng**, tìm đơn rồi mở ra. Khách không còn bill thì bấm **Tìm theo hàng** và quét hàng.

![Mở đơn cũ](anh/13-1-tim-don.png)

1. Bấm **Đổi, trả hàng**. Nút này chỉ có ở đơn đã xong. Đơn chưa xong thì hủy hàng.

## 2. Chọn hàng khách trả

![Chọn hàng trả](anh/13-2-hang-tra.png)

1. Quét mã hàng khách mang tới, hoặc bấm + cho đúng số lượng.
2. Chọn tình trạng hàng, xem bảng dưới đây.
3. Số tiền trả lại khách.
4. Chọn lý do. Chọn **Lý do khác** thì phải ghi rõ.
5. Bấm **Gửi duyệt**.

| Tình trạng | Hàng đi đâu |
|---|---|
| **Bán lại được** | Về kho, bán tiếp |
| **Hỏng** | Ghi hao hụt, không cộng vào kho |
| **Không nhận lại** | Kho không đổi |

Máy có số serial, IMEI: chọn đúng số trên máy khách mang tới. Người duyệt so số đó với máy; duyệt xong thì số ấy bán lại được.

Trả một thùng 24 lon còn nguyên thì kho cộng 24 lon.

## 3. Khách đổi lấy hàng khác
Chỉ trả thì bỏ qua bước này.

![Đổi hàng](anh/13-3-doi-hang.png)

1. Bấm **Khách lấy thay**.
2. Quét hoặc bấm hàng khách muốn lấy.
3. Phần mềm tự trừ hai bên: **Khách bù** là khách đưa thêm, **Trả khách** là cửa hàng đưa lại.

Chỉ đổi được lấy hàng hóa. Khách muốn lấy combo hay dịch vụ thì lập phiếu trả, rồi lập đơn mới.

## 4. Duyệt
Quản lý hoặc chủ cửa hàng vào **Cần duyệt**.

![Duyệt phiếu](anh/13-4-duyet.png)

1. Xem mặt hàng nào, tình trạng ra sao. Nên nhìn tận mắt hàng ghi là **Hỏng** hoặc **Không nhận lại**.
2. Xem khách mua từ bao giờ.
3. Bấm **Duyệt**. Thấy chưa ổn thì **Từ chối**: phiếu bỏ, đơn đổi tự hủy.

Người lập phiếu đóng ca mất rồi thì không duyệt được nữa. Từ chối, rồi nhờ người đang mở ca lập lại.

## 5. Xong với khách

**Chỉ trả hàng:** phiếu hiện **Đã duyệt** thì đưa tiền cho khách.

**Đổi hàng:** phần mềm mở sẵn đơn mới.

![Đơn mới của lần đổi](anh/13-5-don-moi.png)

1. Xem lại đơn khách mua lần trước.
2. Thu phần khách bù, rồi giao hàng. Không phải bù thì giao luôn.

## Trong sổ sách
- Tiền hoàn trừ vào **ngày duyệt hoàn**, không sửa số của ngày đã bán.
- Đơn cũ giữ nguyên, có kèm phiếu trả bên trên.
- Đơn nào hoàn tiền từ 100.000 ₫ mà không có hàng về, chủ cửa hàng nhận [cảnh báo](6-canh-bao-bao-tin.md). Vì vậy khách có trả hàng thì hãy dùng **Đổi, trả hàng**, đừng dùng nút **Hoàn tiền**.

**Chưa làm được:** trả hàng khi không tìm ra đơn; hoàn bằng chuyển khoản; hóa đơn điện tử cho hàng trả. Cửa hàng có xuất hóa đơn thì hỏi kế toán trước khi nhận lại hàng.

*Đặc tả: [ORD-6](../specs/ORD-6-doi-tra-hang.md) · [Kết quả kiểm thử](../kiem-thu/17-doi-tra-hang.md)*

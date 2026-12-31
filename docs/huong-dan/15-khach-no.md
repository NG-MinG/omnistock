# 15. Khách quen, ghi nợ

## Quy trình

| Bước | Ai làm |
|---|---|
| Thêm khách, đặt mức được nợ | Chủ quán, quản lý |
| Ghi nợ một bill | Người đang giữ ca |
| Thu nợ bằng tiền mặt | Người đang giữ ca |
| Xem ai nợ bao nhiêu, ai quá hạn | Chủ quán, quản lý |
| Điều chỉnh nợ, xóa thông tin khách | Chủ quán |

**Quy tắc**
- Khách chưa có mức được nợ thì không ghi nợ được. Đặt mức nợ chính là cho phép trước.
- Ghi nợ vẫn tính là đã bán, nhưng tiền không vào ngăn. Thu nợ thì ngược lại: tiền vào ngăn, không tính là bán thêm.
- Khách trả thì trừ khoản cũ nhất trước.

## 1. Thêm khách, đặt mức được nợ
Vào **Khách hàng → Thêm khách**.

![Thêm khách](anh/15-1-them-khach.png)

1. Nhập tên để nhân viên dễ nhận ra, ví dụ "Chú Hùng sửa xe".
2. Số tiền được nợ nhiều nhất. Để **0** là không cho nợ.
3. Số ngày phải trả. Quá số này khách bị báo **Quá hạn**.
4. Bấm **Lưu khách**.

Chỉ bật **Nhận tin khuyến mãi** khi khách đã đồng ý.

## 2. Ghi nợ một bill
Mở bàn hoặc đơn, bấm **Thu**.

![Ghi nợ](anh/15-2-ghi-no.png)

1. Chọn **Ghi nợ**.
2. Gõ từ 3 ký tự của tên hoặc số điện thoại, bấm đúng khách. Xem khách còn được nợ thêm bao nhiêu.
3. Khách trả trước một phần thì sửa số tiền ghi nợ, phần còn lại thu tiền mặt.
4. Bấm **Ghi nợ**, rồi đóng bàn như thường.

Bán ở **Quầy** thì bấm **…**, chọn **Khách, giảm giá, thu sau** để mở trang của đơn, rồi làm như trên.

## 3. Thu nợ
Khách mang tiền tới trả: vào **Tiền và ca → Thu nợ**.

![Thu nợ](anh/15-3-thu-no.png)

1. Chọn khách, xem đang nợ bao nhiêu.
2. Nhập số khách trả. Trả một phần cũng được.
3. Cầm tiền rồi mới bấm **Đã nhận**.

Tiền này nằm trong ngăn của bạn, nên lúc đóng ca được cộng vào số phải có.

## 4. Xem ai đang nợ
Vào **Khách hàng**.

![Danh sách khách](anh/15-4-danh-sach.png)

1. Bấm **Đang nợ** hoặc **Quá hạn** để lọc.
2. Bấm vào khách để xem sổ nợ.

![Sổ nợ của khách](anh/15-5-so-no.png)

1. Mỗi dòng là một lần ghi nợ hoặc trả, ai ghi, còn nợ bao nhiêu sau đó. Bấm tên bill để mở bill.
2. **Sửa** tên, số điện thoại, mức được nợ.
3. Chủ quán bấm **…** để **Điều chỉnh nợ** (nợ cũ trong sổ tay, ghi sai, khoản không đòi được) hoặc **Xóa thông tin khách**.

## 5. Khách nợ trả hàng, xin hoàn
Làm như [hoàn tiền](5-thu-tien-ca.md#3-hoàn-tiền) hoặc [trả hàng](13-doi-tra-hang.md). Quản lý duyệt xong thì **trừ vào nợ trước**, khách đã trả bớt rồi thì phần dư mới đưa tiền mặt. Màn duyệt ghi rõ phần nào trừ nợ, phần nào là tiền mặt.

## 6. Nhập khách từ Excel
Đang có danh sách khách ở sổ khác: vào **Khách hàng**, bấm **Nhập từ Excel** (đã có khách thì nằm trong **…**). Dán bảng có cột Tên, Số điện thoại; thêm Đang nợ, Được nợ tối đa nếu có. Rồi bấm **Xem trước**.

![Nhập khách từ Excel](anh/15-6-nhap-khach.png)

1. Xem số khách sẽ thêm.
2. Dòng lỗi không được thêm. Sửa bảng rồi dán lại, hoặc bỏ qua.
3. Bấm **Thêm**. Mất mạng giữa chừng thì bấm lại, không bị trùng.

Số điện thoại đã có khách dùng thì cả dòng bị bỏ qua, kể cả nợ. Nợ cũ chỉ chủ quán nhập được, hạn trả 30 ngày tính từ hôm nhập.

## 7. Hồ sơ khách, thông tin xuất hóa đơn
Khách công ty hay hỏi hóa đơn: ghi một lần, lần sau chỉ việc chép. Mở khách, bấm **Sửa**.

![Thông tin xuất hóa đơn](anh/15-7-xuat-hoa-don.png)

1. Tên đơn vị. Thu ngân tìm khách bằng tên này cũng ra.
2. Mã số thuế.
3. Địa chỉ ghi trên hóa đơn, có thể khác địa chỉ giao hàng.

Kéo xuống để ghi địa chỉ, email, ngày sinh, ghi chú. Mục nào cũng bỏ trống được.

![Hồ sơ khách](anh/15-8-ho-so.png)

1. Mở **Hồ sơ** để xem lại.
2. **Chép thông tin hóa đơn**, rồi dán sang phần mềm hóa đơn. Omnistock chưa tự xuất hóa đơn.

Chỉ chủ quán và quản lý thấy hồ sơ. Đừng ghi sức khỏe, tôn giáo hay chuyện riêng của khách.

## Hay gặp

| Gặp | Làm |
|---|---|
| "Không thấy khách này" | Nhờ quản lý thêm khách và đặt mức được nợ trước |
| Khách chỉ được nợ thêm ít hơn bill | Ghi nợ một phần, thu tiền mặt phần còn lại; hoặc nhờ quản lý nâng mức |
| Khách quá hạn, thu ngân không ghi thêm được | Thu bớt nợ cũ, hoặc nhờ quản lý ghi |
| Khách trả nợ bằng chuyển khoản | Chưa ghi được. Đừng ghi thành tiền mặt vì ca sẽ lệch |
| Khách yêu cầu xóa số điện thoại | Thu hết nợ, rồi chủ quán bấm **Xóa thông tin khách** |

*Đặc tả: [CRM-1, PAY-5](../specs/PAY-5-khach-no.md) · [Kết quả kiểm thử](../kiem-thu/33-khach-no.md), [nhập từ Excel](../kiem-thu/38-nhap-khach.md), [hồ sơ](../kiem-thu/69-ho-so-day-du.md)*

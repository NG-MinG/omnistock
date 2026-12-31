# 31. Vé buffet

Cho quán thu tiền theo đầu người: bán vé, khách gọi món trong vé không tính tiền, máy đếm giờ ăn và nhắc khi bàn thiếu vé.

Trên trang Hướng dẫn có phim quay cả một ca tối, và phim riêng cho phục vụ, thu ngân, bếp, quản lý, khách.

## Quy trình

| Bước | Ai làm |
|---|---|
| Khai loại vé, giá vé, món trong vé | Chủ, quản lý |
| Bán vé, bán thêm, đổi loại vé | Thêm thu ngân, phục vụ |
| Thêm giờ ăn | Chủ, quản lý |
| Duyệt hủy vé | Chủ, quản lý |

**Quy tắc**
- Mỗi bàn một loại vé. Trong một loại có nhiều vé: người lớn, trẻ em, trẻ nhỏ 0 ₫.
- Giờ ăn tính từ lúc bán vé đầu tiên. Bán thêm vé không cộng giờ.
- Món gọi **trước** khi mua vé vẫn tính tiền. Món ngoài vé và tùy chọn có tiền luôn tính tiền.
- Loại vé sửa sau khi bán thì bàn đang ăn giữ nguyên giá, giờ và món.

Bật mục này ở **Thiết lập**, tìm **Vé buffet**, xem [bài 23](23-thiet-lap.md).

## 1. Khai loại vé
Vào **Thực đơn**, mở **Vé buffet**, bấm **Thêm loại vé**.

![Khai loại vé](anh/31-1-khai-ve.png)

1. Tên loại vé, khách cũng thấy tên này.
2. Mỗi hàng là một vé: tên và giá. Trẻ nhỏ miễn phí thì ghi giá 0, để vẫn đếm đủ khách.
3. Đặt số phút được ngồi và ngừng nhận món trước bao lâu. Tắt nếu không giới hạn giờ.

Kéo xuống chọn các nhóm món khách được gọi, rồi bấm **Lưu loại vé**. Muốn một nhóm chỉ dành cho khách có vé thì mở nhóm đó ở phần **Món** và bật **Chỉ bán kèm vé**.

Giá vé trưa, tối, ngày lễ khác nhau thì đặt ở [Giá theo lịch](24-gia-theo-lich.md).

## 2. Bán vé cho bàn
Mở bàn rồi bấm **Bán vé**.

![Bán vé](anh/31-2-ban-ve.png)

1. Chọn số lượng từng vé.
2. Ghi số khách thật của bàn, kể cả trẻ nhỏ.
3. Bấm **Bán vé**.

## 3. Theo dõi bàn

![Bàn có vé](anh/31-3-ban-co-ve.png)

1. Số khách, số vé, thời gian còn lại. Bàn thiếu vé có nhãn **Thiếu**.
2. **Bán thêm vé** khi có khách tới sau.
3. **…** để đổi cả bàn sang loại vé cao hơn, hoặc thêm giờ.
4. Món trong vé ghi **Trong vé**, không cộng vào bill.

Ở **Bàn**, chọn **Sắp hết giờ** để thấy các bàn cần nhắc.

![Bàn sắp hết giờ](anh/31-4-sap-het-gio.png)

1. Lọc các bàn sắp hết hoặc đã hết giờ.
2. Hết giờ thì món trong vé ngừng nhận; món khác vẫn gọi được.

## 4. Thêm giờ
Bấm **Thêm giờ** ở bàn đã hết giờ, hoặc trong **…**.

![Thêm giờ ăn](anh/31-5-them-gio.png)

1. Chọn số phút. Mỗi bàn thêm tối đa 120 phút, không tính tiền.
2. Chọn lý do rồi xác nhận. Lần thêm giờ được ghi vào nhật ký.

## 5. Khách tự gọi món
Khách quét mã ở bàn như [bài 4](4-khach-quet-qr.md). Bàn chưa có vé thì khách thấy giá vé và được mời gọi nhân viên.

![Khách gọi món theo vé](anh/31-6-khach-goi.png)

1. Khách thấy loại vé và thời gian còn lại.
2. Món trong vé bấm **+** là gọi, không tính tiền.

## 6. Thu tiền, đóng bàn
Thu tiền như mọi bàn. Bill in từng loại vé, món tính tiền và một dòng **Món theo vé**.

Số vé ít hơn số khách thì máy hỏi lý do trước khi đóng.

![Đóng bàn thiếu vé](anh/31-7-thieu-ve.png)

1. Chọn lý do. Thiếu nhiều tiền thì chủ quán nhận được cảnh báo.
2. Bấm **Vẫn đóng**.

## Hay gặp

| Gặp | Làm |
|---|---|
| Không thấy nút **Bán vé** | Vé buffet chưa bật ở Thiết lập, hoặc chưa có loại vé đang bán |
| Khách muốn đổi xuống vé rẻ hơn | Xin hủy vé rồi bán lại. Đổi loại vé chỉ dùng khi tiền vé không giảm |
| Không hủy được vé cuối cùng | Bàn đã gọi món theo vé |
| Hai bàn không gộp được | Hai bàn khác loại vé, hoặc một bàn có khách mà chưa có vé |
| Khách bỏ thừa nhiều, quán muốn phụ thu | Chưa có phần riêng. Thêm một món "Phụ thu đồ thừa" ngoài vé |

*Đặc tả: [DIN-9](../specs/DIN-9-ve-buffet.md) · [Kết quả kiểm thử](../kiem-thu/83-ve-buffet.md)*

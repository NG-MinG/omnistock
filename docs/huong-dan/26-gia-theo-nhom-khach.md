# 26. Giá theo nhóm khách: thợ, đại lý, khách quen

## Quy trình

| Bước | Ai làm |
|---|---|
| Lập nhóm, đặt mức giảm và giá riêng | Chủ quán, quản lý phụ trách mọi cửa hàng |
| Xếp khách vào nhóm | Chủ quán, quản lý |
| Chọn khách khi bán ở Quầy | Thu ngân |
| Tính giá | Máy tự làm |
| Xem ai bán theo giá nhóm bao nhiêu | Chủ quán, quản lý |

**Quy tắc**
- Mỗi khách ở nhiều nhất một nhóm. Quán có tối đa 5 nhóm đang bật.
- Máy lấy giá **rẻ nhất** trong giá thường, [giá theo lịch](24-gia-theo-lich.md), giá sỉ và giá nhóm. Không cộng dồn.
- Thu ngân chọn **khách**, không chọn được nhóm.
- Áp ở **Quầy**. Bán tại bàn, mang đi, khách quét QR, đơn web và đơn sàn vẫn giá thường.

## 1. Lập nhóm giá
Vào **Ưu đãi**.

![Chưa có nhóm giá](anh/26-1-chua-co-nhom.png)

1. Bấm **Giá theo nhóm**.
2. Bấm **Thêm nhóm giá**.

![Thêm nhóm giá](anh/26-2-them-nhom.png)

1. Tên nhóm. Khách thấy tên này trên phiếu.
2. Giảm chung cho mọi món, từ 0 tới 50%.
3. Giá riêng của một món. Có giá riêng thì món đó không tính theo phần trăm nữa. Hàng bán theo cân thì ghi giá một kg.
4. Chọn thêm món cần giá riêng.
5. Bấm **Lưu nhóm**.

## 2. Xếp khách vào nhóm
Vào **Khách hàng**, bấm tên khách, bấm **Sửa**.

![Xếp khách vào nhóm](anh/26-3-xep-khach.png)

1. Chọn nhóm ở **Nhóm giá**.
2. Bấm **Lưu khách**.

## 3. Bán cho khách trong nhóm

![Chọn khách ở Quầy](anh/26-4-chon-khach.png)

1. Ở **Quầy**, bấm **Chọn khách**, gõ tên hoặc số điện thoại. Chọn trước hay sau khi quét hàng đều được.

![Giá đổi theo nhóm](anh/26-5-gia-doi.png)

1. Nhóm của khách.
2. Dòng nào rẻ hơn nhờ nhóm thì ghi **giá nhóm**.
3. Thu tiền như thường. Bill có sẵn khách, nên khách được tích điểm luôn.

Bill đã tính giá nhóm thì **không bỏ, không đổi khách** được. Chọn nhầm khách thì trả hàng rồi bán lại.

## 4. Xem lại
Vào **Báo cáo → Nhân viên**.

![Tiền bớt theo giá nhóm](anh/26-6-bao-cao.png)

1. Mỗi người đã bán bao nhiêu đơn theo giá nhóm, bớt bao nhiêu tiền. Số này chưa trừ hàng khách trả lại.

Một người bớt nhiều hơn hẳn thì mở đơn ra xem: khách mua lẻ có thể đã bị ghi thành khách sỉ.

## Hay gặp

| Gặp | Làm |
|---|---|
| Chọn khách rồi mà giá không đổi | Khách chưa ở nhóm nào, nhóm đã tắt, hoặc món đang rẻ hơn nhờ lịch giảm giá hay giá sỉ |
| "Giá vừa đổi, tổng mới là…" | Giá vừa được sửa. Báo khách rồi bấm thu lại |
| Muốn dừng một nhóm | Mở nhóm, tắt **Đang bật**. Khách về giá thường ngay |
| Khách trong nhóm trả hàng | Trả đúng giá đã mua. Đổi lấy món khác thì món mới cũng tính theo giá nhóm |
| Quản lý không sửa được giá nhóm | Chủ quán giữ quyền đặt giá, xem [bài 23](23-thiet-lap.md#8-giao-quyền-cho-nhân-viên) |

*Đặc tả: [CAT-11](../specs/CAT-11-gia-theo-nhom-khach.md) · Kết quả kiểm thử: [phần 62](../kiem-thu/62-gia-theo-nhom-khach.md)*

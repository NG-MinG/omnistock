# INV-7: Chuyển kho giữa các cửa hàng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (kho, giá vốn, migration)

## Vấn đề
Quán nhiều cửa hàng chở hàng qua lại hằng ngày. Hiện phải xuất ở nơi này với lý do "Khác" rồi nhập ở nơi kia: hai phiếu không dính nhau, thiếu dọc đường không ai thấy, và giá vốn ở nơi nhận bị mất.

## Phạm vi
**Làm:** phiếu chuyển hai bước, gửi rồi nhận; ghi số thực nhận; hủy phiếu chưa nhận; giá vốn đi theo hàng.

**Không làm:** cửa hàng nhận gửi yêu cầu xin hàng; nhận nhiều đợt cho một phiếu; kho tổng không bán hàng; ảnh lúc giao; cảnh báo tự động khi thiếu dọc đường (chờ có số liệu thật để đặt ngưỡng).

## Quy tắc
1. **Gửi thì kho gửi trừ ngay**, không chờ duyệt, vì hàng đã lên xe. Hàng nằm ở "đang chuyển" cho tới khi nơi nhận xác nhận.
2. **Nơi nhận ghi số thực nhận từng thứ**, 0 là không nhận được. Kho nhận cộng đúng số thực nhận. Một phiếu chỉ nhận một lần.
3. **Người gửi không tự nhận**, trừ chủ quán, hoặc quán chỉ có một người quản như mọi việc duyệt khác.
4. **Đếm mù:** thủ kho nơi nhận thấy tên hàng, không thấy số đã gửi cho tới khi ghi xong. API cũng không trả. Chủ, quản lý và chính người gửi thì thấy.
5. **Phần lệch không biến mất:** sổ kho nhận ghi đủ số gửi, rồi ghi riêng một dòng lệch. Lệch nằm trong cột "Lệch đếm" của bảng ra vào và trong tiền "Đếm thiếu", không tính cho riêng ai.
6. **Hủy** chỉ khi chưa nhận, do chủ hoặc quản lý của cửa hàng gửi. Hàng về lại kho gửi.
7. **Giá vốn** chụp lúc gửi và đi theo hàng: kho nhận tính lại bình quân theo số thực nhận. Kho gửi chưa biết giá thì kho nhận giữ giá đang có.
8. Kho không chặn gửi khi sổ hết hàng, như mọi việc khác của kho (INV-1, quy tắc 4).
9. Phiếu đã gửi không sửa. Gửi, nhận, hủy đều có nhật ký.

| Việc | Chủ quán | Quản lý | Kho | Bếp, thu ngân, phục vụ |
|---|---|---|---|---|
| Gửi, từ cửa hàng mình phụ trách | Có | Có | Có | |
| Nhận, ở cửa hàng mình phụ trách | Có | Có | Có | |
| Hủy, ở cửa hàng gửi | Có | Có | | |

Người gửi chọn được mọi cửa hàng của quán làm nơi nhận, chỉ thấy tên.

## Tiêu chí chấp nhận
- AC1. Kho 1 có 1.000, gửi 400 → kho 1 còn 600, kho 2 chưa đổi. Nhận 400 → kho 2 có 400. Gửi lại, nhận lại cùng nội dung → không đổi thêm; khác nội dung → 409.
- AC2. Gửi 400, nhận 370 → kho 2 có 370; bảng của kho 2 ghi chuyển 400, lệch −30. Nhận 410 → lệch +10. Nhận 0 → kho 2 không đổi, lệch −400.
- AC3. Thủ kho gửi rồi tự nhận → 409 `OWN_REQUEST`; chủ quán thì được.
- AC4. Thủ kho nơi nhận không nhận được số đã gửi từ bất kỳ API nào trước khi ghi.
- AC5. Hủy phiếu chưa nhận → kho gửi về như cũ, giá vốn không đổi. Hủy phiếu đã nhận, nhận phiếu đã hủy → 409. Nhận và hủy cùng lúc → đúng một bên được.
- AC6. Kho 2 có 100 giá 200đ, nhận 300 giá 100đ → bình quân 125đ. Kho 2 hết hàng → lấy giá của hàng tới. Kho gửi chưa có giá → kho 2 giữ giá cũ.
- AC7. Không có quyền ở cửa hàng gửi, nơi nhận trùng nơi gửi, nơi nhận của quán khác, hàng của quán khác → từ chối. Bếp, phục vụ → 403. Cửa hàng thứ ba không thấy phiếu.
- AC8. Phiếu nhận phải đủ đúng các thứ đã gửi; thiếu hay thừa một thứ → từ chối, không đổi kho.
- AC9. Hai chiều cùng lúc giữa hai cửa hàng không khóa chết nhau.
- AC10. Tổng sổ luôn bằng tồn ở cả hai kho; sổ không sửa được; quán khác không đọc được.
- AC11. Danh sách phiếu dùng số câu lệnh không đổi theo số phiếu. Thẻ kho ghi rõ chuyển với cửa hàng nào.

## Lạm dụng
- **Gửi khống để lấy hàng (F-12):** kho gửi trừ nhưng nơi nhận không có hàng nên không ghi nhận; phiếu treo ở "đang chuyển", quá 24 giờ thì nổi màu ở cả hai cửa hàng.
- **Hai thủ kho thông đồng, nhận khống:** kho nhận thừa sổ, lộ ra khi kiểm kê.
- **Nơi nhận ghi thiếu để lấy phần chênh:** dòng lệch nêu tên người gửi và người nhận. Đếm mù làm người nhận khó biết ghi thiếu bao nhiêu là "vừa".
- **Quản lý hủy phiếu mà hàng đã giao:** kho gửi đếm ra thiếu; nhật ký có người hủy.
- **Tenant khác, partner, khách:** RLS, khóa ngoại ghép; không có đường vào.

## Dữ liệu và API
V26: bảng `stock_transfer`, `stock_transfer_line`, `stock_transfer_receipt` (số thực nhận, chỉ ghi thêm); thêm loại dòng sổ `TRANSFERRED_OUT`, `TRANSFERRED_IN`, `TRANSFER_GAP`. Thứ tự khóa: phiếu → tồn theo ID → nhật ký. Mỗi thao tác chỉ khóa tồn của một cửa hàng.

`GET /stores/{s}/stock-transfers` · `PUT /stores/{s}/stock-transfers/{id}` (gửi) · `PUT …/{id}/receipt` (nhận, `s` là nơi nhận) · `PUT …/{id}/cancellation` (hủy, `s` là nơi gửi). `StockReportRow` thêm `transferred`.

## Dữ liệu cá nhân và pháp lý
Chỉ có mã người gửi, người nhận. ⚖️ Chuyển hàng giữa hai địa điểm kinh doanh có cần chứng từ đi đường không: **chưa xác minh**, hỏi cùng kế toán (L5).

## Phát hành
Chỉ thêm bảng và loại dòng sổ. Quán một cửa hàng không thấy gì thêm.

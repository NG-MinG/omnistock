# INV-5, CAT-5, RPT-2: Nhà cung cấp, đặt hàng, công nợ, giá vốn và lãi gộp

**Trạng thái:** Đã duyệt theo ủy quyền của chủ dự án 23/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Chủ quán không biết đang nợ ai bao nhiêu, thịt tháng này đắt hơn tháng trước bao nhiêu, và món bán chạy có còn lãi không. Sổ nợ nằm ở nhà cung cấp, tiền trả lấy từ két ghi "chi rau" rồi không ai đối chiếu được.

## Phạm vi
**Làm:** nhà cung cấp; đơn đặt hàng; nhận hàng thiếu hoặc thừa; ghi giá phiếu nhập; trả hàng; sổ công nợ; trả tiền từ két hoặc ngoài két; giá vốn bình quân theo từng kho; giá vốn và lãi gộp ước tính của món.

**Chưa làm:** một đơn đặt nhận nhiều lần; hạn trả nợ và nhắc nợ (làm ở [INV-10](INV-10-han-tra-nha-cung-cap.md)); hóa đơn đầu vào, thuế; phân bổ phí vận chuyển; chuyển kho giữa cửa hàng; đối chiếu chuyển khoản trả nhà cung cấp với ngân hàng.

## Quy tắc
1. **Ba việc tách nhau:** đặt hàng (chủ, quản lý) → nhận hàng (thêm kho) → ghi giá (chủ, quản lý). Tồn tăng khi **nhận**; nợ và giá vốn chỉ đổi khi **ghi giá**. Người nhận ở kho không thấy giá, không tạo được nợ.
2. **Đơn đặt** ghi nhà cung cấp, hàng, số lượng, giá dự kiến nếu có. Đơn không đổi tồn, không tạo nợ. Mỗi đơn nhận **một lần**; thiếu thì đặt đơn mới. Đã nhận hoặc đã hủy thì không nhận được nữa.
3. **Nhận hàng** là phiếu nhập của INV-1, thêm nhà cung cấp và đơn đặt. Ô số lượng để trống, người nhận phải tự ghi số thực nhận; số đã đặt hiện bên cạnh.
4. **Ghi giá** theo **thành tiền từng dòng** như trên giấy giao hàng, số nguyên đồng. Có nhà cung cấp thì ghi nợ đúng tổng đó; không có (đi chợ, trả ngay) thì chỉ tính giá vốn. Màn hình so với giá bình quân hiện tại để thấy giá tăng hay gõ thừa số 0.
5. **Ghi sai giá thì ghi bản mới**, bản cũ còn nguyên. Sổ nợ thêm một dòng bằng phần chênh. Đổi nhà cung cấp thì nợ chuyển sang người mới.
6. **Trả hàng** là phiếu xuất với lý do "trả nhà cung cấp", người khác duyệt như mọi phiếu xuất. Ghi giá phiếu đó thì nợ giảm.
7. **Sổ công nợ theo từng cửa hàng, chỉ ghi thêm.** Còn nợ = tổng các dòng. Được âm: âm nghĩa là đã trả trước.
8. **Trả tiền từ két** là phiếu chi của ca, chọn thêm nhà cung cấp. Người khác **duyệt** thì nợ mới giảm; từ chối thì không. **Trả ngoài két** (chuyển khoản, tiền riêng) do chủ hoặc quản lý ghi, ghi rõ là lời khai, chưa đối chiếu ngân hàng.
9. **Nợ đầu kỳ và sửa sai** là dòng điều chỉnh, chỉ chủ quán, bắt buộc lý do.
10. **Giá vốn bình quân**, theo từng kho, tính lại mỗi lần ghi giá ⚖️:
    - còn hàng: chỉ phần của phiếu này **còn lại trong kho** làm đổi giá; phần đã bán trước khi ghi giá không tính lại;
    - hết hàng hoặc âm: lấy giá của phiếu này;
    - lưu bằng phần nghìn đồng trên một đơn vị nhỏ nhất, số nguyên, vì 1 g muối chỉ vài đồng.
11. **Mỗi dòng sổ kho chụp giá vốn lúc đó.** Hủy món thì lấy lại đúng giá đã chụp. Chưa có giá thì để trống, không coi là 0 đồng, và không điền lại về sau.
12. **Giá vốn món là ước tính:** nguyên liệu theo định lượng, cộng một khoản chi phí nhỏ mỗi phần (rau thơm, ga, hộp) do quán tự khai. Mọi chỗ hiện số này phải ghi "ước tính"; không dùng cho sổ kế toán, không gồm lương và mặt bằng.
13. **Lãi gộp** = bán được sau giảm giá − hoàn tiền − giá vốn (đã trừ giá vốn của hàng khách trả còn bán lại được, [ORD-6](ORD-6-doi-tra-hang.md)), chỉ tính trên món đã biết giá vốn; phần chưa biết hiện thành một con số riêng. Món tặng có giá vốn, không có tiền bán.
14. **Lãi món giảm** thì báo: giá vốn mỗi phần của kỳ này cao hơn kỳ liền trước từ 5% trở lên.

| Việc | Chủ quán | Quản lý | Kho | Thu ngân |
|---|---|---|---|---|
| Nhà cung cấp, đặt hàng, ghi giá, xem nợ, lãi gộp | Có | Có | | |
| Thấy tên nhà cung cấp, đơn đang chờ (không giá) | Có | Có | Có | Chỉ tên |
| Nhận hàng, lập phiếu trả hàng | Có | Có | Có | |
| Trả từ két (chờ duyệt) | Có | Có | | Có |
| Trả ngoài két | Có | Có | | |
| Điều chỉnh nợ | Có | | | |

## Tiêu chí chấp nhận
- AC1. Nhận 10 kg, ghi giá 2.500.000 → nợ 2.500.000, giá vốn 250 đ/g. Nhận thêm 10 kg giá 3.000.000 → giá vốn 275 đ/g.
- AC2. Nhận 1.000 g, bán 600 g, rồi mới ghi giá → 600 g đã bán không đổi; giá vốn chỉ theo 400 g còn lại.
- AC3. Tồn âm hoặc bằng 0 rồi ghi giá → lấy giá phiếu đó, không ra số âm.
- AC4. Đơn đặt 10 kg nhận 8 kg → tồn thêm 8 kg, giá gợi ý theo 8 kg, đơn đóng. Hai người cùng nhận một đơn → chỉ một phiếu.
- AC5. Sửa giá 2.500.000 thành 250.000 → nợ còn 250.000, giá vốn về đúng, sổ có hai dòng. Hai người cùng ghi giá → người sau nhận xung đột.
- AC6. Thu ngân chi 500.000 từ két cho nhà cung cấp → nợ chưa đổi; quản lý duyệt hai lần → giảm một lần; từ chối → không giảm.
- AC7. Trả ngoài két, điều chỉnh: gửi lại cùng mã → một dòng; khác nội dung → từ chối; quản lý điều chỉnh → 403.
- AC8. Kho, bếp, thu ngân, phục vụ không nhận được giá, nợ hay giá vốn từ bất kỳ API nào.
- AC9. Trả hàng 2 kg giá 500.000: chưa duyệt thì không ghi giá được; ghi xong nợ giảm 500.000, giá bình quân không đổi.
- AC10. Tô phở 100 g bò và 3.000 đ chi phí nhỏ, bán 50.000, giá vốn 250 đ/g → giá vốn 28.000, lãi 22.000. Giá bò tăng sau đó → phần đã bán giữ 28.000.
- AC11. Món chưa có định lượng hoặc bán lúc chưa có giá → không có giá vốn, tiền bán của nó nằm ở "chưa tính được".
- AC12. Không sửa, xóa được bản ghi giá và sổ nợ; tenant khác, cửa hàng khác bị chặn; các danh sách không tăng số câu lệnh theo số dòng.

## Lạm dụng
- **Kê khống giá để ăn chênh:** người nhận không ghi giá, người ghi giá thấy mức chênh với bình quân, chủ thấy ai ghi. Quản lý vừa đặt, nhận và ghi giá thì **không chặn được**, chỉ có nhật ký.
- **Ghi đã trả nợ rồi giữ tiền:** tiền từ két phải có người khác duyệt; trả ngoài két ghi rõ người khai. Cách chắc nhất vẫn là đối chiếu sổ với nhà cung cấp mỗi tháng.
- **Lấy hàng rồi khai trả nhà cung cấp:** cần người khác duyệt; trả mà nợ không giảm thì phiếu nằm lại ở "chờ ghi giá".
- **Nhận thiếu ghi đủ:** ô số lượng để trống; lộ ra khi kiểm kê.
- **Khách, partner, tenant khác:** không có đường vào.

## Dữ liệu và API
V18: `supplier`, `purchase_order(_line)`, `supplier_bill(_line)` và `supplier_entry` (hai bảng sau chỉ `SELECT, INSERT`), đều RLS ép buộc; thêm cột ở `stock_document`, `stock_level`, `stock_entry`, `stock_recipe`, `cash_movement`.

Module `payment` gọi interface `Suppliers` của `stock` khi duyệt phiếu chi; `stock` đọc số bán qua interface `ItemSales` của `ordering`. Thứ tự khóa: đơn đặt → phiếu kho → tồn → nhật ký.

`GET /stores/{s}/suppliers`, `PUT /suppliers/{id}`, `GET /stores/{s}/suppliers/{id}/entries`, `PUT …/payments/{pid}`, `PUT …/adjustments/{aid}`, `GET /stores/{s}/purchase-orders`, `PUT …/purchase-orders/{id}`, `PUT …/purchase-orders/{id}/cancellation`, `PUT /stores/{s}/stock-documents/{id}/bills/{billId}`, `GET /stores/{s}/margin-report?from&to`.

## Dữ liệu cá nhân và pháp lý
Tên và số điện thoại nhà cung cấp có thể là của cá nhân: không ghi vào nhật ký hay log, chỉ chủ và quản lý thấy số. Phương pháp tính giá xuất kho dùng cho sổ kế toán: **chưa xác minh**, cần kế toán xác nhận; phần mềm chỉ gọi là ước tính.

## Phát hành
Migration chỉ thêm. Quán không ghi giá thì mọi thứ chạy như cũ.

## Câu hỏi còn mở
- Bình quân sau mỗi lần nhập có dùng được cho sổ sách của hộ kinh doanh không ⚖️.
- Ngưỡng 5% là tạm chọn, chỉnh sau khi có quán chạy thử.

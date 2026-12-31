# CAT-9: Dịch vụ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (trả hàng, kho, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cắt tóc, sửa máy, công lắp đặt, gói quà không phải món nấu và cũng không có tồn. Khai là món thì Quầy từ chối vì "phải qua bếp"; khai là hàng hóa thì kho sinh ra một mục "Cắt tóc" âm dần, và khi hoàn tiền còn hỏi "hàng còn bán được không".

## Phạm vi
**Làm:** loại thứ ba bên cạnh món và hàng hóa: **dịch vụ**, bán ở mọi nơi hàng hóa bán được.

**Không làm:** lịch hẹn, thẻ liệu trình nhiều buổi, hoa hồng cho người làm, bảo hành ([SVC-1, SVC-2, INV-11](../11-nghiep-vu-da-nganh.md)); đánh dấu dịch vụ khi nhập từ file.

## Quy tắc
1. Dịch vụ có tên, nhóm, giá, đơn vị (lần, giờ, buổi), mã vạch như hàng hóa. Không qua bếp.
2. **Không có tồn:** không tạo mục kho, không trừ kho, không bao giờ hết theo kho.
3. Loại chọn lúc tạo và không đổi được giữa dịch vụ và hàng hóa → 409 `KIND_LOCKED`. Sổ kho của hàng đã có dòng thì không bỏ đi được, dịch vụ đã bán thì không có dòng nào để dựng lại. Món nấu chuyển thành dịch vụ được, như chuyển thành hàng hóa.
4. Dịch vụ không phải là thùng, và không làm hàng gốc của thùng.
5. Vào combo được. Combo toàn dịch vụ thì cũng là dịch vụ.
6. **Trả lại** dịch vụ là hoàn tiền mà không nhận gì về kho. Vì vậy nó tính vào cảnh báo "Hoàn tiền không có hàng về" như món đã nấu.
7. Đơn chụp lại đây là dịch vụ tại lúc bán.

## Tiêu chí chấp nhận
- AC1. Tạo dịch vụ → kho không có mục mới. Bán ở Quầy: tạo, thu, giao → đơn xong, sổ kho không thêm dòng.
- AC2. Hàng hóa → dịch vụ, dịch vụ → hàng hóa: 409 `KIND_LOCKED`. Dịch vụ là thùng → 400. Thùng của dịch vụ → 409 `NOT_PACKABLE`.
- AC3. Trả dịch vụ, ghi "bán lại được" → 409 `NOT_RESTOCKABLE`; ghi "không có hàng về" → hoàn được tiền, kho không đổi.
- AC4. Tenant khác không thấy. Dữ liệu cũ đọc ra như trước.

## Lạm dụng
- **Thu ngân bán hàng thật dưới tên một dịch vụ rẻ:** phần mềm không thấy được; kiểm kê lộ ra phần thiếu, báo cáo bán hàng theo người lộ ra dịch vụ bất thường.
- **Khai hàng có tồn thành dịch vụ để kho khỏi thiếu:** chỉ người sửa thực đơn chung tạo được, có nhật ký, và không đổi loại được sau khi đã tạo.

## Dữ liệu và API
V59: `menu_item.service`, `order_line.service`, mặc định `false`. `goods.service` ở `PUT /menu/items/{id}` (trống là `false`), `GET /menu`, `GET /stores/{s}/menu`.

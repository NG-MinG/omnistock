# CAT-1: Hàng hóa, biến thể, mã vạch và bán tại quầy

**Trạng thái:** Đã duyệt theo ủy quyền của chủ dự án 23/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (giá, kho, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cửa hàng bán áo, bia thùng, bánh đóng gói không bán được bằng phần mềm này: một áo có 12 cỡ và màu phải khai thành 12 món rời, không quét được mã vạch, và lon bia bán ở quầy vẫn hiện lên màn hình bếp chờ nấu.

## Phạm vi
**Làm:** hàng hóa bán nguyên món; sản phẩm có biến thể (tối đa 3 thuộc tính); mã vạch; quy đổi thùng và lon; tự theo dõi tồn; màn Quầy bán hàng quét mã, thu tiền mặt, giao ngay; quét mã khi nhập, xuất, đếm kho; tạo mã nội bộ và in tem.

**Chưa làm:** hàng cân ký, mã cân điện tử; số sê-ri; hạn dùng (làm ở [INV-4](INV-4-han-dung.md)); quét bằng máy ảnh điện thoại; mã SKU cho sàn (CHN-2); ảnh riêng từng biến thể.

## Quy tắc
1. **Món** (phải nấu, pha) và **hàng hóa** (bán nguyên món) cùng nằm trong thực đơn, cùng cách định giá, giá riêng, báo hết, lịch sử giá. Hàng hóa **không qua bếp**: gọi xong là ở trạng thái chờ giao.
2. Hủy hàng hóa chưa giao thì hàng về kho, không tính hao hụt. Đã giao rồi mới hủy thì tính hao hụt, không tự về kho. Người duyệt là chủ hoặc quản lý, bếp không duyệt được.
3. **Biến thể là hàng hóa thật**, có giá, mã vạch, tồn, báo hết riêng; sản phẩm chỉ gom chúng lại. Tên bán là "Áo thun (Đỏ, M)". Sửa biến thể qua sản phẩm, cả sản phẩm lưu một lần. Bỏ một biến thể là ngừng bán, không xóa: danh sách gửi lên thiếu một biến thể đã lưu → 409 `VARIANT_MISSING`.
4. **Mã vạch** là duy nhất trong cả quán, phân biệt hoa thường, 3 đến 48 ký tự không dấu, không khoảng trắng. Một hàng có tối đa 5 mã. Hàng ngừng bán vẫn giữ mã; muốn dùng lại phải gỡ ở hàng cũ.
5. **Quy đổi:** thùng là một hàng hóa riêng, có giá và mã riêng, ghi rõ bằng bao nhiêu đơn vị của hàng gốc. Bán một thùng trừ 24 lon. Chỉ đặt lúc tạo; hàng gốc không được là một thùng khác.
6. **Tồn tự theo dõi:** tạo hàng hóa thì kho có ngay mục cùng tên, bán một trừ một. Đổi tên hàng thì tên trong kho đổi theo. Món cũ đã khai định lượng mà chuyển thành hàng hóa thì giữ định lượng đang có. Đơn vị không đổi được về sau.
7. **Bán tại quầy** chỉ nhận hàng hóa. Tạo đơn, thu tiền, giao hàng là ba lệnh có mã riêng nên gửi lại không trùng; đứt giữa chừng thì đơn nằm ở "Đơn hàng", chưa thu. Chưa thu đủ thì chưa giao được.
8. Giá lấy ở máy chủ. Tổng máy chủ trả về khác tổng đang hiện thì dừng lại cho thu ngân xem, **không** tự thu.
9. Tồn hết vẫn bán được tại quầy (08, mục 6): hàng đang nằm trên tay khách thì sổ sai.
10. **Quét khi nhập, xuất, đếm:** mỗi lần quét cộng một đơn vị, quét mã thùng cộng 24. Người đếm vẫn không thấy số sổ.
11. **Mã nội bộ** cho hàng không có mã: 13 số EAN bắt đầu bằng 2, dải dành cho dùng nội bộ. Không dùng mã này trên sàn.

| Việc | Ai |
|---|---|
| Sửa hàng hóa, biến thể, mã vạch, in tem | Như sửa thực đơn chung: chủ; quản lý phụ trách mọi cửa hàng |
| Bán tại quầy, thu tiền | Chủ, quản lý, thu ngân |
| Quét khi nhập, xuất, đếm | Như lập phiếu kho |

## Tiêu chí chấp nhận
- AC1. Tạo áo 2 màu × 2 cỡ → 4 hàng hóa đúng tên, giá, mã; kho có 4 mục. Gửi lại y hệt → không đổi gì, không thêm dòng giá.
- AC2. Trùng mã với hàng khác → 409 `BARCODE_TAKEN` nêu tên hàng đang giữ. Đổi chéo mã giữa hai biến thể trong một lần lưu → được. Hai người cùng gắn một mã → đúng một người được.
- AC3. Trùng tổ hợp thuộc tính, thiếu giá trị, trùng mã trong một lần gửi → 400.
- AC4. Sửa bằng bản cũ → 409, không đổi giá. Sửa biến thể bằng đường sửa món → 409 `PART_OF_PRODUCT`.
- AC5. Tắt biến thể → ngừng bán, tồn và lịch sử còn; đơn cũ giữ tên cũ.
- AC6. Thùng 24 lon: bán 1 thùng và 2 lon → trừ 26 lon. Thùng của thùng → từ chối.
- AC7. Hàng hóa trong đơn bàn: không hiện ở bếp; hủy → về kho, không ghi hao hụt; bếp duyệt hủy → từ chối.
- AC8. Bán tại quầy: tạo, thu, giao → đơn xong, kho trừ đúng một lần dù gửi đúp từng lệnh. Có món phải nấu → 409 `NEEDS_KITCHEN`, không để lại đơn.
- AC9. Đổi tên sản phẩm → tên trong kho đổi. Kho đã có nguyên liệu cùng tên → 409, không lưu nửa chừng.
- AC10. Thủ kho lấy được bảng mã và số quy đổi, không có giá. Phục vụ, thu ngân → 403.
- AC11. Tenant khác dùng được cùng mã vạch, không thấy hàng của nhau. Số câu lệnh khi đọc thực đơn không tăng theo số hàng.

## Lạm dụng
- **Quét món rẻ, đưa món đắt; bỏ qua không quét (F-15):** phần mềm không thấy được. Màn Quầy hiện tên và giá thật lớn cho khách cùng nhìn; kiểm kê theo từng biến thể chỉ ra đúng thứ bị thiếu.
- **Đổi mã vạch sang hàng rẻ:** chỉ người sửa được giá mới đổi được mã; mọi lần đổi vào nhật ký kèm trước và sau.
- **Hạ giá, bán rồi tăng lại:** lịch sử giá theo từng biến thể.
- **Tạo đơn, giao hàng, không thu:** không giao được khi chưa thu đủ; đơn treo hiện ở "Chờ thu".
- **Partner, tenant khác, khách:** không có đường vào.

## Dữ liệu và API
V19: `menu_product`; `menu_item` thêm `goods, unit, pack_of, pack_size, product_id, variant_values, variant_position`; `menu_barcode` (duy nhất theo quán, kiểm lúc commit); `order_line.goods`; `sales_order.kind` thêm `COUNTER`. RLS ép buộc, khóa ngoại ghép.

Lưu hàng hóa thì mỗi quán đi từng lượt một (khóa theo quán, lấy trước mọi khóa khác): mã vạch kiểm lúc commit, khi đã giữ khóa nhật ký, nên hai lần lưu chồng nhau sẽ khóa chéo.

`catalog` phát sự kiện `GoodsSaved`, `stock` nghe trong cùng transaction để tạo mục kho và định lượng.

`PUT /menu/products/{id}`; `GET /menu`, `GET /stores/{s}/menu` thêm sản phẩm, mã vạch; `PUT /menu/items/{id}` nhận `goods`; `PUT /stores/{s}/counter-sales/{id}`, `PUT …/counter-sales/{id}/handed-over`; `GET /stores/{s}/stock-barcodes`.

## Dữ liệu cá nhân và pháp lý
Không thêm. Dải mã EAN bắt đầu bằng 2 dành cho dùng nội bộ theo hệ thống GS1: **chưa xác minh** với GS1 Việt Nam. Hóa đơn cho bán lẻ theo P0-14.

## Phát hành
Migration chỉ thêm; món đang có vẫn là món nấu. Lùi bản: bản cũ không hiểu đơn loại `COUNTER`, nên lùi thì phải tiến sửa.

## Câu hỏi còn mở
- ~~Quán có cần giá sỉ theo số lượng không?~~ Đã làm 25/12/2026: [CAT-10](CAT-10-gia-si-theo-so-luong.md).

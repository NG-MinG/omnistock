# PRN-3: Tùy chỉnh mẫu in

**Trạng thái:** Chủ dự án duyệt 29/12/2026, đã làm, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (migration, chữ tự do trên giấy khách cầm về) · **Người duyệt:** chủ dự án · **Nối tiếp:** [PRN-1](PRN-1-quan-ly-phieu-in.md)

## Vấn đề
Mẫu in hiện chỉ chọn được khổ giấy và bật tắt sáu dòng. Quán không đổi được thứ tự, không thêm được câu của mình ("Wifi: …", "Cảm ơn {tên khách}"), không căn giữa hay làm to một dòng.

## Phạm vi
**"Hóa đơn" ở đây là phiếu quán tự in**, không phải hóa đơn điện tử. Bản thể hiện của hóa đơn điện tử theo nhà cung cấp, thuộc đợt 2 của [EIN-1](EIN-1-quan-ly-hoa-don.md).

**Làm:** bố cục riêng cho bốn phiếu đưa khách: **Tạm tính, Thanh toán, Giao hàng, Báo giá**. Sắp thứ tự khối, thêm dòng chữ có biến, xem trước bằng dữ liệu mẫu, ba mẫu dựng sẵn.

**Không làm:**
- Phiếu nội bộ (bếp, đóng ca, thu chi, kho, trả hàng): giữ cách bật tắt hiện nay.
- HTML, CSS tự viết; kéo thả tự do theo tọa độ; ảnh ngoài logo. Giấy cuộn 58 mm dễ vỡ, và chữ lạ chạy trong trang quản trị là lỗ hổng.
- Công thức, điều kiện trong biến.

## Bố cục là một danh sách khối

| Khối | Bỏ được | Dời được |
|---|---|---|
| Logo; địa chỉ; điện thoại; tên khách; tên người in; lời cuối phiếu | Có | Có |
| Mã QR lấy hóa đơn | Không, bật tắt theo cài đặt hóa đơn của quán | Có |
| **Dòng chữ** (có biến), **đường kẻ**, **khoảng trống** | Có | Có |
| Tên quán; tên phiếu kèm số đơn và giờ; món; cộng tiền và giảm giá; đã thu, còn phải trả; người nhận (phiếu giao); hạn giữ giá (báo giá); chỗ ký; giờ in | **Không** | Có, nhưng món → cộng tiền → đã thu luôn theo thứ tự đó |
| "TẬP HUẤN", "IN THỬ", "BẢN IN LẠI", "Chưa thanh toán", "Không phải hóa đơn" | **Không** | **Không** |

Các khối không bỏ được giữ nguyên quy tắc 2, 4, 5 và 9 của PRN-1. Dòng chữ có: căn trái, giữa, phải; cỡ nhỏ, thường, to; đậm.

## Biến
Bấm **Chèn biến** thì biến vào đúng chỗ con trỏ, hiện thành một nhãn có tên tiếng Việt, xóa một lần là mất cả nhãn. Trong dữ liệu lưu dạng `{{order.number}}`.

| Nhóm | Biến | Có ở phiếu |
|---|---|---|
| Quán | Tên quán, tên cửa hàng, địa chỉ, điện thoại | Cả bốn |
| Đơn | Số đơn, bàn hoặc tên đơn, giờ mở, ngày bán | Tạm tính, Thanh toán, Giao hàng |
| Tiền | Tổng, đã thu, còn phải trả | Tạm tính, Thanh toán, Giao hàng |
| Khách | Tên khách, điểm đang có, điểm được cộng | Tạm tính, Thanh toán |
| Giao | Tên người nhận, giờ hẹn, người giao | Giao hàng |
| Báo giá | Số, tên báo giá, tên khách, tổng, giữ giá đến ngày | Báo giá |
| In | Người in, giờ in | Cả bốn |

Không có biến số điện thoại khách: phiếu bỏ quên trên bàn ai cũng đọc được. Phiếu giao vẫn có số người nhận ở khối riêng.

## Quy tắc
1. Mỗi cửa hàng một bố cục cho mỗi loại phiếu. Chưa sửa thì in như hiện nay.
2. Tiền trong biến là số máy chủ đã tính, định dạng như các dòng khác. Không cộng trừ được trong mẫu.
3. Biến không có giá trị (khách lẻ không có tên) thì **cả dòng chữ đó không in**, để không ra "Cảm ơn  !".
4. Tối đa 40 khối, trong đó 12 dòng chữ; mỗi dòng chữ 200 ký tự kể cả biến.
5. Máy chủ kiểm lại toàn bộ khi lưu: đủ khối bắt buộc, đúng thứ tự tiền, không khối lặp, biến có thật và thuộc loại phiếu đó. Sai thì từ chối, nói rõ khối nào.
6. Chữ và giá trị biến luôn in ra như chữ thường, không chạy như mã. Giá trị có chứa `{{…}}` không được thay thêm lần nữa.
7. Dòng chữ có dãy từ 8 chữ số trở lên (bỏ qua dấu cách, chấm, gạch), khác điện thoại cửa hàng: **chỉ chủ quán lưu được**. Đây là đường dễ nhất để in số tài khoản lạ lên phiếu. Các dòng chữ liền nhau được đọc nối vào nhau. Số chủ quán đã lưu thì quản lý sửa chỗ khác vẫn lưu được. Mã lỗi `LONG_NUMBER_OWNER_ONLY`.
8. Từ chối dòng chữ ghi "hóa đơn giá trị gia tăng", "hóa đơn GTGT", "hóa đơn VAT", không kể hoa thường và dấu.
9. Quyền như PRN-1: chủ quán, quản lý có việc "Sửa mẫu in". Nhật ký ghi bố cục trước và sau, trong cùng transaction.
10. Hai người cùng sửa: người lưu sau được báo và tải lại, như mẫu in hiện nay.
11. Lần in lấy bố cục đang có lúc bấm in. Phiếu in lại có thể khác hình bản đầu, nhưng tiền và dòng "BẢN IN LẠI" vẫn đúng.

## Màn hình
Ở **Phiếu in → Mẫu in**, vẫn hai ngăn:

```
┌ Loại phiếu ▾   Khổ giấy ▾ ──────┬──────────────────────┐
│ ⠿ Logo                       ✕  │      [ logo ]        │
│ ⠿ Tên quán                   🔒 │   PHỞ BÒ HAI LÚA     │
│ ⠿ Dòng chữ                   ✕  │  Wifi: hailua / 123  │
│    Cảm ơn [Tên khách], hẹn gặp  │  PHIẾU THANH TOÁN    │
│    [+ Chèn biến]  căn · cỡ · đậm│  1× Phở bò    45.000 │
│ ⠿ Món                        🔒 │  Tổng         45.000 │
│ + Thêm khối                     │  Cảm ơn Chị Hạnh…    │
│ [Lưu mẫu]  [In thử]  […]        │                      │
└─────────────────────────────────┴──────────────────────┘
```

- Kéo để dời; có thêm nút **Lên**, **Xuống** cho bàn phím và điện thoại. Bấm một dòng ở bản xem trước thì mở đúng khối đó.
- **Xem trước** đổi theo từng phím gõ, dùng đúng thành phần sẽ in thật. Chọn được dữ liệu mẫu: *Khách quen*, *Khách lẻ* (thấy dòng nào biến mất), *Tên món dài*.
- Trong "…": **Dùng mẫu có sẵn** (Gọn, Đầy đủ, Có lời cảm ơn), **Chép sang cửa hàng khác**, **Về mặc định**. Cả ba chỉ đổi bản đang sửa hoặc hỏi lại trước khi ghi đè.
- Điện thoại: hai thẻ **Sửa** và **Xem trước**.

## Tiêu chí chấp nhận
- AC1. Cửa hàng chưa sửa mẫu → bản in bốn loại phiếu giống trước khi nâng cấp, kể cả các dòng đã tắt.
- AC2. Dời khối, thêm dòng chữ, lưu → bản xem trước, In thử và phiếu in thật cùng thứ tự, cùng chữ.
- AC3. Mỗi biến ở bảng trên → in đúng giá trị của đơn đó; tiền trùng số máy chủ trả.
- AC4. Biến không có giá trị → không có dòng đó, không có `{{`, không có "undefined".
- AC5. Gọi thẳng API thiếu khối món, cộng tiền, giảm giá, đã thu hay số đơn, hoặc đảo thứ tự tiền → 400, mẫu cũ giữ nguyên.
- AC6. Biến không có thật, hoặc của phiếu khác → 400, nêu tên biến.
- AC7. Tên khách là `<img onerror=…>` hoặc `{{order.total}}` → in nguyên chữ đó.
- AC8. Quản lý lưu dòng có dãy 8 chữ số → 403; chủ quán lưu được; đúng điện thoại cửa hàng thì quản lý cũng lưu được.
- AC9. Cả năm dấu cố định vẫn in với mọi bố cục hợp lệ; tạm tính luôn có "Chưa thanh toán".
- AC10. Hai người cùng lưu → một người nhận `EDIT_CONFLICT`. Gửi trùng → một dòng nhật ký.
- AC11. Người không có việc "Sửa mẫu in" → 403. Quán khác không đọc, không sửa được.
- AC12. 40 khối, dòng chữ 200 ký tự không dấu cách, ở 58 mm → không tràn, không mất cột tiền.
- AC13. Sắp xếp, chèn biến, lưu được chỉ bằng bàn phím; axe không có lỗi.

## Ca lỗi
Mất mạng khi lưu: giữ nguyên bản đang sửa, báo chưa lưu. Rời trang khi chưa lưu: hỏi lại. Bản web cũ gửi kiểu cũ (chỉ khổ giấy và dòng tắt): vẫn nhận, không xóa bố cục đã lưu. Máy chủ mới thêm loại khối mà trang web cũ chưa biết: bỏ qua khối đó, vẫn in đủ phần tiền.

## Lạm dụng
1. **Quản lý** in số tài khoản của mình lên phiếu: quy tắc 7, và nhật ký có chữ trước, sau. Còn lách được bằng cách viết số ra chữ, hay chen dấu lạ như `/`, `:` (không gộp hai dấu này vì ngày và giờ mở cửa sẽ bị chặn nhầm); chấp nhận, vì nhật ký giữ chữ trước và sau. Chủ quán **chưa** có màn hình xem nhật ký, nên hiện chỉ tra được trong database.
2. **Quản lý** giấu giảm giá, giấu dấu in lại: các khối đó không bỏ được, kiểm ở máy chủ.
3. **Nhân viên** đưa tạm tính như đã trả tiền: "Chưa thanh toán" cố định.
4. **Quán** làm phiếu trông như hóa đơn thuế: quy tắc 8 và dòng "Không phải hóa đơn". Chỉ chặn được cách viết thường gặp.
5. **Khách** đặt tên chứa mã hoặc biến: quy tắc 6.
6. **Đại lý, quán khác:** không gọi được; RLS.

## Dữ liệu và API
- Migration mới (số kế tiếp lúc làm, hiện là V88): thêm cột `layout jsonb` cho phép trống vào `print_template`, cùng quyền sửa cột đó. Trống nghĩa là bố cục mặc định theo `paper`, `hidden`. Không sửa dữ liệu cũ. RLS và khóa ngoại ghép đã có.
- `PUT /print-templates/{kind}` nhận thêm `layout`; `GET /print-templates` trả thêm `layout` và danh sách biến, khối bắt buộc của loại đó, để trang web không giữ bản sao riêng. Thiếu `layout` (trang web cũ, phiếu nội bộ) thì bố cục đã lưu được giữ. Bố cục trùng bản mặc định thì lưu trống.
- Trình duyệt ghép biến lúc in, từ dữ liệu đơn máy chủ vừa trả, như PRN-1 đang làm.

**Phương án đã loại:** mẫu HTML tự viết (chạy mã lạ, vỡ ở 58 mm); trình soạn kéo thả theo tọa độ (phiếu dài ngắn theo số món nên tọa độ không dùng được); máy chủ dựng PDF (thêm thư viện, chậm hơn, chưa cần khi còn in qua trình duyệt).

## Dữ liệu cá nhân và pháp lý
Không thu thêm. Tên khách chỉ in khi quán tự chèn hoặc để khối tên khách. Nội dung bắt buộc của phiếu bán hàng theo luật: **chưa xác minh**, chờ kế toán.

## Phát hành
Một migration chỉ thêm cột. Lùi bản được: bản cũ bỏ qua cột mới và in mẫu mặc định. Làm hai phần: (1) máy chủ và cách in, (2) màn sửa mẫu. Mỗi phần có test, hướng dẫn 29 và `docs/kiem-thu/` cập nhật cùng lúc.

## Giả định đã chọn
- Bốn phiếu đưa khách trước, vì phiếu nội bộ không cần trang trí.
- Dòng thiếu dữ liệu thì ẩn cả dòng, không cho đặt chữ thay thế.
- Kéo thả viết bằng sự kiện con trỏ có sẵn của trình duyệt; chỉ thêm thư viện nếu thử thấy không đạt AC13.

## Câu hỏi còn mở
Không có câu nào chặn việc làm.

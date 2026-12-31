# INV-8: Nhập tồn, giá vốn và nợ nhà cung cấp đầu kỳ từ file

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (tăng tồn, ghi nợ hàng loạt; không đổi API, không migration). Phần giá vốn và nhà cung cấp thêm cùng ngày, cùng cách duyệt

## Vấn đề
Quán mới phải tạo từng nguyên liệu rồi gõ lại từng dòng vào phiếu nhập mới có số tồn. Quán bán lẻ vài trăm mặt hàng thì mất cả buổi, nên hay bỏ qua, và sổ kho âm ngay ngày đầu.

## Phạm vi
**Làm:** dán bảng hoặc chọn tệp CSV ở màn Kho; xem trước; tạo nguyên liệu chưa có; ghi tồn đầu kỳ của **cửa hàng đang chọn** bằng phiếu nhập, kèm giá vốn, hạn dùng nếu có; ở màn Nhập hàng, nhập danh sách nhà cung cấp kèm số đang nợ.

**Không làm:** nhiều đợt hạn của cùng một mặt hàng (ghi thêm ở phần Hạn dùng của Kho); khoản đã trả trước cho nhà cung cấp (ghi tay ở Điều chỉnh nợ); sửa số của mặt hàng đã có tồn; đọc thẳng `.xlsx`.

## Quy tắc
1. Cột: Tên, Đơn vị, Tồn, Nhắc khi còn dưới. Có dòng tiêu đề thì cột đứng thứ tự nào cũng được. Bắt buộc: Tên, Đơn vị, và phải có cột Tồn.
2. `kg`, `g` là hàng cân; `lít`, `l`, `ml` là hàng đong; đơn vị khác là hàng đếm, chỉ nhận số nguyên. Hàng cân và đong nhận số lẻ tới 1 g, 1 ml. `1.250` kg không rõ là 1,25 hay 1250 nên là lỗi, không đoán.
3. Tồn trống hoặc 0: chỉ tạo nguyên liệu, không ghi phiếu.
4. Mặt hàng đã có, tồn đang là 0: ghi tồn, không sửa tên, đơn vị, mức nhắc.
5. Mặt hàng đã có và tồn khác 0: **bỏ qua**, chỉ sang Kiểm kê. Nhập từ file không bao giờ cộng chồng lên số đang có.
6. Đơn vị khác với mặt hàng đã có, hoặc mặt hàng đang ngừng dùng: báo lỗi dòng đó.
7. Trùng tên trong bảng: giữ dòng đầu, bỏ dòng sau.
8. Phiếu ghi chú "Tồn đầu kỳ", tối đa 200 dòng một phiếu, 500 dòng một lần nhập. Mã phiếu và mã nguyên liệu sinh một lần, bấm lại không trùng.
9. Trước khi ghi thì hỏi lại số tồn mới nhất. Kết quả đổi so với lúc xem trước thì hiện lại, chưa ghi gì.

10. Cột **Giá vốn** không bắt buộc, là giá của **một đơn vị như trong bảng** (đồng một kg, một lon). Trống hoặc 0 là chưa biết, không phải 0 đồng. Thành tiền = giá × số lượng, làm tròn tới đồng, tối đa 1 tỷ một dòng.
11. Dòng có giá và dòng chưa có giá nằm ở **hai phiếu**, vì phiếu chỉ ghi giá được khi đủ mọi dòng. Phiếu có giá được ghi giá như hàng trả ngay: có giá vốn, **không sinh nợ**. Phiếu chưa có giá nằm ở "chờ ghi giá" như phiếu nhập tay.
12. Nhà cung cấp: cột Tên, Số điện thoại, Còn nợ. Bắt buộc có Tên. Nợ thành khoản **Điều chỉnh** của cửa hàng đang chọn, ghi chú "Nợ cũ chuyển sang". Chỉ chủ quán nhập được dòng có nợ; quản lý nhập được danh sách.
13. Nhà cung cấp đã có tên trong quán: **bỏ qua cả dòng**, kể cả nợ, nên nhập lại bảng không cộng nợ hai lần.

14. Cột **Hạn dùng** không bắt buộc, viết ngày trước tháng sau (`31/03/2027`, `31/3/27`), hoặc `2027-03-31`. Ngày không có thật, năm ngoài 2000–2100 là lỗi. Bản xem trước hiện lại ngày để đối chiếu. Mặt hàng mới có hạn thì tự bật **Theo dõi hạn dùng**; mặt hàng đã có mà chưa bật thì báo lỗi dòng, không lặng lẽ bỏ ngày. Cách tính số còn của đợt theo [INV-4](INV-4-han-dung.md).

## Tiêu chí chấp nhận
- AC1. Bảng có tiêu đề đảo cột, không tiêu đề, có kg, lít, cái → đúng số theo đơn vị nhỏ nhất.
- AC2. Số âm, chữ, số lẻ ở hàng đếm, thiếu tên, thiếu đơn vị → lỗi đúng dòng, dòng khác vẫn thêm được.
- AC3. Mặt hàng đang có tồn → bỏ qua, tồn giữ nguyên. Mặt hàng tồn 0 → có tồn mới.
- AC4. Mất mạng sau khi tạo nguyên liệu, trước khi có phiếu → bấm lại thì đủ, không trùng; nhập lại cả bảng thì mọi dòng bị bỏ qua.
- AC5. Người khác vừa ghi tồn lúc đang xem trước → không cộng chồng.
- AC6. Chỉ chủ quán, quản lý có nút này; thủ kho, bếp và quản lý chỉ một chi nhánh tạo nguyên liệu bằng API đều bị chặn (`StockIT`).
- AC7. Thẻ kho và danh sách phiếu ghi rõ người nhập, ghi chú "Tồn đầu kỳ".
- AC8. 12,5 kg giá 250.000 một kg → thành tiền 3.125.000, giá vốn 250 đ/g, không nhà cung cấp nào nợ thêm. Dòng không có giá → phiếu riêng, chờ ghi giá.
- AC9. Phiếu đã ghi mà đứt mạng lúc ghi giá → bấm lại thì một phiếu, một bản giá.
- AC10. Nhập 3 nhà cung cấp, một người còn nợ → đúng nợ; nhập lại → bỏ qua hết, nợ không đổi. Quản lý nhập dòng có nợ → lỗi dòng đó.

- AC11. Hàng mới có hạn → danh sách hạn dùng có một đợt đúng ngày, đủ số. `12/25/2027`, `29/02/2027` → lỗi dòng đó. Hàng cũ chưa bật theo dõi hạn → lỗi dòng đó.

## Lạm dụng
- **Khai giá vốn cao để che lãi, thấp để khoe lãi:** chỉ chủ quán, quản lý nhập; bản giá có người ghi, có nhật ký; ghi lại được bản đúng.
- **Khai nợ khống cho người quen:** chỉ chủ quán ghi nợ cũ, có nhật ký, không xóa được.
- **Khai tồn đầu kỳ khống để che hàng mất:** không ghi được lên mặt hàng đang có tồn; phiếu nhập có người lập, giờ, ghi chú và nhật ký như phiếu nhập tay. Lập phiếu nhập tay vốn đã làm được việc này nên không mở thêm quyền.
- **Tệp độc:** đọc chữ trên máy người dùng, không gửi tệp, không chạy công thức.

## Còn hở
Hai người cùng bấm ghi trong cùng một giây, hoặc một người ghi tay đúng lúc người kia đứt mạng chờ bấm lại, thì vẫn có thể cộng hai lần, vì phiếu nhập không so với tồn cũ. Kiểm kê sửa được, và cả hai phiếu đều còn đó.

## Dữ liệu cá nhân và pháp lý
Số điện thoại nhà cung cấp như ở INV-5: không vào nhật ký. Giá vốn chỉ dùng ước tính lãi gộp; giá trị hàng tồn đầu kỳ cho sổ kế toán: **chưa xác minh**, chờ kế toán.

## Phát hành
Chỉ thay web. Lùi lại không ảnh hưởng số đã nhập.

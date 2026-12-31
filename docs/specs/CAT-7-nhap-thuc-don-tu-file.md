# CAT-7: Nhập thực đơn từ file

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (đặt giá hàng loạt; không đổi API, không migration)

## Vấn đề
Quán có 80 đến 200 món phải gõ từng món mới bắt đầu bán được. Chủ quán hoặc đại lý thường đã có sẵn danh sách trong Excel.

## Phạm vi
**Làm:** dán ô chép từ Excel, Google Sheets, hoặc chọn tệp CSV; xem trước; thêm nhóm, món, hàng hóa.

**Không làm:** đọc thẳng tệp `.xlsx` (cần thêm thư viện lớn; dán ô là đủ); tùy chọn, combo, hàng nhiều cỡ màu, ảnh; **đổi giá món đã có**; tồn đầu kỳ, nợ đầu kỳ, khách.

## Quy tắc
1. Cột: Nhóm, Tên, Giá, Mô tả, Đơn vị, Mã vạch, Kiểu bán, Giá sỉ, Bảo hành. Có dòng tiêu đề thì theo tên cột, thứ tự nào cũng được; không có thì theo đúng thứ tự trên. Bắt buộc: Nhóm, Tên, Giá.
2. Ô Nhóm trống thì lấy nhóm của dòng trên, vì Excel hay gộp ô.
3. Có Đơn vị thì là hàng hóa, theo dõi tồn. Quán ăn có Mã vạch, Giá sỉ hay Bảo hành mà thiếu Đơn vị là lỗi; ngành bán lẻ thì hiểu là "cái".
   - **Kiểu bán:** trống là bán bình thường; `dịch vụ` là không có tồn, thiếu Đơn vị thì là "lần"; `cân` thì Giá là giá một kg, m hoặc lít theo Đơn vị, thiếu thì là kg. Chữ khác là lỗi.
   - **Giá sỉ:** viết `10: 45000; 50: 42000`, tối đa 5 mức, số lượng tăng dần, giá giảm dần và thấp hơn Giá. Không dùng với hàng cân.
   - **Bảo hành:** số tháng 0–120; có số là phải ghi serial khi bán. Không dùng với dịch vụ, hàng cân.
4. Giá là số nguyên đồng: nhận `45000`, `45.000`, `45,000`, `45.000đ`, `45k`. Số lẻ, số âm, chữ là lỗi. Không tự đoán `45` là 45.000; giá dưới 1.000 đồng thì nhắc xem lại.
5. Mã vạch bị Excel đổi thành dạng `8,93E+12` là lỗi, có hướng dẫn sửa.
6. Món trùng tên với món đã có, hoặc với dòng trên trong file, thì **bỏ qua**, không đổi giá. So không phân biệt hoa thường, khoảng trắng thừa, kiểu gõ dấu.
7. Luôn xem trước: bao nhiêu món mới, nhóm mới, bỏ qua, lỗi. Dòng lỗi nêu số dòng và lý do, không được thêm; các dòng đúng vẫn thêm được.
8. Tối đa 500 dòng một lần.
9. Mỗi món thêm qua đúng API thêm món: máy chủ kiểm quyền và dữ liệu, ghi nhật ký, lịch sử giá. Đứt giữa chừng thì giữ phần đã thêm, bấm lại để làm tiếp; tải lại trang rồi nhập lại cũng không sinh món trùng.

## Tiêu chí chấp nhận
- AC1. Dán bảng có tiêu đề, cột đảo thứ tự; dán không tiêu đề; tệp CSV dấu phẩy, dấu chấm phẩy, có ô xuống dòng trong ngoặc kép → đọc đúng.
- AC2. Các cách viết giá ở quy tắc 4 → đúng số; viết sai → lỗi đúng dòng.
- AC3. Món đã có, món lặp trong file → bỏ qua, giá cũ giữ nguyên.
- AC4. Tệp không phải UTF-8, tệp Excel, tệp trống, quá 500 dòng, thiếu cột → báo rõ cách sửa, không thêm gì.
- AC5. Mất mạng giữa chừng → bấm lại thì đủ món, không trùng.
- AC6. Tên có thẻ HTML hiện như chữ thường.
- AC7. Thu ngân, phục vụ không có nút; gọi API thêm món bị từ chối (đã có ở `MenuIT`).
- AC8. Tệp mẫu tải về rồi nhập lại → không lỗi dòng nào.
- AC9. Dòng dịch vụ, bán cân, giá sỉ, bảo hành → món lưu đúng loại; các ô không khớp nhau → lỗi đúng dòng, không tự bỏ ô nào.

## Lạm dụng
- **Đổi giá hàng loạt lén:** không đổi được món đã có.
- **Tệp độc:** chỉ đọc chữ trên máy người dùng, không gửi tệp lên, không chạy công thức.
- **Quản lý thêm món giá 0:** như thêm tay, có lịch sử giá và nhật ký từng món.

## Dữ liệu cá nhân và pháp lý
Không có.

## Phát hành
Chỉ thay web. Lùi lại không ảnh hưởng món đã nhập.

## Câu hỏi còn mở
Không còn. Tồn đầu kỳ đã tách ra [INV-8](INV-8-ton-dau-ky-tu-file.md).

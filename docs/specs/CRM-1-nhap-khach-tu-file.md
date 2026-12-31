# CRM-1, TEN-5: Nhập khách và nợ cũ từ file

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (dữ liệu cá nhân, ghi nợ hàng loạt; không đổi API, không migration)

## Vấn đề
Quán chuyển từ sổ tay hoặc phần mềm cũ có vài trăm khách quen và khoản nợ đang dở. Gõ lại từng người thì mất cả buổi, bỏ qua thì ngày đầu không biết ai nợ.

## Phạm vi
**Làm:** dán bảng hoặc chọn tệp CSV ở màn Khách hàng; xem trước; tạo khách; ghi nợ cũ thành khoản điều chỉnh có ghi chú.

**Không làm:** sửa khách đã có; nhập điểm, hạng; nhập đồng ý nhận quảng cáo; ngày của từng khoản nợ cũ; đọc thẳng `.xlsx`.

## Quy tắc
1. Cột: Tên, Số điện thoại, Đang nợ, Được nợ tối đa. Có dòng tiêu đề thì cột đứng thứ tự nào cũng được. Bắt buộc Tên và Số điện thoại.
2. Số điện thoại là thứ nhận ra khách. Thiếu hoặc sai thì dòng đó lỗi; trùng trong bảng thì giữ dòng đầu.
3. Số đã có khách dùng: **bỏ qua cả dòng**, kể cả nợ. Nhập lại một bảng không bao giờ cộng nợ hai lần.
4. Nợ cũ chỉ **chủ quán** ghi được, như điều chỉnh nợ ([PAY-5](PAY-5-khach-no.md)). Quản lý dán bảng có nợ thì các dòng đó là lỗi.
5. Số tiền là số nguyên từ 0 tới 1 tỷ đồng, chấp nhận dấu chấm, phẩy hàng nghìn. Kiểu khác là lỗi, không đoán.
6. Mọi khách nhập từ file **không** nhận quảng cáo: quán phải hỏi từng người. Hạn trả mặc định 30 ngày, tính từ ngày nhập.
7. Tối đa 500 dòng một lần. Mã sinh một lần, bấm lại không trùng.

## Tiêu chí chấp nhận
- AC1. Bảng có tiêu đề đảo cột, không tiêu đề, số có `+84`, dấu cách, mất số 0 đầu do Excel → đọc đúng.
- AC2. Thiếu tên, thiếu hoặc sai số, số tiền âm, lẻ, có chữ → lỗi đúng dòng, dòng khác vẫn thêm.
- AC3. Đứt mạng giữa chừng → bấm lại thì đủ khách, đủ nợ, không trùng.
- AC4. Nhập lại cả bảng → mọi dòng bị bỏ qua, nợ giữ nguyên.
- AC5. Quản lý dán bảng có nợ → các dòng có nợ báo lỗi, không gọi API ghi nợ.
- AC6. Sổ nợ của khách ghi "Nợ cũ chuyển sang" và người ghi.

## Lạm dụng
- **Khai nợ khống cho khách:** chỉ chủ quán ghi được, từng khoản có nhật ký, vẫn như điều chỉnh tay.
- **Nhập danh sách số mua ngoài để nhắn quảng cáo:** không có đường nhập kèm đồng ý.
- **Tệp độc:** đọc trên máy người dùng, không gửi tệp, không chạy công thức.

## Còn hở
Khách tạo xong mà mất mạng trước khi ghi nợ, rồi người dùng đóng phiếu thay vì bấm lại: lần nhập sau bỏ qua khách đó, nợ cũ phải điều chỉnh tay. Phiếu báo rõ còn dở và hỏi trước khi đóng.

## Dữ liệu cá nhân và pháp lý
Tên, số điện thoại, như [CRM-1](PAY-5-khach-no.md). Quán chịu trách nhiệm đã được phép giữ số của khách. Thông báo cho khách khi chuyển hệ thống: **chưa xác minh**, chờ luật sư.

## Phát hành
Chỉ thay web.

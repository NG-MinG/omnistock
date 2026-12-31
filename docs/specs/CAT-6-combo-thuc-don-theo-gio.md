# CAT-6: Combo, thực đơn theo giờ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (giá, kho, migration)

## Vấn đề
Quán bán "Combo trưa: cơm gà + nước" phải tạo món rời, tự ghi nguyên liệu lại từ đầu, và khi hết nước vẫn bán combo. Món sáng vẫn hiện trên QR lúc tối, khách gọi rồi bị từ chối.

## Phạm vi
**Làm:** combo gồm các món cố định, giá riêng; giờ bán theo nhóm món.

**Không làm:**
- Khách đổi món trong combo có tự trừ kho theo món đã đổi. Muốn cho chọn thì gắn nhóm tùy chọn vào combo, nguyên liệu khai ở tùy chọn.
- Giá theo giờ (đã làm ở [CAT-8](CAT-8-gia-theo-lich.md)), giờ bán riêng từng cửa hàng, nhiều khung giờ trong ngày cho một nhóm.
- Báo cáo đếm món nằm trong combo: báo cáo đếm combo.

## Quy tắc combo
1. Combo là một món có thêm danh sách 1–10 món bên trong, mỗi món 1–20 phần, cộng lại ít nhất 2 phần. Giá combo do quán đặt, không tự cộng.
2. Món bên trong là món nấu hoặc hàng hóa lẻ. Không phải combo khác, không phải thùng, không có nhóm tùy chọn **bắt buộc** lúc lưu combo.
3. Một món bên trong hết hoặc ngừng bán ở cửa hàng nào thì combo hết ở cửa hàng đó. Bấm "còn hàng" ở combo không có tác dụng.
4. Bán combo trừ kho bằng định lượng của combo (nếu có, như hộp đựng) cộng định lượng từng món bên trong. Hủy, trả hàng dựa vào dòng sổ lúc bán nên không đổi.
5. Đơn chụp lại tên các món bên trong lúc gọi; sửa combo sau đó không đổi đơn cũ. Bếp, phiếu, khách đều thấy các món đó.
6. Hủy, tặng, tách bill tính theo cả combo, không theo món bên trong.
7. Combo toàn hàng hóa thì không qua bếp và bán được ở quầy.
8. Giá vốn combo gồm cả chi phí nhỏ của từng món bên trong.

## Quy tắc giờ bán
9. Nhóm món không đặt giờ thì bán cả ngày. Đặt giờ gồm các thứ trong tuần, từ giờ, đến giờ; giờ Việt Nam. Từ 22:00 đến 02:00 là qua đêm, tính theo ngày bắt đầu. Đúng giờ kết thúc là hết bán.
10. **Khách quét QR** ngoài giờ vẫn thấy món nhưng không gọi được, có ghi giờ bán. Máy chủ kiểm lại lúc gửi.
11. **Nhân viên** vẫn bán được ngoài giờ, màn gọi món có ghi. Khách gọi 09:59, nhân viên nhận 10:02 thì vẫn được.
12. Combo theo giờ của nhóm chứa combo, không theo nhóm của món bên trong.

## Quyền
Như sửa thực đơn ở [CAT-2](CAT-2-thuc-don.md): chủ, hoặc quản lý phụ trách mọi cửa hàng.

## Tiêu chí chấp nhận
- AC1. Tạo combo 1 cơm + 2 nước giá 75.000; bán 2 combo → thu 150.000; kho trừ đúng nguyên liệu 2 cơm, 4 nước.
- AC2. Hủy combo chưa nấu → kho trả đủ; đã nấu → ghi hỏng đủ. Sửa combo giữa lúc bán và lúc hủy không đổi số trả lại.
- AC3. Hết nước ở cửa hàng 1 → combo hết ở cửa hàng 1, gửi đơn bị từ chối; cửa hàng 2 vẫn bán. Có lại → bán lại. Ngừng bán món bên trong → combo hết.
- AC4. Combo trong combo, thùng, chính nó, món có tùy chọn bắt buộc, món của tenant khác, trùng món, 1 phần, 0 phần → từ chối. Hai người cùng lúc biến A thành combo chứa B và B thành combo chứa A → chỉ một bên được.
- AC5. Sửa combo, đơn cũ giữ tên các món lúc gọi. Tách bill một phần combo vẫn giữ.
- AC6. Combo toàn hàng hóa bán được ở quầy; combo có món nấu thì không.
- AC7. Lãi gộp của combo gồm giá vốn và chi phí nhỏ của món bên trong.
- AC8. Khách gọi trong giờ được, ngoài giờ bị từ chối có nêu giờ; nhân viên gọi được cả hai; lượt chờ nhận sau giờ vẫn được.
- AC9. Khung giờ qua đêm, ranh giới đầu và cuối, thứ trong tuần đúng.
- AC10. Giờ sai dạng, từ bằng đến, không chọn ngày nào → 400.
- AC11. Mọi thay đổi có nhật ký; đọc thực đơn dùng số câu lệnh không đổi theo số combo.

## Lạm dụng
- **Bán món rời nhưng gõ combo để lấy chênh:** số combo và món rời đều vào báo cáo; kho trừ như nhau nên không giấu được hàng. Quán nên xem combo tăng lạ.
- **Hạ giá combo rồi tăng lại:** lịch sử giá và nhật ký như món thường.
- **Khách sửa giờ điện thoại:** máy chủ quyết theo giờ của nó.
- Tenant khác: RLS, khóa ngoại ghép.

## Dữ liệu và API
V25: bảng `menu_item_part`; cột `serve_from`, `serve_to`, `serve_days` ở `menu_category`; cột `parts` (tên các món lúc gọi) ở `order_line`. Không có endpoint mới: `PUT /menu/items/{id}` thêm `parts`, `PUT /menu/categories/{id}` thêm `hours`.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. ⚖️ Combo gồm món khác thuế suất ghi hóa đơn thế nào: **chưa xác minh**, hỏi cùng L5.

## Phát hành
Chỉ thêm cột có mặc định và bảng mới. Quán không dùng thì không đổi gì.

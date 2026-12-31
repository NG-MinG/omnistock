# CRM-5: Voucher theo món, theo kênh

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, hoàn tiền, migration)

## Vấn đề
Voucher hiện giảm trên cả bill ([CRM-2](CRM-2-diem-hang-voucher.md), [CRM-4](CRM-4-voucher-co-dieu-kien.md)). Cửa hàng muốn "giảm 30% đồ mùa đông" hay "mã riêng cho khách nhắn Zalo" thì phải dặn miệng, và hàng không định giảm vẫn bị giảm.

## Phạm vi
**Làm:** khi tạo voucher chọn thêm món được giảm và kênh được dùng. Không chọn gì thì như cũ.

**Không làm:** mua món này tặng món kia · đơn của sàn (vẫn không nhận voucher, CRM-2 quy tắc 22) · khách tự nhập mã trên web.

## Quy tắc
1. Món: để trống là mọi món, hoặc chọn từ 1 tới 500 món. Mỗi cỡ, mỗi màu là một món. Chọn **cả nhóm** thì món thêm vào nhóm sau này cũng được giảm, món chuyển khỏi nhóm thì thôi (thêm 28/12/2026). Muốn cố định thì tách nhóm thành từng món trước khi tạo.
2. Có chọn món thì phần trăm, số tiền giảm chỉ tính trên tiền của các món đó, sau khi bỏ món tặng, và không giảm quá số tiền ấy.
3. **Đơn tối thiểu vẫn xét trên cả bill**, để dùng được kiểu "đơn từ 300.000, giảm 50% khăn".
4. Bill không có món nào được giảm thì từ chối ngay lúc nhập mã. Hủy hay tặng hết các món đó sau khi áp thì voucher giảm 0 đồng, đóng bill thì trả lại lượt, như CRM-2 quy tắc 18.
5. Danh sách món, gồm các món đang có của nhóm, chụp vào khoản giảm của bill lúc áp mã. Thực đơn đổi sau đó không đổi bill.
6. **Trả hàng, hoa hồng:** khoản giảm của voucher chỉ chia cho các món được giảm; khoản giảm bằng điểm chia cho mọi món theo số còn lại. Tổng các phần luôn đúng bằng số khách đã trả.
7. Kênh: để trống là mọi kênh nhận voucher, hoặc chọn trong Tại quán, Web, Zalo, Facebook. Đơn khách quét QR là đơn Tại quán.
8. Thứ tự báo lỗi: mã, ngày, cửa hàng, **kênh**, giờ, đơn tối thiểu, **món**, khách, số lượt.
9. Điều kiện không sửa được sau khi tạo. Nhật ký lúc tạo ghi đủ.

## Quyền
Như CRM-2: chỉ chủ quán tạo; quản lý xem và dừng.

## Tiêu chí chấp nhận
- AC1. Voucher 50% áo: bill 1 áo 100.000 và 1 phở 50.000 → giảm 50.000. Bill chỉ có phở → `VOUCHER_NO_ITEM`, không mất lượt.
- AC2. Giảm 150.000 cho áo, bill 1 áo 100.000 và 2 phở → giảm 100.000.
- AC3. Đơn tối thiểu 140.000 xét trên cả bill: 1 áo và 1 phở → được.
- AC4. Trả áo → hoàn 50.000; trả phở → hoàn 50.000. Dùng thêm 20.000 điểm → hai phần cộng lại đúng số đã trả.
- AC5. Tặng áo sau khi áp → voucher giảm 0; đóng bill → lượt trả lại.
- AC6. Voucher kênh Zalo nhập ở đơn tại quán → `VOUCHER_WRONG_CHANNEL`; ở đơn Zalo → được.
- AC7. Món của quán khác, món không có → 404. Kênh là sàn hoặc QR, quá 500 món → 400.
- AC8. Gửi thiếu trường mới → voucher như cũ; voucher tạo trước khi nâng cấp dùng như cũ. Gửi lại khác món hoặc kênh → `VOUCHER_FIXED`.
- AC9. Dữ liệu ngẫu nhiên: các phần chia không âm, cộng lại đúng bằng số đã trả, món ngoài voucher không gánh khoản voucher.
- AC10. Role ứng dụng không sửa, không xóa được danh sách món.
- AC12. Voucher giảm nhóm Đồ uống: món thêm vào nhóm sau khi tạo voucher vẫn được giảm; thêm món sau khi áp thì bill giữ nguyên, gửi lại mã vẫn được. Nhóm không có → 404. Role ứng dụng không xóa được danh sách nhóm.
- AC11. Hoa hồng dịch vụ tính trên số khách thực trả cho dịch vụ đó, theo quy tắc 6.

## Lạm dụng
- **Mua món giảm sâu rồi trả món khác để lấy tiền chênh:** quy tắc 6 chặn, mỗi món chỉ hoàn đúng số đã trả cho nó.
- **Mua thêm cho đủ đơn tối thiểu, xong trả lại món mua thêm:** khách giữ được món giảm giá. Trả hàng phải có người duyệt, người duyệt thấy bill gốc. Chấp nhận, như CRM-2 với đơn tối thiểu.
- **Thu ngân ghi đơn tại quán thành đơn Zalo để dùng mã của Zalo:** kênh nằm ở báo cáo theo người và ở danh sách lượt dùng. Voucher có tổng lượt và trần tiền.
- **Khách, đại lý, quán khác:** không có đường vào; bảng mới có RLS, khóa ngoại ghép.

## Dữ liệu và API
V70: bảng `voucher_item`, không có dòng nào là mọi món; `voucher.channels`, trống là mọi kênh; `order_discount.item_ids`. V81: `voucher_category`; `order_discount.item_ids` bỏ trần 500 vì chụp cả nhóm. `PUT /vouchers/{id}` nhận thêm `itemIds`, `categoryIds`, `channels`, đều có thể bỏ trống.

⚖️ Thông báo khuyến mại theo mặt hàng: **chưa xác minh**, hỏi cùng CRM-2.

## Phát hành
Chỉ thêm cột có mặc định và một bảng. Lùi về bản cũ thì **voucher theo món thành giảm cả bill**: dừng chúng, và đóng hết bill đang dùng chúng, trước khi lùi.

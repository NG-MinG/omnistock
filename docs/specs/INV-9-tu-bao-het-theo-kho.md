# INV-9: Khách không gọi được món đã hết theo kho

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người review · **Mức rủi ro:** Vàng (đổi món khách được gọi; không đổi tiền, quyền hay sổ kho)

## Vấn đề
Hết thịt bò lúc 19:00, bếp quên báo hết, khách vẫn quét QR gọi phở. Nhân viên phải ra xin lỗi rồi hủy món. Kho đã biết là hết mà trang khách không biết.

## Phạm vi
**Làm:** một công tắc ở Thiết lập, theo quán hoặc từng cửa hàng, **mặc định tắt**. Bật thì món không đủ nguyên liệu cho một phần sẽ hiện "hết" với khách quét QR và khách web; nhân viên thấy nhãn nhưng vẫn bán được.

**Không làm:** chặn nhân viên bán · tự đổi trạng thái báo hết tay · đếm còn bao nhiêu phần trên trang khách · báo số lượng lên sàn.

## Quy tắc
1. Món hết theo kho khi có một nguyên liệu trong định lượng mà **tồn trừ số đang giữ cho đơn web** ít hơn lượng cần cho một phần.
2. Chỉ xét nguyên liệu đã từng nhập, đếm hoặc nhận chuyển ở cửa hàng đó. Thứ chưa từng ghi sổ (muối, hành) thì không ai biết còn hay hết, nên bỏ qua.
3. Tùy chọn có định lượng cũng theo quy tắc này. Nhóm bắt buộc không còn đủ tùy chọn thì món hết; món trong combo hết thì combo hết.
4. Tính lúc đọc thực đơn và lúc nhận món, không lưu thành cờ. Nhập hàng xong là món tự có lại.
5. **Nhân viên vẫn bán được**, kể cả khi nhận lượt khách đã gửi: nồi nước còn hay hết thì người ở quán biết rõ hơn sổ.
6. Báo hết tay vẫn đứng riêng. Hàng về không tự bật lại món nhân viên đã báo hết.
7. Hai khách gửi cùng lúc phần cuối thì cả hai cùng được nhận; bếp báo như hiện nay. Không khóa kho khi khách tại bàn gọi.

## Tiêu chí chấp nhận
- AC1. Mặc định tắt: tồn âm khách vẫn gọi được.
- AC2. Bật, tồn đủ một phần → gọi được; thiếu → trang khách báo hết, gửi bị từ chối `ITEMS_UNAVAILABLE`, bếp không nhận gì. Nhập thêm → gọi lại được ngay.
- AC3. Nhân viên gọi món đó vẫn thành công và thấy nhãn.
- AC4. Nguyên liệu chưa từng ghi sổ không làm món hết, dù tồn đã âm vì bán.
- AC5. Tùy chọn thiếu nguyên liệu: chỉ tùy chọn đó hết. Combo chứa món thiếu: combo hết.
- AC6. Số đang giữ cho đơn web tính là không còn.
- AC7. Cửa hàng khác không bị ảnh hưởng. Đọc thực đơn thêm số câu lệnh cố định, không theo số món.

## Lạm dụng
- **Nhân viên muốn khách không gọi QR được** để bán ngoài sổ: xuất kho phải có người duyệt, có tên và lý do; báo hết tay đã có từ trước, có nhật ký.
- **Khách dò tồn kho:** chỉ biết còn hay hết, không thấy số.
- **Tenant khác:** RLS.

## Dữ liệu và API
Không có bảng mới. V53 thêm một chỉ mục cho quy tắc 2. `GET /stores/{id}/menu` thêm `shortOfStock` ở món và tùy chọn. Mức `SOLD_OUT_BY_STOCK`, nhóm Kho.

`catalog` không được đọc bảng của `stock`, nên `catalog` khai báo `Shortages`, `stock` trả lời.

## Phát hành
Mặc định tắt nên không đổi gì. Lùi lại: tắt công tắc.

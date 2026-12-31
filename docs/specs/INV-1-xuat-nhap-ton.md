# INV-1, INV-3: Xuất, nhập, kiểm kê kho và định lượng

**Trạng thái:** Đã duyệt theo ủy quyền của chủ dự án 23/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Quán không biết nguyên liệu đi đâu: bán hết, hỏng, hay bị lấy. Ghi sổ tay thì quên, và người giữ kho biết trước số sổ nên khai kiểm kê cho khớp.

## Phạm vi
**Làm:** danh sách nguyên liệu; định lượng cho món và tùy chọn; tự xuất kho khi gửi bếp; trả hoặc ghi hao hụt khi hủy món; phiếu nhập, xuất, kiểm kê; duyệt phiếu; thẻ kho; bảng xuất theo ngày.

**Chưa làm:** hạn dùng (làm ở [INV-4](INV-4-han-dung.md)); giữ hàng cho đơn online (INV-2); chuyển kho giữa cửa hàng (làm ở [INV-7](INV-7-chuyen-kho.md)); tự báo hết món khi hết nguyên liệu (làm ở [INV-9](INV-9-tu-bao-het-theo-kho.md)); cảnh báo tự động theo người (đã có bảng so ở [INV-6](INV-6-hao-hut-theo-nguoi.md)).

## Quy tắc
1. **Đơn vị nhỏ nhất, số nguyên.** Thịt tính bằng `g`, nước mắm bằng `ml`, bia bằng `lon`. Màn hình cho nhập kg, lít rồi đổi ra. Đơn vị không sửa được sau khi tạo, vì sẽ làm sai mọi số cũ.
2. **Sổ kho chỉ ghi thêm.** Tồn = tổng các dòng sổ; database không cho role ứng dụng sửa, xóa dòng.
3. **Gửi bếp thì xuất kho**, theo định lượng lúc đó, trong cùng transaction. Món chưa có định lượng thì không trừ. Đổi định lượng không tính lại quá khứ.
4. **Kho không bao giờ chặn bán.** Tồn được âm và hiện ra để kiểm lại.
5. **Hủy món:** chưa nấu thì trả lại đúng lượng đã trừ; đã nấu thì chuyển từ "bán" sang "hủy, hỏng". Tách phần, tách bill, gộp bàn không làm sai số này.
6. **Phiếu nhập** có hiệu lực ngay. **Phiếu xuất và kiểm kê** của người không phải chủ quán phải chờ người khác duyệt; người lập không tự duyệt. Phiếu của chủ quán có hiệu lực ngay.
7. **Đếm mù:** chỉ chủ quán và quản lý thấy số tồn, thẻ kho, chênh lệch. Kho và bếp chỉ thấy "còn, sắp hết, hết"; API cũng không trả số.
8. **Kiểm kê** chụp số sổ lúc gửi phiếu. Khi duyệt chỉ cộng phần **chênh lệch**, nên hàng bán trong lúc chờ duyệt không bị mất. Đếm tới đâu gửi tới đó để khớp lúc đếm.
9. Hai phiếu kiểm kê cùng một nguyên liệu: phiếu sau bị từ chối duyệt nếu đã có lần kiểm kê được duyệt sau khi nó được gửi; phải đếm lại.
10. **Phiếu xuất kèm được một ảnh** (thêm 23/12/2026). Hỏng, hết hạn, đổ vỡ mà không có ảnh thì vẫn gửi được, nhưng người duyệt thấy rõ là không có ảnh. Không bắt buộc, vì điện thoại hỏng thì hàng hỏng vẫn phải ghi.
    - Chỉ người xem được phiếu mới xem được ảnh, qua đường có đăng nhập. Ảnh này có thể chụp cả người và gian bếp nên không dùng đường công khai của [CAT-4](CAT-4-anh-mon-nguyen-lieu.md).
    - Một ảnh chỉ dùng cho một phiếu, trừ khi phiếu trước bị từ chối. Gửi phiếu rồi thì không đổi, không gỡ được ảnh.
    - Dung lượng, cách vẽ lại ảnh như CAT-4. Mỗi quán tối đa 200 ảnh loại này trong 24 giờ, tính riêng với ảnh món.
11. Sai phiếu thì lập phiếu khác, không sửa. Phiếu, duyệt, đổi định lượng đều có nhật ký.

| Việc | Chủ quán | Quản lý | Kho | Bếp | Thu ngân, phục vụ |
|---|---|---|---|---|---|
| Nguyên liệu, định lượng | Có | Khi phụ trách mọi cửa hàng | | | |
| Số tồn, thẻ kho, bảng xuất, duyệt | Có | Có | | | |
| Nhập, kiểm kê | Có | Có | Có | | |
| Xuất | Có | Có | Có | Có | |

**Lý do xuất:** hỏng, hết hạn, đổ vỡ, mất → "hủy, hỏng, mất"; dùng nội bộ → "dùng nội bộ"; khác thì phải ghi rõ.

## Tiêu chí chấp nhận
- AC1. Tô phở 100 g bò, tùy chọn "thêm bò" 50 g; gửi 2 tô có thêm bò → trừ 300 g. Gửi lại lượt đó → vẫn 300 g.
- AC2. Hủy 1 phần chưa nấu của dòng 3 phần → trả đúng 1 phần, kể cả khi định lượng vừa đổi và món đã sang bill khác.
- AC3. Hủy món đã nấu → tồn không đổi, bảng xuất chuyển lượng đó sang "hủy, hỏng".
- AC4. Hết nguyên liệu vẫn gửi bếp được, tồn âm.
- AC5. Kho lập phiếu xuất → tồn chưa đổi; người lập không duyệt được; quản lý duyệt hai lần → trừ một lần; từ chối → không trừ.
- AC6. Chủ quán xuất, ai có quyền nhập → có hiệu lực ngay. Gửi lại cùng mã → một lần; khác nội dung → từ chối.
- AC7. Kho và bếp không nhận được số tồn hay số sổ từ bất kỳ API nào.
- AC8. Kiểm kê: sổ 1.000, đếm 900, bán thêm 100 trong lúc chờ → sau duyệt còn 800.
- AC9. Hai phiếu kiểm kê chồng nhau → chỉ một phiếu được duyệt.
- AC10. 45 bước ngẫu nhiên: tồn luôn bằng tổng sổ và bằng số tính riêng trong test.
- AC11. Hai lượt gọi cùng lúc trừ cùng nguyên liệu → trừ đủ cả hai.
- AC12. Không sửa, xóa được sổ; tenant khác, cửa hàng khác, thiếu quyền đều bị chặn.
- AC13. Danh sách kho và phiếu không tăng số câu lệnh theo số dòng.
- AC14. Đổi đơn vị, trùng tên, số lượng sai → bị từ chối.
- AC15. Bếp gửi phiếu hỏng kèm ảnh → người duyệt xem được cả hai cỡ; nhân viên khác, cửa hàng khác, quán khác → 403 hoặc 404; đường ảnh công khai → 404.
- AC16. Dùng lại đúng ảnh đó cho phiếu thứ hai → 409, kể cả khi hai phiếu gửi cùng lúc. Phiếu đầu bị từ chối → dùng lại được.
- AC17. Gắn ảnh món hay ảnh của quán khác vào phiếu, gắn ảnh vào phiếu nhập hoặc kiểm kê, đổi ảnh của phiếu đã gửi → bị từ chối.

## Lạm dụng
- **Lấy hàng rồi khai hỏng (F-12):** người khác duyệt, lý do bắt buộc, bảng xuất tách riêng, ảnh kèm phiếu. Dùng lại ảnh cũ thì bị chặn nếu đúng tệp đó; cắt hay chụp lại màn hình thì máy không biết, người duyệt phải nhìn. Trên điện thoại, nút ảnh mở thẳng máy ảnh.
- **Khai kiểm kê cho khớp:** đếm mù; người duyệt thấy chênh lệch.
- **Hạ định lượng để che phần lấy:** chỉ chủ và quản lý phụ trách mọi cửa hàng sửa được, có nhật ký.
- **Nhập khống:** không chặn, lộ ra khi kiểm kê.
- **Chủ và quản lý thông đồng hoặc quản lý tự đếm:** quản lý thấy số tồn nên phiếu đếm của họ không mù; vẫn cần người khác duyệt.
- **Khách, partner, tenant khác:** không có đường vào.

## Dữ liệu và API
Bảng `stock_item`, `stock_recipe(_line)`, `stock_level`, `stock_entry`, `stock_document(_line)`, đều có RLS ép buộc. `stock_level` chỉ đổi bằng một câu `INSERT … ON CONFLICT DO UPDATE` cộng dồn, khóa theo thứ tự ID. Thứ tự khóa: đơn → phiếu kho → tồn → nhật ký.

Module `stock` nghe `ItemsSentToKitchen`, `ItemCancelled` từ `ordering`. Dòng bán ghi theo lượt gọi và vị trí trong lượt, là thứ không đổi khi món bị tách hay chuyển bill.

`POST /stores/{s}/stock-photos` (thân là JPEG) trả `{id}`; `GET …/stock-documents/{id}/photo/{cỡ}`; `photoId` ở phiếu (V16).

`GET /stores/{s}/stock`, `GET …/stock/{id}/card`, `GET …/stock-report?from&to`, `GET …/stock-documents`, `GET …/stock-approvals`, `PUT …/stock-documents/{id}`, `PUT …/stock-documents/{id}/decision`, `PUT /stock-items/{id}`, `GET /recipes`, `PUT /recipes/{id}`.

## Phát hành
Migration chỉ thêm bảng. Quán không khai định lượng thì không có gì đổi.

## Câu hỏi còn mở
- Giữ ảnh hàng hỏng bao lâu: **chưa xác minh**, hỏi cùng L1. Hiện không tự xóa.
- Giá vốn, nhà cung cấp, công nợ, lý do xuất "trả nhà cung cấp": xem [INV-5](INV-5-nhap-hang-cong-no-gia-von.md).
- Hao hụt sơ chế (1 kg xương ra 0,8 kg): tạm thời khai định lượng theo lượng mua.

# INV-4: Hạn dùng

**Trạng thái:** Đã duyệt (AI duyệt theo ủy quyền 24/12/2026, chờ người review) · **Mức rủi ro:** Đỏ (migration, kho) · **Người duyệt:**

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Sữa, bia, đồ đông lạnh hết hạn nằm lẫn trong kho. Quán biết khi đã phải bỏ, hoặc tệ hơn là khi khách biết. Sổ kho chỉ có tổng tồn, không nói bao nhiêu sắp hết hạn.

## Phạm vi
Làm: ghi hạn khi nhập, khi nhận hàng chuyển, hoặc cho hàng đang có sẵn; danh sách hàng sắp và đã hết hạn; xuất hủy từ danh sách.

Không làm: sổ kho theo từng lô, truy xuất ai đã mua lô nào; tự chặn bán; hạn sau khi mở nắp hay sơ chế; tự báo tin ra ngoài. Số lô của nhà sản xuất: [INV-12](INV-12-so-lo-va-don-vi-nhieu-bac.md).

## Quy tắc
1. Mỗi mục kho có nút **Theo dõi hạn dùng**, mặc định tắt. Không bật thì mọi màn hình như cũ.
2. Một **đợt hàng** = mục kho, cửa hàng, số lượng, ngày hết hạn. Ngày hết hạn là ngày cuối còn dùng được.
3. Phiếu nhập và phiếu nhận hàng chuyển ghi hạn ngay tại dòng; không ghi cũng được. Hàng đang có sẵn thì ghi riêng.
4. **Còn lại bao nhiêu là số ước tính.** Coi như đợt gần hết hạn ra trước. Tồn hiện tại được chia cho các đợt có hạn xa nhất trước, nên phần đã ra khỏi kho rơi vào đợt gần hết hạn. Hàng không ghi hạn coi như ra trước tiên, trừ phiếu xuất với lý do **Hết hạn**: phiếu đó trừ thẳng vào đợt gần hết hạn nhất. Mỗi lần hàng cùng loại vào kho thì **chốt** số còn của các đợt cũ trước: hàng đã bán từ trước không trừ vào đợt mới, và đợt đã hết không sống lại. Sổ kho không đổi.
5. Đợt tính ra còn 0 thì tự biến khỏi danh sách.
6. Ghi hạn cho hàng có sẵn là điều người ta vừa nhìn thấy, nên thắng số ước tính: tổng các đợt vượt tồn thì bớt ở đợt gần hết hạn khác. Sổ ghi đã hết hàng thì không cho ghi, vì phải nhập hoặc kiểm kê trước.
7. Kiểm kệ thấy sai (đợt đó đã hết, ghi nhầm ngày) thì chủ hoặc quản lý **bỏ đợt**. Đợt không bị xóa khỏi database, nhật ký ghi người bỏ. Bỏ đợt không đổi tồn; số của nó tính lại cho các đợt còn mở, đợt gần hết hạn trước, để không sót lời nhắc.
8. Xuất hủy hàng hết hạn đi qua phiếu xuất như mọi khi, có lý do và người khác duyệt (INV-1). Không có đường tắt.
9. Đếm mù vẫn giữ: thủ kho và bếp thấy tên hàng và ngày, không thấy số còn lại.

| Việc | Chủ | Quản lý | Thủ kho | Bếp |
|---|---|---|---|---|
| Xem danh sách hạn | Có, có số | Có, có số | Có, không số | Có, không số |
| Ghi hạn | Có | Có | Có | Không |
| Bỏ đợt | Có | Có | Không | Không |
| Bật theo dõi cho một mục | Như quyền sửa nguyên liệu (INV-1) ||||

## Vì sao không chặn bán
[08](../08-nghiep-vu-chuan.md) từng ghi "chặn bán lô đã hết hạn". Mã vạch trên hàng chỉ nói đó là món gì, không nói lô nào. Chặn cả mặt hàng vì một lô ước tính đã hết hạn sẽ chặn nhầm hàng còn tốt. Phần mềm nhắc để người gỡ khỏi kệ.

## Tiêu chí chấp nhận
- AC1. Nhập 10 hạn 01/06 và 20 hạn 01/07, bán 12 → đợt đầu biến mất, đợt sau còn 18. Hủy đơn đó → đợt đầu hiện lại.
- AC1b. Đợt đã hết không hiện lại khi nhập thêm hàng, dù có ghi hạn hay không. Bán hết đợt hạn xa rồi mới nhập đợt hạn gần → đợt mới còn đủ.
- AC1c. Có 5 hết hạn, 20 còn hạn, 7 không ghi hạn; xuất 5 lý do hết hạn, được duyệt → đợt hết hạn biến mất, đợt kia vẫn 20.
- AC2. Có 5 không ghi hạn, nhập 10 có hạn, xuất 5 → đợt có hạn vẫn 10. Tồn âm → không còn đợt nào.
- AC3. Gửi lại phiếu nhập cùng nội dung → một đợt; khác ngày hết hạn → 409 `DOCUMENT_REUSED`. Ghi hạn riêng cũng vậy.
- AC3b. Tồn 20 đã chia hết cho các đợt, ghi thêm 4 vừa thấy trên kệ → đợt này còn 4, đợt gần hết hạn khác bớt 4. Hết hàng → 409 `OUT_OF_STOCK`.
- AC4. Phiếu xuất, kiểm kê có ngày hết hạn → 400. Năm ngoài 2000–2100 → 400.
- AC5. Nhận hàng chuyển có ghi hạn → đợt ở kho nhận theo số thực nhận.
- AC6. Thủ kho, bếp không nhận được số còn lại, số đã ghi. Bếp ghi hạn → 403; thủ kho bỏ đợt → 403.
- AC7. Bỏ đợt → mất khỏi danh sách, tồn không đổi, có nhật ký; bỏ lần nữa không lỗi, không thêm nhật ký.
- AC8. Đợt của cửa hàng khác, quán khác → 404; không đọc được. Ở database không xóa được đợt, không sửa được ngày và số đã ghi.
- AC9. Tắt theo dõi → danh sách không còn mục đó; bật lại thì còn nguyên. Sửa nguyên liệu mà không gửi trường này → giữ như cũ.
- AC10. Số câu lệnh khi xem danh sách không đổi theo số đợt.

## Lạm dụng
- **Khai hết hạn để lấy hàng (F-12):** ngày hết hạn không tự trừ kho; vẫn cần phiếu xuất, ảnh và người duyệt.
- **Giấu hàng hết hạn vì sợ bị trách:** thủ kho không bỏ đợt được.
- **Ghi hạn khống:** không đổi tồn hay tiền; nhật ký có người ghi.
- **Tenant khác, partner, khách:** RLS, khóa ngoại ghép; không có đường vào.

## Dữ liệu và API
V27, V28: `stock_item.tracks_expiry`; `stock_document_line.expires_on`; bảng `stock_batch` (chỉ sửa được số còn đã chốt và cột đánh dấu bỏ). Thứ tự khóa: tồn → đợt → nhật ký.

`GET /stores/{s}/stock-batches` · `PUT /stores/{s}/stock-batches/{id}` (ghi hạn) · `PUT …/{id}/removal` (bỏ). Dòng của phiếu nhập và phiếu nhận hàng chuyển thêm `expiresOn`, có thể trống.

## Dữ liệu cá nhân và pháp lý
Chỉ có mã người ghi, người bỏ. ⚖️ Nghĩa vụ và mức phạt khi bán hàng hết hạn: **chưa xác minh**, không ghi vào giao diện.

## Phát hành
Chỉ thêm cột, bảng; client cũ không gửi trường mới vẫn chạy. Lùi lại: tắt theo dõi ở từng mục.

# INV-12: Số lô và đơn vị nhiều bậc

**Trạng thái:** Đã duyệt (AI duyệt theo ủy quyền 25/12/2026, chờ người review) · **Mức rủi ro:** Đỏ (migration, kho) · **Người duyệt:**

## Vấn đề
- Nhà sản xuất báo thu hồi "lô AB123". Cửa hàng có hạn dùng trong sổ nhưng không có số lô, phải lục từng hộp và không biết lô đó nhập từ ai, nằm ở chi nhánh nào.
- Mỹ phẩm, thực phẩm đóng gói, thuốc thú y… nhập theo hộp, theo vỉ, bán lẻ từng viên. Sổ kho ghi "234 viên": người kiểm phải tự nhân chia, dễ sai.

## Phạm vi
Làm: ghi số lô kèm hạn dùng; tìm theo số lô ở mọi cửa hàng khi thu hồi; nhập, đếm, đặt hàng theo quy cách (hộp, vỉ); hiện tồn theo quy cách.

Không làm:
- **Biết ai đã mua lô nào.** Mã vạch trên hàng không nói số lô, nên lúc bán không biết khách cầm lô nào ([INV-4](INV-4-han-dung.md)). Màn hình không được gợi ý là biết. Hàng cần theo từng cái thì dùng serial ([INV-11](INV-11-serial-bao-hanh.md)).
- Số lô cho hàng không có hạn (gạch theo lô màu).
- Quản lý nhà thuốc: đơn thuốc, liên thông dữ liệu dược. ⚖️ **Chưa xác minh.**

## Quy tắc: số lô
1. Số lô **tùy chọn**, chỉ ghi được khi đã ghi hạn dùng, ở ba chỗ đang ghi hạn: phiếu nhập, nhận hàng chuyển, ghi hạn cho hàng có sẵn. Tệp tồn đầu kỳ có thêm cột "Số lô".
2. Tối đa 40 ký tự. Máy chủ viết hoa, bỏ khoảng trắng thừa: "ab 12" và "AB  12" là một.
3. Hai đợt cùng hạn khác số lô là hai đợt. Cách ước số còn của INV-4 giữ nguyên.
4. Ghi rồi không sửa được. Ghi nhầm thì bỏ đợt, ghi lại.
4b. **Một phiếu nhập ghi được nhiều lô của cùng một hàng** (thêm 28/12/2026): mỗi lô một dòng, có số lượng, hạn, số lô riêng, khác nhau ở hạn hoặc số lô. Tồn, đơn đặt, giá nhập và công nợ vẫn tính theo **tổng của hàng đó**; chỉ đợt hạn là tách. Phiếu xuất, kiểm kê, chuyển kho vẫn mỗi hàng một dòng.
5. **Tra lô** tìm theo một phần số lô (từ 2 ký tự), ở mọi cửa hàng người đó được vào, **kể cả đợt đã hết hoặc đã bỏ**. Mỗi dòng cho biết: hàng, số lô, hạn, cửa hàng, vào kho khi nào, bao nhiêu, từ nhà cung cấp hay cửa hàng nào, ước còn bao nhiêu.
6. Chỉ chủ và quản lý tra được, vì có số lượng và nhà cung cấp. Thủ kho, bếp vẫn thấy và tìm số lô của đợt đang mở ở cửa hàng mình, không thấy số.

## Quy tắc: đơn vị nhiều bậc
7. Sổ kho luôn giữ một đơn vị nhỏ nhất (viên). Hộp, vỉ là các mặt hàng "bán theo thùng" cùng trỏ về viên: vỉ = 10, hộp = 100. Không khai thùng lồng thùng: đổi số vỉ trong hộp sẽ làm sai mọi bậc ở trên.
8. Quy cách để nhập và để hiện lấy từ **định lượng** của mặt hàng thùng, là thứ thật sự trừ kho khi bán. Chỉ lấy hàng đang bán và trừ đúng một mục kho từ 2 đơn vị trở lên.
9. Ô số lượng chọn được đơn vị; mặc định vẫn là đơn vị của sổ. Đang ghi theo quy cách thì có thêm ô **Lẻ** theo đơn vị nhỏ nhất: "2 hộp lẻ 4 viên" ghi trong một dòng. Máy chủ chỉ nhận tổng theo đơn vị nhỏ nhất.
10. Tồn 234 viên hiện thêm "2 hộp 3 vỉ 4 viên". Tồn âm hoặc chưa đủ một quy cách thì không hiện dòng này.

## Tiêu chí chấp nhận
- AC1. Nhập hàng có hạn, số lô " ab  12 " → đợt mang "AB 12"; gửi lại cùng nội dung → vẫn một đợt; khác số lô → 409 `DOCUMENT_REUSED`.
- AC2. Số lô mà không có hạn → 400. Dài hơn 40 → 400. Chuỗi trắng coi như không ghi.
- AC3. Nhận hàng chuyển và ghi hạn riêng cũng giữ số lô.
- AC4. Tra "B 1" ra đợt "AB 12" ở hai cửa hàng, gồm đợt đã bán hết (còn 0) và đợt đã bỏ; đúng nhà cung cấp, đúng cửa hàng gửi.
- AC5. Số còn khi tra khớp số ở danh sách hạn dùng.
- AC6. Quản lý một cửa hàng không thấy đợt ở cửa hàng kia; quán khác không thấy gì; thủ kho, bếp, thu ngân → 403. Dưới 2 ký tự → 400. `%` và `_` không phải ký tự đại diện.
- AC7. Vỉ 10 và hộp 100 cùng trỏ về viên: bán một hộp trừ 100, danh sách tồn trả đủ hai quy cách, lớn trước.
- AC8. Ngừng bán hộp → không còn quy cách hộp. Sửa định lượng của vỉ thành 12 → quy cách là 12.
- AC9. Số câu lệnh khi tra lô và khi xem tồn không đổi theo số dòng.
- AC10. Ở database không sửa được số lô đã ghi.
- AC11. Nhập 10 hạn tháng 6 và 20 hạn tháng 7 của cùng một hàng trong một phiếu → tồn cộng 30 bằng **một** dòng sổ, hai đợt 10 và 20, màn phiếu hiện một dòng 30; nhận theo đơn đặt so với 30; ghi giá một lần cho cả 30, giá vốn chia cho 30, nợ đúng số tiền; sửa giá không nhân đôi. Gửi lại → không thêm đợt.
- AC12. Hai dòng cùng hàng, cùng hạn, cùng số lô ("ab 1" và "AB  1") → 400. Hai dòng cùng hàng ở phiếu xuất, kiểm kê → 400. Ở database cũng bị chặn.

## Ca lỗi
Gửi hai lần: như INV-4, mã phiếu chặn trùng. Nơi nhận hàng chuyển có hai lô của cùng một hàng: ghi lô nhiều hơn khi nhận, lô kia ghi bằng **Ghi hạn dùng**.

## Lạm dụng
- **Nhân viên:** ghi sai lô không đổi tồn hay tiền; nhật ký giữ người ghi và nội dung. Thủ kho không tra được số lượng, giữ đếm mù.
- **Khách, partner:** không có đường vào.
- **Tenant khác:** RLS; tra lô không nhận mã cửa hàng từ ngoài mà tự lấy theo quyền.

## Dữ liệu và API
V68: `stock_batch.lot`, `stock_document_line.lot` (chỉ khi có `expires_on`), chỉ mục riêng cho đợt có số lô. Không cấp quyền sửa. V80: dòng phiếu duy nhất theo hàng, hạn và số lô, thay cho duy nhất theo hàng.

`GET /stock-lots?lot=` (mới). Thêm `lot` ở dòng phiếu nhập, nhận hàng chuyển, ghi hạn, danh sách hạn; thêm `packs` ở danh sách tồn.

## Dữ liệu cá nhân và pháp lý
Không thu thêm dữ liệu cá nhân. ⚖️ Nghĩa vụ truy xuất, thu hồi theo từng ngành hàng: **chưa xác minh**.

## Phát hành
Chỉ thêm cột có thể trống; client cũ vẫn chạy. Không ghi số lô thì mọi thứ như trước.

# ORD-6: Đổi, trả hàng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, kho, quyền, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
- Khách mang hàng tới trả sau khi đơn đã đóng. Hiện chỉ có "hoàn tiền" theo số gõ tay: không biết trả món nào, hàng không về kho, không ai thấy khoản hoàn nào thiếu hàng (F-07).
- Đổi cỡ, đổi màu phải làm ba việc rời: hoàn tiền, nhập lại kho, bán đơn mới. Bỏ sót một việc là lệch két hoặc lệch kho.
- Báo cáo đang trừ tiền hoàn vào **ngày bán**, trái mục 8 của `docs/08`: số của ngày cũ tự đổi. Khoản thu nhầm rồi hoàn trước khi đóng đơn cũng bị trừ khỏi doanh thu, dù doanh thu không hề giảm.

## Phạm vi
Làm: trả một phần hoặc cả đơn đã hoàn tất; phân loại hàng nhận lại; đổi hàng trong một thao tác; duyệt; hoàn tiền mặt; kho, lãi gộp, báo cáo theo ngày hoàn; luật cảnh báo R4.

Không làm: trả hàng không có đơn gốc (phải tìm được đơn; quán hỏi nhiều thì làm sau), kho hỏng riêng (hàng hỏng ghi hao hụt ngay), trả bằng chuyển khoản hay thẻ (gác cùng thanh toán online), thu lại điểm và voucher (nay có ở [CRM-2](CRM-2-diem-hang-voucher.md)), hóa đơn khi trả hàng (L4), trả hàng của sàn, đổi sang món phải nấu.

## Quy tắc
**Trả được gì**
1. Chỉ trả đơn **đã hoàn tất**, đúng cửa hàng đã bán. Đơn đang mở thì hủy món.
2. Mỗi dòng trả không quá số đã mua trừ số đã trả hoặc đang chờ duyệt trả.
3. Quá 30 ngày kể từ lúc đóng đơn thì chỉ chủ hoặc quản lý lập được phiếu. Người duyệt luôn thấy đơn bán từ bao giờ.

**Tiền hoàn**

4. Số khách **thực trả** cho một dòng = tiền dòng − phần giảm giá toàn đơn chia theo tỷ lệ tiền dòng. Món tặng là 0. Chia làm tròn xuống, phần lẻ dồn vào dòng lớn nhất (bằng nhau thì dòng trước), nên cộng mọi dòng đúng bằng tổng đơn.
5. Trả một phần của dòng: lấy phần tích lũy, làm tròn xuống, trừ số đã hoàn của dòng đó. Trả từng cái một hay trả một lần đều ra cùng tổng.
6. Không hoàn quá số tiền quán còn giữ của đơn, gồm cả các lần hoàn không kèm hàng. Còn ít hơn thì hoàn phần còn lại.
7. Tiền ra từ **ca đang mở của người lập phiếu**, chỉ khi được duyệt. Ca đó đóng trước khi duyệt thì phải từ chối rồi lập lại.
8. Máy bán tính sẵn số hoàn và gửi kèm. Máy chủ tính lại, khác nhau thì từ chối, để số nói với khách luôn là số được hoàn.

**Hàng**

9. Mỗi dòng phân loại một trong ba: **bán lại được** (về kho theo giá vốn lúc bán), **hỏng** (về kho rồi ghi hao hụt), **không nhận lại hàng** (kho không đổi). Trả thùng thì kho nhận lại đủ số đơn vị lẻ.
10. Món phải nấu chỉ có loại thứ ba: đã ăn thì không về kho.
11. Kho dựa vào sổ lúc bán, không dựa vào định lượng hiện tại.

**Đổi hàng**

12. Đổi = trả + một đơn bán ở quầy mới, lập cùng lúc. Giá hàng mới chốt lúc lập, kho trừ ngay để người khác không bán mất.
13. Trong lúc chờ duyệt, đơn mới **khóa**: không thu, giao, thêm, hủy, giảm.
14. Duyệt: tiền hoàn được cấn vào đơn mới. Còn thiếu thì khách bù như thu tiền thường; còn dư thì trả khách. Sổ ca ghi đủ hai chiều (hoàn ra, thu vào) nên tiền trong két khớp với phần chênh.
15. Từ chối: đơn mới tự hủy, hàng về kho. Khách vẫn muốn mua thì bán như thường.

**Duyệt**

16. Lập phiếu: chủ, quản lý, thu ngân. Duyệt: chủ hoặc quản lý **khác người lập**; quán chỉ có một chủ thì tự duyệt. Áp dụng cả khi số hoàn là 0, vì hàng vẫn vào kho.
17. Duyệt một lần cho cả hàng và tiền. Không duyệt riêng được từng nửa.

**Báo cáo**

18. Tiền hoàn sau khi đóng đơn trừ vào **ngày duyệt hoàn**, không đổi số của ngày bán. Hoàn trước khi đóng đơn không phải giảm doanh thu. Đơn mới tính là doanh thu của ngày đổi.
19. Lãi gộp cộng lại giá vốn của hàng bán lại được. Hàng hỏng và không nhận lại thì không.

**Cảnh báo R4**

20. Tổng tiền đã hoàn mà không có hàng về của một đơn từ **100.000 ₫** thì báo mức Cao. Gồm loại "không nhận lại hàng" và hoàn tiền gõ tay trên đơn đã đóng. Quán một chủ tự duyệt thì không báo, vì người duy nhất nhận tin đã biết.

## Tiêu chí chấp nhận
- AC1. Đơn 3 dòng giảm 10.000 ₫ → tổng thực trả của các dòng đúng bằng tổng đơn. Trả lần lượt từng phần tới hết → tổng hoàn đúng bằng tổng đơn, với nhiều bộ giá lẻ ngẫu nhiên.
- AC2. Trả quá số còn lại → 409 `RETURN_TOO_MANY`. Hai người cùng trả cái cuối → đúng một phiếu.
- AC3. Gửi lại cùng mã, cùng nội dung → một phiếu. Khác nội dung → 409 `RETURN_REUSED`. Số tiền gửi kèm sai → 409 `RETURN_CHANGED`.
- AC4. Chưa duyệt: tiền, kho, đơn không đổi. Duyệt: tiền ra đúng ca, kho đúng loại. Duyệt lại không đổi gì. Người lập tự duyệt → 409 `OWN_REQUEST`.
- AC5. Bán lại được → tồn về như trước khi bán. Hỏng → tồn không đổi, sổ có hai dòng. Không nhận lại → sổ không có dòng nào. Trả một thùng 24 → về 24 lon.
- AC6. Đổi hàng bù thêm, trả lại và ngang giá: tiền phải có của ca đúng bằng phần chênh. Đơn mới khóa khi chờ. Từ chối → đơn mới hủy, tồn như cũ.
- AC7. Đơn đã hoàn tay một phần → trả hết hàng chỉ hoàn phần còn lại. Đơn đang mở, đơn hủy → 409.
- AC8. Phục vụ, bếp, kho → 403. Cửa hàng, tenant khác → 404. Thu ngân không duyệt được.
- AC9. Bán hôm qua, hoàn hôm nay → số hôm qua không đổi, hôm nay có tiền hoàn. Thu nhầm, hoàn, thu lại rồi đóng → tiền hoàn trong báo cáo là 0.
- AC10. R4 báo ở đúng 100.000 ₫ cộng dồn, không báo ở 99.999 ₫, không báo khi hàng về.
- AC11. Số câu lệnh khi đọc danh sách chờ duyệt không tăng theo số phiếu.

## Ca lỗi
Mất mạng sau khi bấm: gửi lại cùng mã. Ca đóng trước khi duyệt: 409 `SHIFT_CLOSED`. Hết hạn đổi giá giữa chừng: hàng mới tính giá lúc lập. Người khác vừa trả một phần: 409 `RETURN_CHANGED`, tải lại.

## Lạm dụng
1. **Hoàn khống (F-07):** gắn đơn gốc, người khác duyệt, tiền tính ở máy chủ, R4 báo khoản không có hàng. Thông đồng ghi "bán lại được" mà không có hàng: tồn sổ cao hơn thật, kiểm kê sẽ lệch (R10).
2. **Trả tráo, trả thiếu (F-26):** nhắc kiểm hàng trước khi lập; phân loại có tên người nhận.
3. **Nhặt bill cũ để trả:** giới hạn 30 ngày với thu ngân, người duyệt thấy ngày bán, số đã trả không trả lại được.
4. **Dùng đổi hàng để né duyệt giảm giá:** đơn mới tính giá máy chủ, giảm giá đi theo ORD-7.
5. **Tenant, partner:** RLS và khóa ngoại ghép. Partner không có quyền trong quán.

## Dữ liệu và API
Migration V20: `order_return`, `order_return_line` (chỉ sửa được các cột duyệt), `sales_refund` (chỉ ghi thêm; mỗi lần hoàn sau khi đóng đơn; điền từ `order_event` cho đơn cũ), `sales_order.awaiting_return`, `refund.return_id`, `payment.return_id`, loại sổ kho `SALE_RETURNED`, luật `REFUND_WITHOUT_GOODS`.

Thứ tự khóa: đơn gốc → đơn mới → ca → tồn → nhật ký.

Dưới `/api/v1/stores/{storeId}`: `GET orders/{id}/returns` (còn trả được gì, đã trả gì), `PUT orders/{id}/returns/{returnId}` (hàng có serial thì kèm `serialIds`, [INV-11](INV-11-serial-bao-hanh.md) quy tắc 10), `PUT returns/{id}/decision`. `GET cash-approvals` có thêm loại `RETURN` kèm từng món.

## Dữ liệu cá nhân và pháp lý
Không lưu tên hay số điện thoại người trả. Quyền đổi, trả của người tiêu dùng và việc lập hóa đơn điều chỉnh khi trả hàng (L4): **chưa xác minh**.

## Phát hành
Chỉ thêm bảng và cột. Số "hoàn" trong báo cáo của các ngày cũ có thể đổi một lần do quy tắc 18, phải báo cho quán. Lùi bản: bản cũ không biết loại sổ `SALE_RETURNED` nên lỗi khi đọc thẻ kho; phải tiến sửa.

## Câu hỏi còn mở
- Hạn trả 30 ngày và ngưỡng 100.000 ₫ là giả định, chưa cho quán tự đổi.
- Quán có nhận trả hàng khi khách mất bill không? Giả định: tìm đơn theo ngày và số.

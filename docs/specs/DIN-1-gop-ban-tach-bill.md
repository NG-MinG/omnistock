# DIN-1 (phần 2): Gộp bàn và tách bill

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 23/12/2026, **chờ người review từng dòng**. Bổ sung đóng riêng từng bill cùng ngày (quy tắc 13–19, AC16–AC23) · **Mức rủi ro:** Đỏ (tiền, duyệt hủy, migration)

Nối tiếp [DIN-1](DIN-1-ban-don-huy-mon.md).

## Vấn đề
Nhóm đông ngồi nhiều bàn muốn trả một lần; nhóm khác ngồi chung bàn lại trả riêng. Chưa có chỗ làm thì nhân viên hủy món ở bàn này rồi gọi lại ở bàn kia: bếp nấu hai lần, và món biến mất giữa hai bàn mà không ai biết (F-06).

## Phạm vi
Làm: gộp thêm bàn (đang có khách hoặc trống) vào một bàn; tách bàn ra; tách món sang bill mới, chuyển món giữa hai bill, dồn hai bill làm một; thu tiền, giảm giá, in tạm tính, đóng theo từng bill.

Không làm: chuyển món giữa hai bàn không gộp nhau, chia một món cho nhiều người (nửa con gà), tự chia đều số tiền (thu từng phần trên một bill đã làm được), mở lại bill đã đóng, in phiếu báo bếp khi gộp.

## Khái niệm
- **Bàn chính** là bàn giữ phiên. **Bàn gộp** là bàn đi theo; bấm vào nó thì ra bàn chính.
- **Bill** là một đơn. Bill đầu của bàn chính là **bill chính**; các bill khác cùng nhóm trỏ về nó. Mỗi bill tự thu tiền, tự giảm giá.

## Quy tắc
1. Tách, chuyển, dồn món **không bao giờ đổi tổng** của cả nhóm bill. Vì vậy bill đang có giảm giá toàn đơn (đã duyệt hay đang chờ) thì phải bỏ khoản giảm trước.
2. Chuyển được cả dòng hoặc một số phần. Món đang chờ duyệt hủy hoặc chờ duyệt tặng thì chưa chuyển được. Món đã tặng chỉ chuyển trọn, khoản tặng đi theo món.
3. Bill còn lại không được nhỏ hơn số khách đã trả cho nó: phải hoàn tiền trước.
4. Tách sang bill mới, và mọi lần chuyển món khỏi bill chính, phải để lại ít nhất một món. Bill phụ hết món vì đã chuyển đi thì thành `MERGED` (đã gộp), khác với đơn hủy. Mỗi nhóm tối đa 20 bill đang mở.
5. Dấu "đã in tạm tính" đi theo món: bill nhận món từ bill đã in cũng coi là đã in. Hủy món ở đó vẫn cần quản lý. Luật R1 cộng món hủy sau in trên **cả nhóm bill**, để tách bill không chia nhỏ được ngưỡng cảnh báo.
6. Hạn mức giảm giá tính trên **cả nhóm bill**, kể cả bill đã đóng, không phải từng bill.
7. Gộp bàn đang có khách: chọn **chung một bill** (dồn món về bill chính) hoặc **để riêng bill**. Bill của bàn kia đã thu tiền thì chỉ để riêng được. Bill phụ của bàn kia luôn giữ riêng.
8. Tách bàn: bàn gộp ra lại thành bàn độc lập, mang theo **một** bill trong nhóm; không mang bill nào thì bàn thành trống. Bill chính ở lại.
9. Bàn gộp không tự chuyển, tự đóng được. Đóng bàn chính thì đóng mọi bill và mọi bàn gộp, hoặc không đóng gì cả nếu còn một bill chưa xong.
10. Bếp luôn thấy tên bàn, không thấy số bill. Món dồn sang bàn chính thì bếp thấy bàn chính.
11. Khách quét mã ở bàn gộp vẫn gọi được. Món vào bill riêng của bàn đó nếu còn, không thì vào bill chính. Khách đã được nhận thấy món và tổng của cả nhóm. Lời gọi phục vụ vẫn hiện tên bàn khách đang ngồi.
12. Gộp, tách bàn: chủ, quản lý, thu ngân, phục vụ, như chuyển bàn. Chuyển món giữa các bill: cùng nhóm người.

**Đóng riêng từng bill**

13. Khách về trước thì đóng riêng bill của họ, bàn vẫn mở. Điều kiện như đóng bàn, xét trên một bill: thu đủ, không còn việc chờ duyệt; quán bật mức "Phải ghi đã mang ra" thì món phải ra hết ([TEN-12](TEN-12-nhip-lam-viec.md)). Quyền như đóng bàn.
14. Đóng bill cuối cùng là đóng bàn, cùng mọi bàn gộp. Không bao giờ có bàn đang mở mà không còn bill nào mở.
15. Bill đã đóng là đơn đã xong: không gọi thêm, không chuyển món, không mở lại. Sai tiền thì hoàn tiền có duyệt như mọi đơn đã đóng.
16. Bill chính cũng đóng riêng được. Nó vẫn là **mốc** của nhóm (khóa, cảnh báo, hạn mức), số của các bill còn lại không đổi. Món gọi thêm sau đó vào **bill nhận món**: bill chính nếu còn mở, không thì bill mở có số nhỏ nhất, ưu tiên bill mang tên bàn chính.
17. Bàn gộp có bill riêng đã đóng thì món gọi thêm ở đó vào bill nhận món của nhóm.
18. Tách bàn mang theo bill mở cuối cùng của nhóm thì bàn chính, và bàn gộp còn lại, được trả luôn: khách ở đó đã trả xong.
19. Bàn đã có bill đóng thì món khách tự gọi phải chờ nhân viên xác nhận: người đã về không gọi được vào bill của người ở lại.

## Tiêu chí chấp nhận
- AC1. Với dữ liệu ngẫu nhiên (gọi, tách, chuyển, dồn, hủy xen kẽ), tổng nhóm = tổng món chưa hủy; mỗi bill = tổng món của nó; sơ đồ bàn, danh sách bill, trang khách ra cùng số.
- AC2. Gửi lại cùng một lệnh chuyển món (cùng UUID) → chuyển một lần. Cùng UUID khác nội dung → 409 `MOVE_REUSED`. Hai người cùng chuyển một món → chỉ một người được.
- AC3. Bill có giảm giá toàn đơn → 409 `DISCOUNT_EXISTS`. Món chờ hủy → `CANCEL_PENDING`, chờ tặng → `DISCOUNT_PENDING`. Món tặng chuyển trọn thì tổng nhóm không đổi và bỏ tặng được ở bill mới.
- AC4. Chuyển món làm bill cũ nhỏ hơn số đã thu → 409 `REFUND_FIRST`, không món nào đi.
- AC5. In tạm tính, tách món sang bill mới, hủy món đó: bếp không duyệt được; quản lý duyệt thì tính vào R1. Hủy mỗi bill một ít, cộng lại quá ngưỡng → một cảnh báo.
- AC6. Tách bill không nới hạn mức giảm giá: thu ngân, quản lý đã tặng tới hạn mức ở bill này thì ở bill kia vẫn phải xin duyệt.
- AC7. Gộp bàn có khách, chung một bill: món về bill chính, bàn kia hiện "gộp với", đơn cũ là `MERGED`; tổng nhóm không đổi. Để riêng: hai bill, thu riêng.
- AC8. Gộp bàn trống: không sinh đơn nào. Gộp bàn mà bàn đó vừa đổi trạng thái so với lúc nhìn → 409 `TABLE_CHANGED`. Bàn đang gộp với bàn khác → 409 `TABLE_JOINED`.
- AC9. A gộp B đúng lúc B gộp A: một bên được, bên kia 409, không khóa chết.
- AC10. Tách bàn mang theo bill: bàn đó có phiên, bill, tên bàn riêng và đóng độc lập. Không mang: bàn trống, mở lại được ngay.
- AC11. Còn một bill chưa thu đủ, còn món chưa ra hay còn việc chờ duyệt → không đóng được bàn, câu báo nêu rõ bill nào; không bill nào bị đóng dở.
- AC12. Khách ở bàn gộp: gọi thêm vào đúng bill, thấy tổng nhóm; lượt chờ xác nhận gửi trước khi gộp vẫn nhận được.
- AC13. Mỗi món đã chuyển có một dòng nhật ký ở bill cũ và một ở bill mới.
- AC14. Bếp, thủ kho → 403. Cửa hàng khác, tenant khác → 404. Hai bill không cùng nhóm → 404.
- AC15. Số câu lệnh của sơ đồ bàn không tăng theo số bàn gộp và số bill.
- AC16. Đóng một bill đủ điều kiện: bill đó `COMPLETED`, bill khác và bàn vẫn mở, sơ đồ chỉ còn tiền của bill mở. Gửi lại → không đổi gì. Thiếu tiền, dư tiền, món chưa ra, chờ duyệt → 409 như AC11.
- AC17. Đóng bill chính trước: gọi thêm, chuyển bàn, gộp bàn, tách bill, đóng bàn đều vẫn chạy; đơn đã đóng giữ nguyên tên bàn, tiền, giờ.
- AC18. Hai người cùng đóng hai bill cuối → cả hai được, bàn đóng đúng một lần, không khóa chết. Đóng bill đúng lúc có người gửi thêm món vào → hoặc món vào bill và bill chưa đóng, hoặc 409 `ORDER_CLOSED`.
- AC19. Tặng tới hạn mức ở một bill rồi đóng bill đó: bill còn lại không được thêm hạn mức.
- AC20. Hủy món sau tạm tính ở bill đã đóng vẫn cộng vào R1 của nhóm.
- AC21. A gộp B, để riêng bill. Đóng bill của A rồi tách B mang bill theo → A trống, mở lại được ngay; B còn khách.
- AC22. Khách đã được nhận, bàn có bill đã đóng: gọi món → chờ xác nhận; nhân viên nhận → vào bill nhận món. Khách chỉ thấy bill còn mở.
- AC23. Bill `MERGED` → 409 `ORDER_CLOSED`. Bill của bàn khác, cửa hàng khác, tenant khác → 404. Bếp, thủ kho → 403.

## Ca lỗi
Mất mạng khi tách bill: gửi lại cùng UUID. Màn hình cũ còn mở bàn đã bị gộp: máy chủ trả bàn chính. Bill vừa bị dồn mà màn hình cũ gửi thêm món vào: 409 `ORDER_CLOSED`, giỏ món giữ nguyên. Món vừa chuyển bill đúng lúc bếp bấm: 409 `LINE_CHANGED`, bấm lại là được.

## Lạm dụng
1. **Giấu món giữa hai bàn (F-06):** chỉ chuyển trong nhóm, tổng nhóm không đổi, nhật ký hai đầu (AC1, AC13).
2. **Tách bill, thu một bill rồi bỏ bill kia:** bàn không đóng được, vẫn hiện còn thiếu tiền trên sơ đồ.
3. **In tạm tính, thu tiền, tách sang bill mới "chưa in" để nhờ bếp hủy:** quy tắc 5.
4. **Chia nhỏ để né hạn mức giảm giá:** quy tắc 6. Gộp bàn lớn vào để nới hạn mức rồi tách ra: tổng tặng vẫn không quá hạn mức của hai bàn cộng lại **tại lúc tặng**, nhưng sau khi tách bàn lớn có thể tặng tiếp. Chưa chặn; mỗi lần gộp, tách có nhật ký và số giảm hiện ở "Trong ngày".
5. **Gộp bill để che đơn hủy:** trạng thái `MERGED` tách khỏi `CANCELLED`, có đường dẫn tới bill đã nhận món.
6. **Dồn giảm giá vào một bill, đóng nó để hạn mức được làm mới:** quy tắc 6 tính cả bill đã đóng.
7. **Bàn có bill đã đóng rồi gộp sang bàn khác:** bill đã đóng ở lại nhóm cũ, nên không còn tính vào hạn mức và R1 của nhóm mới. Chưa chặn; có nhật ký gộp bàn.

## Dữ liệu và API
Đóng riêng từng bill không cần migration. V10:
- `sales_order`: `main_id` (bill chính của nhóm, trống nếu chính nó), `bill_no`, `merged_into`; thêm trạng thái `MERGED`.
- `bill_move` (chỉ ghi thêm): một lần chuyển món, băm nội dung để nhận ra gửi lại.
- `table_session`: `merged_into` (phiên của bàn chính); `order_id` được trống với bàn trống được gộp vào.
- Role ứng dụng được sửa thêm đúng một cột `order_id` ở `order_line` và `order_discount`. Giá, tên, số giảm vẫn không sửa được.

Thứ tự khóa: phiên bàn chính (nhiều phiên thì theo ID) → phiên bàn gộp → bàn → bill chính (theo ID) → bill khác (theo ID) → ca. Lệnh chỉ đụng một bill thì khóa một bill.

Dưới `/api/v1/stores/{storeId}`:
- `PUT orders/{id}/moves/{moveId}` `{toOrderId?, lines: [{lineId, quantity}]}`. Không có `toOrderId` thì tạo bill mới, ID của bill là `moveId`.
- `PUT sessions/{id}/tables/{tableId}` `{sessionId?, oneBill}`: gộp bàn; `sessionId` là phiên người bấm đang nhìn thấy ở bàn đó.
- `PUT sessions/{id}/separated` `{orderId?}`: tách bàn gộp ra; `id` là phiên của bàn gộp.
- `PUT sessions/{id}/bills/{orderId}/closed`: đóng một bill; trả phiên, đã đóng nếu đó là bill cuối.
- `sessions/{id}`: `orderId` là bill nhận món; trả thêm `closedBills`.
- `orders/{id}` trả thêm `bills` (các bill đang mở trong nhóm), `mergedInto`, và tên bàn cũ của món bị dồn. `sessions/{id}` trả thêm `joined`. `floor` trả thêm `joinedTo`, `bills`.

## Dữ liệu cá nhân và pháp lý
Không thu thêm dữ liệu khách. ⚖️ Mỗi bill sau này là một hóa đơn; cách lập hóa đơn cho bill tách: **chưa xác minh**, hỏi cùng L5 trước khi làm P0-14.

## Phát hành
V10 chỉ thêm cột, bảng và nới ràng buộc. Muốn lùi về bản cũ thì phải không còn bàn đang gộp hay bill tách đang mở.

## Câu hỏi còn mở
- Có cần báo bếp khi bàn được gộp không? Hiện tên bàn trên phiếu đổi theo, không có thông báo riêng.

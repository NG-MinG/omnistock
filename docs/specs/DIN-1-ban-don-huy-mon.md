# DIN-1, ORD-1, ORD-2: Bàn, đơn và hủy món

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 22/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, duyệt hủy, migration)

**Bổ sung 23/12/2026:** hoàn tác "Nấu xong" (luồng 3a, AC13–AC18, migration V8). Chủ dự án yêu cầu viết và làm luôn; AI duyệt theo ủy quyền, **chờ người review từng dòng**.

## Vấn đề
Phục vụ ghi giấy, bếp nghe nhầm, bill thiếu món. Món bị hủy sau khi nấu mà không ai biết là chỗ dễ mất tiền (F-01, F-02, F-06).

## Phạm vi
Làm: khu vực và bàn, mở phiên, gọi món theo lượt, bếp cập nhật món, chuyển bàn, bỏ dòng, xin hủy và duyệt hủy, tính tạm tổng.

Không làm: QR của khách ([DIN-2](DIN-2-khach-quet-qr-goi-mon.md)), thu tiền ([PAY-1](PAY-1-thu-tien-mat-va-ca.md)), giảm giá ([ORD-7](ORD-7-giam-gia-mon-tang.md)), gộp bàn và tách bill ([phần 2](DIN-1-gop-ban-tach-bill.md)), phí dịch vụ ([DIN-5](DIN-5-phi-dich-vu.md)), bán mất mạng (ORD-4), in phiếu ra máy in nhiệt, duyệt sau khi quá 2 phút.

## Luồng chính
1. Nhân viên mở phiên cho bàn trống. Mỗi bàn chỉ có một phiên mở.
2. Gửi một lượt gọi. Server lấy tên, giá, tùy chọn từ thực đơn cửa hàng, chụp vào dòng món, rồi chuyển dòng sang `SENT`.
3. Bếp đổi `SENT → PREPARING → READY`; phục vụ, thu ngân đổi sang `SERVED`. Chỉ đi tới, không lùi, trừ 3a. Quán không có màn hình bếp thì phục vụ đổi thẳng `SENT → SERVED`; việc này chỉ làm hủy món khó hơn (phải quản lý duyệt), không mở lối gian lận.
   **3a. Hoàn tác "Nấu xong".** Bếp bấm nhầm thì trả món về `PREPARING` trong **2 phút** kể từ lúc bấm. Đây là đường lùi duy nhất. Món không bao giờ về lại `SENT`, nên vẫn tính là đã nấu: hủy vẫn phải qua quản lý và vẫn ghi hao hụt. Món đã mang ra thì không hoàn tác được.
4. Bớt món đã gửi là **yêu cầu hủy**, theo bảng dưới, có lý do chọn từ danh sách. Bớt một phần (3 lon còn 2) thì tách phần xin hủy thành dòng riêng; tổng tiền không đổi tới khi được duyệt.
5. In tạm tính ghi lại thời điểm in; từ đó bếp không còn quyền xác nhận hủy.
6. Phiên bắt đầu với một bill; tách thêm và gộp bàn ở [phần 2](DIN-1-gop-ban-tach-bill.md). Đóng phiên thì đơn thành `COMPLETED`; phiên không còn món nào tính tiền thì đơn thành `CANCELLED`.

| Trạng thái món | Ai cho phép hủy |
|---|---|
| `SENT`, bill chưa in tạm tính | Bếp xác nhận chưa nấu, hoặc quản lý |
| `PREPARING`, `READY`, `SERVED`, hoặc đã in tạm tính | Quản lý hoặc chủ; món đã nấu ghi hao hụt |

Người xin không tự duyệt, trừ ngoại lệ một chủ ở [08, mục 9](../08-nghiep-vu-chuan.md#9-ai-được-làm-gì).

## Bổ sung 25/12/2026: thiết lập, hủy trước duyệt sau

**Người duyệt:** AI duyệt theo ủy quyền của chủ dự án, chờ người review. Mức **Đỏ**.

- Thời gian bếp hoàn tác và việc bắt buộc ghi "đã mang ra" đổi được ở Thiết lập ([TEN-9](TEN-9-cau-hinh.md)).
- **Hủy trước, duyệt sau**, mặc định tắt. `PUT /stores/{s}/cancel-requests/{id}/applied`, đủ mọi điều kiện mới được: đang bật; đúng người đã xin; đã chờ đủ lâu; đơn chưa in tạm tính; tiền món không quá mức; người đó chưa quá số lần trong ngày kinh doanh. Thiếu thì 409 `NEEDS_APPROVAL`, `TOO_EARLY`, `TOO_MANY_LATE` hoặc `NOT_YOUR_REQUEST`.
- Món rời bill ngay, món đã nấu vẫn ghi hao hụt. Yêu cầu vẫn chờ, chỉ chủ hoặc quản lý quyết, không chặn đóng bàn. Không đồng ý thì ghi quyết định, **món không quay lại bill** vì khách có thể đã về.
- Nhật ký `ITEM_CANCELLED_FIRST` cùng transaction. Các luật cảnh báo hủy món vẫn tính như thường.
- **Lạm dụng:** nhân viên chờ hết giờ rồi hủy để lấy tiền. Chặn bằng mức tiền, số lần, không áp cho đơn đã đưa bill, và danh sách vẫn treo ở Cần duyệt kèm tên. Rủi ro còn lại: vài món rẻ mỗi ngày; vì vậy mặc định tắt.
- Bản Trong ngày hiện tổng tiền món đã hủy trước mà quản lý không đồng ý (`refusedCancels`), để chủ nói chuyện với người hủy.

## Tiêu chí chấp nhận
- AC1. Hai người cùng mở một bàn → một phiên; người sau nhận phiên đang có.
- AC2. Gửi lại cùng một lượt (cùng UUID) → không thêm món. Cùng UUID, khác nội dung → 409.
- AC3. Client gửi kèm giá thì giá đó bị bỏ qua. Đổi giá thực đơn không đổi dòng đã gọi.
- AC4. Món hết, ngừng bán, hoặc chọn sai số lượng tùy chọn → từ chối **cả lượt**, nêu rõ món nào.
- AC5. Tổng đơn = tổng các dòng chưa hủy, với dữ liệu ngẫu nhiên.
- AC6. Bếp xác nhận hủy trong lúc bếp khác bấm nấu: chỉ một bên thắng.
- AC7. Bếp không duyệt được món đã nấu; thu ngân, phục vụ không duyệt được món nào.
- AC8. Duyệt hai lần → hủy một lần. Từ chối thì món giữ nguyên trong bill.
- AC9. Chuyển sang bàn đang có khách → 409. Chuyển bàn không làm mất món và có nhật ký từng món.
- AC10. Không đóng được phiên khi còn món chưa phục vụ, còn yêu cầu hủy đang chờ, hoặc chưa thu đủ.
- AC12. Hủy làm tổng đơn nhỏ hơn số đã thu → 409, phải hoàn tiền trước.
- AC11. Cửa hàng khác, tenant khác → 404.
- AC13. Bếp, quản lý, chủ hoàn tác được món `READY` trong 2 phút; món về `PREPARING` và nhật ký có thêm một dòng `READY → PREPARING`, dòng cũ giữ nguyên. Phục vụ, thu ngân → 403.
- AC14. Quá 2 phút → 409 `UNDO_EXPIRED`. Máy chủ tính giờ, không tin đồng hồ của máy bếp.
- AC15. Món đã phục vụ hoặc đã hủy → 409 `LINE_CHANGED`. Hoàn tác đúng lúc phục vụ bấm mang ra: bên khóa đơn trước thắng. Hoàn tác trước thì phục vụ vẫn ghi mang ra được, vì món có thể đã rời bếp.
- AC16. Gửi lại lệnh hoàn tác → không đổi gì thêm. Lệnh hoàn tác cũ tới muộn, sau khi món đã được báo xong lần nữa → 409, không lùi lần mới.
- AC17. Sau hoàn tác, bếp vẫn không tự duyệt hủy được món đó; quản lý duyệt thì món ghi hao hụt.
- AC18. `/status` vẫn chỉ đi tới: gửi `PREPARING` cho món `READY` → 409.
- AC19. Chỉ chủ quán, quản lý, bếp xem được màn hình bếp; vai trò khác → 403.

## Ca lỗi
Mất mạng sau khi gửi: client gửi lại cùng UUID. Món vừa hết giữa lúc chọn và gửi: AC4. Hai người cùng sửa một dòng: đổi trạng thái có điều kiện trạng thái cũ.

## Lạm dụng
- Bếp và phục vụ thông đồng "chưa nấu": vẫn đếm vào tỷ lệ hủy R2, theo cả người xin lẫn người xác nhận.
- Hủy sau in tạm tính: luật R1 ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)).
- Chuyển bàn giấu món: AC9.
- Khách chưa có đường vào (DIN-2). Partner không có quyền; tenant khác bị RLS chặn.

- Bếp hoàn tác để biến món đã nấu thành "chưa nấu" rồi cho hủy không ghi hao hụt: AC17 chặn, vì không có đường về `SENT`.
- Bấm xong rồi hoàn tác nhiều lần để che món ra chậm: mỗi lần có một dòng nhật ký với người và giờ.

## Dữ liệu và API
- Module `dining`: `dining_table` (khu vực là một cột chữ), `table_session` (chỉ mục duy nhất một phần: một phiên mở mỗi bàn).
- Module `ordering`: `sales_order`, `order_round`, `order_line` (chụp tên, giá), `order_line_option`, `cancel_request` (một yêu cầu chờ mỗi dòng), `order_event` (chỉ ghi thêm). Mọi lệnh ghi khóa dòng `sales_order` trước, nên thao tác trên cùng một đơn luôn lần lượt.
- `ordering` hỏi giá qua `catalog.MenuQuotes`; `dining` gọi `ordering.Orders`. Không đọc bảng của nhau.
- API dưới `/api/v1/stores/{storeId}`: `tables`, `floor`, `sessions/{id}` (mở), `sessions/{id}/table` (chuyển bàn), `sessions/{id}/closed` (đóng), `orders?date=`, `orders/{id}`, `orders/{id}/rounds/{roundId}`, `prints/{id}` (thay `orders/{id}/bill-prints/{number}` từ PRN-1), `order-lines/{id}/status`, `order-lines/{id}/ready-undo`, `order-lines/{id}/cancel-requests/{requestId}`, `cancel-requests`, `cancel-requests/{id}/decision`, `kitchen`.
- Hoàn tác là endpoint riêng, không nhận qua `/status`: lệnh "Bắt đầu nấu" gửi trễ do mạng chậm sẽ kéo lùi món đã xong. Body mang `readyAt` của đúng lần báo xong cần hoàn tác, nhờ đó phân biệt được lệnh cũ (AC16).
- `order_line.ready_at` ghi lúc món sang `READY`, xóa khi hoàn tác. `kitchen` trả thêm `readyAt` và `canUndoReady`.
- Client sinh UUID cho bàn, phiên, lượt gọi và yêu cầu hủy.

## Phát hành
Migration V4 chỉ thêm bảng. Lùi lại bằng bản ứng dụng cũ, bảng để nguyên.

Migration V8 thêm cột `order_line.ready_at` cho phép trống, không điền cho dòng cũ: món đã `READY` từ trước khi nâng cấp thì không hoàn tác được. Bản ứng dụng cũ chạy tiếp được với cột này.

## Câu hỏi còn mở
- Thuế suất của dòng món chờ L5. Thêm cột trước khi làm hóa đơn.
- Giờ chốt ngày kinh doanh đang cố định 04:00 cho mọi quán. Cho quán tự đặt khi có quán cần.
- Màn hình tự hỏi lại máy chủ vài giây một lần. Đổi sang đẩy từ máy chủ khi số quán đủ lớn để việc hỏi lại thành tốn kém.

# TEN-12: Nhịp làm việc cho quán đông, ít người

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 25/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (đổi mặc định, thêm API ghi; không đổi cách tính tiền hay quyền)

## Vấn đề
Bàn gọi 5 món thì bếp phải bấm 10 lần, phục vụ ghi đã mang ra, thu ngân thu xong còn phải đóng bàn. Quán ba người lúc đông bỏ không bấm, sơ đồ bàn sai, rồi bỏ luôn phần mềm.

## Phạm vi
Làm: phiếu bếp theo lượt gọi; bỏ được bước "Bắt đầu nấu"; thu đủ thì tự đóng bàn; đổi mặc định "Phải ghi đã mang ra"; ba mẫu thiết lập.

Không làm: duyệt nhiều yêu cầu một lúc; in phiếu bếp; nới bất kỳ quyền nào.

## Quy tắc
1. **Phiếu bếp** là các món cùng một lượt gọi, cùng một bill, cùng chặng. Bấm được cho cả phiếu hoặc từng món. Món đang xin hủy không đi theo nút cả phiếu, phải trả lời riêng.
2. Bấm cả phiếu gửi **một lệnh** gồm tối đa 100 món. Món đã qua bước đó hoặc đã hủy thì bỏ qua, không báo lỗi; món còn lại vẫn được ghi. Mỗi món vẫn có một dòng sự kiện riêng.
3. `COOK_START` (mặc định bật): bếp bấm lúc bắt đầu nấu. Tắt thì chỉ còn "Nấu xong"; khi đó máy không biết món nào đang nấu, nên bếp tự chịu trách nhiệm khi xác nhận "chưa nấu" cho yêu cầu hủy.
4. `SERVE_FIRST` đổi mặc định thành **tắt**. Quán đã tự đặt mức này thì giữ nguyên. Khi tắt, bếp chỉ thấy món vừa xong trong 10 phút, để cột không dài ra mãi.
5. `CLOSE_WHEN_PAID` (mặc định bật): vừa thu đủ một bill thì tự đóng bill đó; bill cuối thì đóng bàn. **Không** tự đóng khi còn món bếp chưa xong (nếu quán dùng màn hình bếp), còn đồng hồ đang chạy, còn yêu cầu chờ duyệt, hoặc quán bắt ghi đã mang ra mà chưa ghi.
6. Đơn mang đi, đơn quầy: thu đủ mà không còn món nào chờ bếp thì ghi giao luôn. Còn món thì không, kể cả quán không dùng màn hình bếp, để đơn chưa trả khách không mất khỏi danh sách. Đơn giao tận nơi, đơn của sàn, đơn giao thu hộ, đơn còn phải ghi serial thì không tự giao.
7. Tự đóng là lệnh riêng sau khi đã thu xong. Lệnh đó hỏng thì tiền vẫn đã ghi, bàn còn mở và có nút đóng.
8. Đóng tay khi bếp còn món: hỏi lại, nêu số món, vì đóng là món rời màn hình bếp.
9. **Mẫu thiết lập** chỉ điền sẵn vào màn hình, chủ quán xem rồi mới lưu. Đặt được cho cả quán hoặc từng cửa hàng.

| Mức | Gọn (1–3 người) | Chuẩn | Chặt |
|---|---|---|---|
| Màn hình bếp | Tắt | Bật | Bật |
| Bắt đầu nấu | Tắt | Bật | Bật |
| Phải ghi đã mang ra | Tắt | Tắt | Bật |
| Thu đủ thì đóng | Bật | Bật | Tắt |
| Hủy trước, duyệt sau | Bật | Tắt | Tắt |
| Khoản chi khỏi chờ duyệt | 200.000 | 0 | 0 |

## Tiêu chí chấp nhận
- AC1. Một lệnh cho 3 món của một đơn → cả ba đổi trạng thái, mỗi món một sự kiện. Gửi lại → không thêm sự kiện.
- AC2. Trong lệnh có món đã hủy, món đã xong → bỏ qua, món còn lại vẫn đổi.
- AC3. Có một món của đơn khác hoặc cửa hàng khác → 404, người của quán khác → 403; không món nào đổi.
- AC4. Phục vụ báo "Nấu xong" → 403. Bếp báo "đã mang ra" → 403. Đơn mang đi chưa thu đủ mà báo đã giao → 409, không món nào đổi.
- AC5. Quán không đặt gì: đóng bàn đã thu đủ khi món chưa ghi mang ra → được. Bật `SERVE_FIRST` → 409 như trước.
- AC6. Thu đủ, bếp đã xong → bàn tự trống, không bấm thêm. Tắt `CLOSE_WHEN_PAID` → bàn còn mở.
- AC7. Thu đủ mà bếp còn món → bàn còn mở. Bấm đóng → hỏi lại.
- AC8. Bàn có hai bill, thu đủ một bill → chỉ bill đó đóng.
- AC9. Chọn mẫu Gọn → các mức hiện là thay đổi chưa lưu; bấm Bỏ thì không có gì đổi.
- AC10. Hai lệnh cùng lúc trên cùng một đơn → không ghi trùng.

## Ca lỗi
Mất mạng khi bấm cả phiếu: bấm lại được. Thu ngân thu đủ đúng lúc khách gọi thêm qua QR: máy đọc lại bill trước khi đóng; máy chủ từ chối nếu bill còn thiếu.

## Lạm dụng
1. **Phục vụ lấy tiền rồi đóng bàn (F-01, F-02):** không đổi. Đóng bàn vẫn phải thu đủ, chỉ người giữ ca thu được.
2. **Bếp tắt "Bắt đầu nấu" rồi cho hủy món đã nấu:** chỉ chủ quán tắt được mức này; luật tỷ lệ hủy (R3) vẫn đếm.
3. **Mẫu Gọn nới duyệt:** chỉ chủ quán lưu được, có nhật ký từng mức; hủy sau khi in tạm tính vẫn chờ duyệt.
4. **Tenant khác:** RLS và kiểm cửa hàng như API từng món.

## Dữ liệu và API
Không migration. `PUT /stores/{storeId}/orders/{id}/line-statuses` (một lệnh một đơn, để không phải khóa nhiều đơn) nhận `lineIds`, `status`. `GET /stores/{storeId}/kitchen` thêm `orderId`, `roundId`. `GET /stores/{storeId}/rules` thêm `cookStart`, `serveFirst`, `closeWhenPaid`.

## Dữ liệu cá nhân và pháp lý
Không thu thập thêm.

## Phát hành
Quán đang dùng mà chưa đặt `SERVE_FIRST` sẽ thấy đổi ngay. Báo trước, chỉ cách bật lại ở Thiết lập, **Bàn và bếp**. Lùi bản: các mức mới bị bỏ qua, không mất dữ liệu.

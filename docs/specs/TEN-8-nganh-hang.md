# TEN-8: Ngành hàng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, chờ người trong đội review từng dòng · **Mức rủi ro:** Đỏ (migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Phần mềm bán được cả đồ ăn lẫn hàng có sẵn (mã vạch, biến thể, quầy, đổi trả), nhưng câu chữ và menu chỉ nói chuyện quán ăn. Tiệm quần áo mở máy thấy "Thực đơn", "Bàn", "Bếp" và "món", nên tưởng phần mềm không dành cho mình.

## Phạm vi
**Làm:** mỗi tenant có một ngành: **Ăn uống**, **Bán lẻ**, hoặc **Cả hai**. Ngành quyết định câu chữ, mục hiện trên menu, màn mở đầu và cách tạo hàng mới.

**Không làm:** ngành riêng cho từng cửa hàng; chặn API theo ngành; nối Shopee, TikTok Shop, Zalo, Facebook (CHN-1 tới CHN-6).

## Quy tắc
1. Người mở tenant chọn ngành. Chủ đổi được bất cứ lúc nào ở mục cửa hàng.
2. Đổi ngành **chỉ đổi cách hiện**, không xóa, không sửa dữ liệu, không đổi quyền. Bàn, bếp, đơn cũ còn nguyên; đổi lại là thấy lại.
3. Chỉ chủ đổi được. Nhật ký ghi ngành cũ, ngành mới. Gửi lại cùng ngành thì không thêm dòng.
4. Tenant đã có từ trước là **Ăn uống**, nên không ai thấy màn hình khác đi.

| | Ăn uống | Bán lẻ | Cả hai |
|---|---|---|---|
| Gọi thứ đem bán là | món, thực đơn | hàng, hàng hóa | hàng, hàng hóa |
| Gọi tenant / từng nơi bán là | quán / cửa hàng | cửa hàng / chi nhánh | cửa hàng / chi nhánh |
| Bàn, Bếp, mã QR, phí dịch vụ | có | ẩn | có |
| Vai trò phục vụ, bếp khi mời người | có | ẩn, trừ khi đang có người giữ | có |
| Màn đầu của thu ngân | Bàn | Quầy | Bàn |
| Thêm hàng mới | món nấu | hàng có sẵn, theo dõi tồn | món nấu, đổi được |

## Ngành cụ thể (bổ sung 25/12/2026)
Ba nhóm trên quá rộng: tạp hóa, tiệm tóc và shop áo cùng là "bán lẻ" nhưng không cùng cần đơn sàn, đơn web hay ưu đãi. Chủ chọn thẳng ngành của mình; nhóm suy ra từ ngành.

| Nhóm | Ngành | Mục tắt sẵn | Thêm mới mở sẵn |
|---|---|---|---|
| Ăn uống | Quán ăn, nhà hàng | không | món nấu |
| | Cà phê, trà sữa | Đặt bàn | món nấu |
| | Karaoke, bida | Đơn sàn, Đơn web | món nấu |
| Bán lẻ | Tạp hóa, siêu thị nhỏ | Đơn sàn, Đơn web | hàng hóa |
| | Thời trang, giày dép | không | hàng nhiều loại |
| | Mỹ phẩm, mẹ và bé | không | hàng hóa |
| | Điện thoại, điện máy | không | hàng hóa |
| | Vật liệu, nội thất | Đơn sàn, Đơn web, Ưu đãi | hàng hóa |
| | Salon, spa, sửa chữa | Đơn sàn, Đơn web; **mở sẵn** Lịch hẹn | **dịch vụ** ([CAT-9](CAT-9-dich-vu.md)) |
| | Ngành khác | không | hàng hóa |
| Cả hai | Vừa ăn uống vừa bán hàng | không | món nấu |

5. **Lịch hẹn** ([SVC-1](SVC-1-lich-hen.md)) tắt sẵn ở mọi ngành trừ salon, spa, sửa chữa. "Mục tắt sẵn" chỉ là **mức mặc định** của [Phần đang dùng](TEN-9-cau-hinh.md). Mức chủ đã tự đặt luôn thắng, và chủ bật lại được ngay ở Thiết lập. Không ghi thêm mức nào vào dữ liệu.
6. Quán có từ trước chưa chọn ngành cụ thể: mọi thứ như cũ cho tới khi chủ chọn.
7. **Nhà thuốc không có trong danh sách:** bán thuốc cần số lô, đơn thuốc và liên thông dữ liệu dược, phần mềm chưa có; quy định **chưa xác minh**. Không mời ngành mà mình chưa phục vụ đúng.

## Tiêu chí chấp nhận
- AC1. Mở tenant không gửi ngành → Ăn uống. Gửi `RETAIL` → mọi người trong tenant thấy `RETAIL` ở `GET /me/tenants`.
- AC2. Chủ đổi ngành → có một dòng nhật ký `TRADE_CHANGED` với ngành cũ, mới. Gửi lại → không thêm dòng.
- AC3. Quản lý, thu ngân đổi ngành → 403. Tenant khác không đổi theo. Giá trị lạ → 400.
- AC4. Tiệm bán lẻ: menu không có Bàn, Bếp, Thực đơn; các màn chính không còn chữ "món", "quán", "bếp".
- AC5. Đổi Ăn uống → Bán lẻ → Ăn uống: dữ liệu bàn, món còn nguyên.

- AC6. Chọn "Tạp hóa" → nhóm thành Bán lẻ, menu không có Kênh bán, Đơn web; Thiết lập hiện hai mục đó đang tắt với mức mặc định là tắt. Bật lại một mục → hiện, đổi ngành sang khác vẫn bật.
- AC7. Ngành và nhóm không khớp (`FOOD` với `GROCERY`) → 400. Gửi nhóm mà không gửi ngành → như trước đây, ngành để trống.

## Ca lỗi
Mất mạng khi đổi: bấm lại, kết quả như nhau.

## Lạm dụng
- **Nhân viên** không đổi được. **Khách** không có đường nào.
- **Partner, người vận hành** chỉ chọn lúc mở; sau đó là việc của chủ.
- **Giấu doanh thu:** ẩn mục Bàn không ẩn tiền. Đơn bàn vẫn nằm ở Đơn hàng, ca, báo cáo và cảnh báo.

## Dữ liệu và API
V35: `tenant.trade`, mặc định `FOOD`. `PUT /api/v1/trade` `{"trade": "RETAIL", "line": "GROCERY"}`, `line` không bắt buộc. V59: `tenant.business_line`, trống là chưa chọn. `GET /me/tenants` thêm `trade`. Mở tenant nhận thêm `trade`, không bắt buộc.

## Câu hỏi còn mở
- Câu báo lỗi do máy chủ viết vẫn dùng chữ "quán", "món" (giả định: chấp nhận được ở đợt này).

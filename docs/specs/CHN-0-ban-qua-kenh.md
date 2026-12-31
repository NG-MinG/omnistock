# CHN-0: Bán qua sàn và mạng xã hội, ghi tay

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, quyền, migration)

## Vấn đề
- Đơn Shopee, TikTok Shop, GrabFood không ghi được vào Omnistock nếu không giả làm đơn tại quầy. Kho vì thế không trừ, doanh thu thiếu, hoặc ghi thành tiền mặt thì két lệch vì tiền đang ở sàn.
- Không biết sàn còn nợ quán bao nhiêu, đơn nào sàn chưa trả, sàn đã trừ bao nhiêu phí.
- Giá trên sàn thường cao hơn giá tại quầy.
- Món nào đang bán cũng tự có mặt trên mọi kênh. Chủ quán không chọn được món nào bán ở kênh nào, cửa hàng nào (chủ dự án báo 25/12/2026).

Nối thẳng API của sàn (CHN-1 tới CHN-3) phải chờ khóa đối tác. Đặc tả này cho quán dùng được ngay bằng cách ghi tay, và là nơi đơn tự đổ vào sau này.

## Phạm vi
Làm: kênh trên đơn, mã đơn sàn, chọn hàng bán ở từng kênh, giá theo kênh (CAT-3), cách thu "sàn thu hộ", sổ sàn còn nợ, đối soát khi sàn trả tiền, báo cáo theo kênh.

Không làm: gọi API sàn, đẩy tồn và giá lên sàn, đơn vị giao hàng và COD (làm sau, ở [PAY-7](PAY-7-don-vi-giao-hang.md)), tách phí theo từng loại, thuế sàn khấu trừ (CHN-4, chờ kế toán).

## Quy tắc
1. Kênh: Tại quán (mặc định), Zalo, Facebook, Shopee, TikTok Shop, Lazada, GrabFood, ShopeeFood. Năm kênh sau là **sàn**. Danh sách cố định trong phần mềm.
2. Chỉ đơn không có bàn (mang đi, bán ở quầy) mới có kênh khác Tại quán. Kênh chốt lúc tạo, không sửa; chọn nhầm thì hủy đơn rồi tạo lại.
3. Đơn sàn bắt buộc có **mã đơn trên sàn**, 3 đến 30 ký tự. Một mã chỉ dùng cho một đơn chưa hủy của cùng quán, cùng kênh. Mã của app giao đồ ăn quay vòng nên chỉ xét trong ngày của một cửa hàng. Kênh khác không có mã.
4. Tên đơn có tên kênh: "GrabFood 12 – GF-271". Bếp thấy tên này.
5. **Giá theo kênh** đặt theo từng món, chung mọi cửa hàng hoặc riêng một cửa hàng (bổ sung 25/12/2026). Thứ tự: giá kênh của cửa hàng → giá kênh chung → giá đang bán ở cửa hàng (gồm [giá theo lịch](CAT-8-gia-theo-lich.md)). Quản lý một chi nhánh đặt được giá riêng của chi nhánh mình, không đặt được giá chung; quán chỉ cho chủ đặt giá thì cả hai đều bị từ chối. Tùy chọn giữ một giá. Máy chủ lấy giá, đơn đã tạo không đổi giá theo. Mỗi lần đổi có một dòng lịch sử giá và một dòng nhật ký.
6. **Sàn thu hộ** là một cách trả bill, chỉ cho đơn sàn: bill thành đủ tiền, két không nhận gì, sổ của kênh ghi sàn nợ thêm. Vẫn cần ca đang mở, để biết ai ghi. Tài xế trả tiền mặt tại quán thì thu tiền mặt như thường.
7. Hoàn tiền của khoản sàn thu hộ không lấy từ két: trừ vào tiền sàn còn nợ. Đã đối soát rồi mới hoàn thì đơn hiện số âm, trừ vào lần sàn trả sau.
8. Hàng bán qua sàn trả lại được, **không đổi** trong một phiếu: trả rồi bán đơn mới.
9. **Đối soát:** chọn các đơn sàn vừa trả, nhập số tiền thật nhận. Phần chênh là phí sàn. Có thể âm khi sàn hỗ trợ thêm. Máy chủ tính tổng các đơn; tổng khác số màn hình đang hiện thì từ chối.
10. Ghi sai thì **hủy lần đối soát**: thêm một bản ghi ngược, các đơn trở lại danh sách còn nợ. Không sửa, không xóa.
11. Lần đối soát là ghi chép của quán, không phải xác nhận của ngân hàng. Màn hình ghi đúng như vậy.
12. **Bán hay không bán ở từng kênh** (bổ sung 25/12/2026) đặt theo từng món, kể cả kênh Tại quán, chung mọi cửa hàng hoặc riêng một cửa hàng. Thứ tự: mức của cửa hàng → mức chung → có bán. Đặt ở cửa hàng trùng với mức chung thì coi như không đặt riêng.
13. Món không bán ở kênh thì không hiện khi chọn kênh đó, và máy chủ từ chối dòng gọi mới. Không bán ở Web thì khách không thấy trên trang đặt hàng; không bán Tại quán thì nhân viên và khách quét QR ở cửa hàng đó không gọi được. Đơn đã gửi, đổi trả, kho, báo cáo không đổi. Khách đặt web rồi quán mới tắt thì không nhận được dòng đó, giống món vừa ngừng bán.
14. "Đang bán" ở món vẫn đứng trên hết: ngừng bán là ngừng ở mọi kênh. "Hết hàng" là chuyện trong ngày, không phải mức này.
15. Combo xét theo chính nó, không theo món bên trong. Hàng nhiều loại xét theo từng loại; thêm loại mới vào sản phẩm mà mọi loại cũ đều không bán ở một kênh thì loại mới cũng không bán ở đó.
16. Đổi một lần được nhiều món, nhiều kênh, tối đa 500 món. Gửi lại không đổi gì. Mỗi lần đổi thật có một dòng nhật ký nêu tên các món. Đây không phải đổi giá, nên quán chỉ cho chủ đặt giá thì quản lý vẫn đổi được.
17. **Khách quét QR** (bổ sung 25/12/2026) là một mức riêng, chỉ có hay không: tắt thì khách ở bàn không thấy và không gọi được món đó, nhân viên vẫn bán. Dùng cho món phải tư vấn, rượu mạnh, món nhân viên gọi hộ. Không phải kênh của đơn: đơn khách gọi vẫn là đơn Tại quán, giá tại quán, không áp giá sỉ. Tắt Tại quán thì khách QR cũng không thấy, dù mức QR đang bật.
18. **Tùy chọn theo kênh** (bổ sung 25/12/2026): mỗi tùy chọn (cỡ, topping) tắt được ở từng kênh, chung mọi cửa hàng; mặc định bán ở mọi kênh. Tắt Tại quán thì khách QR cũng không thấy. Tùy chọn tắt thì không hiện khi chọn kênh đó, và máy chủ từ chối. Nhóm bắt buộc không còn đủ tùy chọn ở một kênh thì món dùng nhóm đó không bán được ở kênh đó, dù mức của món đang bật; màn hình nói rõ lý do. Không đổi giá tùy chọn theo kênh: giá kênh đặt ở món.
18b. **Tùy chọn không bán ở một cửa hàng** (bổ sung 28/12/2026): chủ, quản lý của cửa hàng đó tắt hẳn; coi như tắt ở mọi kênh, chỉ tại cửa hàng này. Khác với báo hết: không ai thấy để chọn, và người báo hết không bật lại được.

## Quyền
| Việc | Ai |
|---|---|
| Tạo đơn qua kênh | Như đơn cùng loại: mang đi (chủ, quản lý, thu ngân, phục vụ), quầy (chủ, quản lý, thu ngân) |
| Ghi sàn thu hộ | Người thu tiền, có ca đang mở |
| Xem sàn còn nợ, đối soát, hủy đối soát | Chủ, quản lý của cửa hàng |
| Chọn hàng bán, đặt giá theo kênh, chung | Chủ, quản lý phụ trách mọi cửa hàng |
| Chọn hàng bán, đặt giá theo kênh, một cửa hàng | Chủ, quản lý cửa hàng đó |

## Tiêu chí chấp nhận
- AC1. Đơn quầy kênh Shopee mã "A1B2" → tên có "Shopee" và mã, giá theo kênh nếu có, kho trừ như đơn thường. Gửi lại → một đơn. Cùng mã đơn nội bộ, khác kênh hoặc khác mã sàn → 409 `ORDER_REUSED`.
- AC2. Mã sàn đã dùng → 409 `CHANNEL_CODE_USED`, kể cả hai người gửi cùng lúc. Đơn cũ đã hủy → dùng lại được. Cùng mã ở kênh khác, tenant khác → được.
- AC3. Đơn sàn thiếu mã, hoặc kênh không phải sàn mà có mã → 400.
- AC4. Sàn thu hộ: bill đủ tiền, kết ca không cộng vào tiền phải có và hiện riêng số này. Đơn tại quán → 409 `NOT_MARKETPLACE`. Quá số còn thiếu → 409 `OVERPAID`. Gửi lại → một lần thu.
- AC5. Hoàn đơn sàn → két không đổi, sàn nợ ít đi. Đổi hàng → 409 `CHANNEL_NO_EXCHANGE`.
- AC6. Đối soát 2 đơn tổng 500.000, nhận 450.000 → phí 50.000, hai đơn hết nợ. Gửi lại → một lần. Hai người đối soát cùng đơn cùng lúc → một người nhận 409 `PAYOUT_CHANGED`.
- AC7. Hủy đối soát → hai đơn nợ lại đủ. Hủy lần hai → không đổi gì. Hủy bản ghi hủy → 409.
- AC8. Hoàn sau đối soát → đơn nợ âm, chọn vào lần sau được.
- AC9. Báo cáo theo kênh cộng lại bằng tổng số bán.
- AC10. Thu ngân, phục vụ, kho đọc sổ sàn → 403. Cửa hàng, tenant khác → 404 hoặc rỗng.
- AC11. Giá theo kênh: quản lý một chi nhánh → 403. Bỏ giá riêng → về giá cửa hàng.
- AC12. Giá chung 250.000, cửa hàng 1 đặt 270.000 → đơn ở cửa hàng 1 là 270.000, cửa hàng 2 vẫn 250.000. Bỏ giá riêng → về 250.000. Quản lý chi nhánh khác → 404; thu ngân → 403. Lịch sử giá ghi cả cửa hàng và kênh; gửi lại không thêm dòng.
- AC13. Đơn ghi 9 ngày trước: mức 15 → không tô; mức 9 → tô; mức 10 → không. Đổi mức của đơn vị giao hàng không ảnh hưởng sàn.
- AC14. Tắt bán Áo trên Shopee → đơn Shopee có Áo bị 409 `ITEMS_UNAVAILABLE`, nêu tên món và tên kênh; đơn tại quầy và Lazada vẫn được. Bật lại → bán được.
- AC15. Cửa hàng 1 bật riêng trong khi mức chung là tắt → cửa hàng 1 bán được, cửa hàng 2 không. Đặt lại trùng mức chung → hết khác biệt, về sau theo mức chung.
- AC16. Tắt ở Web → trang đặt hàng không có món, gọi thẳng API bị từ chối. Tắt Tại quán → menu QR của cửa hàng đó không có món, cửa hàng khác vẫn có; nhóm không còn món nào thì ẩn.
- AC17. Loại mới của sản phẩm theo các loại cũ như quy tắc 15.
- AC18. Quản lý một chi nhánh đặt mức chung → 403, cửa hàng khác → 404; thu ngân → 403; món của tenant khác → 404 và không món nào đổi. Gửi lại → không thêm dòng nhật ký.
- AC19. Đổi giá kênh không làm mất mức bán, và ngược lại.
- AC20. Tắt ở Khách quét QR → menu QR không có món, gọi thẳng API bị 409; nhân viên vẫn lập đơn được. Lập đơn với kênh QR → 400 `QR_ONLY`; đặt giá cho QR → 400 `NOT_A_CHANNEL`.
- AC21. Tắt cỡ Lớn trên Shopee → đơn Shopee có cỡ Lớn bị 409 `ITEMS_UNAVAILABLE`, nêu tên món, tên tùy chọn, tên kênh; Lazada, tại quầy vẫn được. Tắt mọi cỡ của nhóm bắt buộc trên Shopee → thực đơn ghi món thiếu tùy chọn ở Shopee, đơn Shopee bị từ chối. Tắt ở Khách quét QR → menu QR không có tùy chọn đó, gọi thẳng API bị 409, nhân viên vẫn bán; thứ khách chọn được đều hết → món hiện là hết với khách.
- AC22. Quản lý cửa hàng 1 tắt cỡ Lớn → ở cửa hàng 1 không hiện, gọi thẳng API bị 409; cửa hàng 2 vẫn bán. Tắt nốt cỡ còn lại của nhóm bắt buộc → món báo thiếu tùy chọn ở mọi kênh, chỉ ở cửa hàng 1. Bật lại thì như cũ. Thu ngân → 403, quản lý cửa hàng khác → 404. Mỗi lần đổi một dòng nhật ký.

## Ca lỗi
Mất mạng sau khi bấm: gửi lại cùng mã. Hàng hết giữa lúc nhập: cả đơn bị từ chối, giỏ còn nguyên. Sàn trả thiếu một đơn: bỏ chọn đơn đó, nó ở lại danh sách.

## Lạm dụng
1. **Bán tiền mặt rồi ghi là đơn sàn để giữ tiền (F-01):** đơn nằm mãi ở "Sàn còn nợ" vì sàn không trả. Đơn chờ quá mức quán đặt (15 ngày nếu chưa đổi, xem dưới) được tô để chủ quán xem; mã bịa không có trên trang bán hàng của sàn. Thu ngân không xem và không đối soát được sổ này.
2. **Quản lý đối soát khống để che đơn ở điểm 1:** số tiền nhận thấp hơn hẳn, hiện thành phí cao; mọi lần có tên người ghi và nhật ký.
3. **Dùng một mã sàn cho nhiều đơn:** chặn ở database.
4. **Tenant, cửa hàng khác:** RLS, khóa ngoại ghép.
5. **Khách, đại lý:** không có đường vào các API này.
6. **Quản lý tắt bán để giấu hàng hoặc ép khách mua chỗ khác:** nhật ký có tên người, món, kênh, cửa hàng; chủ quán thấy số cửa hàng đang đặt khác mức chung. Tắt bán không giấu được doanh thu đã có.

## Dữ liệu và API
Migration V36: `sales_order.channel`, `channel_code` (duy nhất theo kênh, trừ đơn hủy); `channel_price`; `menu_price_change.channel`; `payment.channel`, cách thu `CHANNEL`; `channel_entry` (sổ, chỉ ghi thêm: `CHARGE`, `RETURNED`, `SETTLED`, `REVERSED`); `channel_payout`.

`PUT takeaways/{id}`, `PUT counter-sales/{id}` thêm `channel`, `channelCode`. Mới, dưới `/api/v1/stores/{storeId}`: `PUT orders/{id}/channel-payments/{id}`, `GET channel-accounts`, `GET channel-accounts/{channel}`, `GET|PUT channel-payouts`, `PUT channel-payouts/{id}/reversal`. Dưới `/api/v1/menu`: `GET channel-prices`, `PUT items/{id}/channel-prices/{channel}`.

Migration V58: `store_channel_price`, có RLS và khóa ngoại ghép. Dưới `/api/v1/stores/{storeId}/menu`: `GET channel-prices`, `PUT items/{id}/channel-prices/{channel}`. Đại lý đang vào hỗ trợ không đọc được phần này ([PAR-2](PAR-2-dai-ly-ho-tro.md)).

Migration V61: cột `listed` ở `channel_price` (mặc định có bán) và `store_channel_price` (trống là theo mức chung); hai bảng nhận thêm kênh `DIRECT`, chỉ để ghi `listed`, không ghi giá. API: `GET|PUT /api/v1/menu/channel-listings`, `PUT /api/v1/stores/{storeId}/menu/channel-listings`; thực đơn cửa hàng thêm `notSoldOn`.

Migration V69: hai bảng nhận thêm kênh `QR`, chỉ để ghi `listed`.

Migration V71: `menu_option.not_sold_on`, trống là mọi kênh. `PUT /api/v1/menu/option-groups/{id}` nhận `notSoldOn` ở từng tùy chọn; thực đơn cửa hàng thêm `notSoldOn` ở tùy chọn và `lacksOptionsOn` ở món.

Migration V82: `store_option.withheld`, mặc định có bán. `PUT /api/v1/stores/{storeId}/menu/options/{id}/withheld`; thực đơn cửa hàng thêm `withheld` ở tùy chọn.

## Dữ liệu cá nhân và pháp lý
Mã đơn sàn không phải dữ liệu cá nhân. Không lưu địa chỉ, số điện thoại người mua của sàn. Hóa đơn và thuế cho đơn sàn: **chưa xác minh**, chờ kế toán.

## Phát hành
Cột mới có mặc định `DIRECT`. Lùi bản được khi chưa có đơn kênh; đã có thì tiến sửa.

## Câu hỏi còn mở
- Món mới mặc định bán ở mọi kênh, để quán đang chạy không mất hàng trên màn hình; phiếu tạo món cho chọn kênh ngay lúc đó. Có cần đặt mặc định khác theo từng quán không?
- Tắt bán ở đây chưa gỡ hàng trên trang của sàn, vì chưa nối API.
- Mốc mặc định 15 ngày có đúng với chu kỳ của các sàn? **Chưa xác minh**. Từ 25/12/2026 quán tự đổi được ở Thiết lập (`CHANNEL_LATE`, 1–90 ngày, theo quán hoặc cửa hàng); máy chủ tính, chỉ người xem được sổ mới thấy.

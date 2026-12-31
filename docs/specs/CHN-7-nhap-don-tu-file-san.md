# CHN-7: Nhập đơn từ file Shopee, TikTok Shop

**Trạng thái:** chủ dự án duyệt ngày 30/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, kho, quyền, migration)

| Đợt | Gồm | Tình trạng |
|---|---|---|
| 1 | Ghép hàng, xem trước, ghi đơn, trừ kho, sàn thu hộ, R16, quyền, nhật ký: phần máy chủ | Xong ([kiểm thử 85](../kiem-thu/85-nhap-don-tu-file-san.md)) |
| 2 | Đọc file, màn hình nhập, giá kênh và ngày đặt ở trang đơn (AC1–AC3, phần màn hình của AC11, AC13, AC14, AC16) | Xong theo cấu trúc file từ nguồn công khai; **chưa thử với file thật** |

## Vấn đề
Đơn sàn đang phải gõ tay từng đơn ([CHN-0](CHN-0-ban-qua-kenh.md)): chọn hàng, gõ mã, bấm thu hộ. Shop có vài chục đơn mỗi ngày thì không ai gõ đủ, nên kho sai và sổ sàn còn nợ thiếu. Nối thẳng API (CHN-1, CHN-3) phải chờ sàn duyệt.

Ghi tay còn lấy **giá kênh trong Omnistock**. Sàn chạy khuyến mại thì giá thật khác đi, phần chênh bị tính nhầm vào phí sàn lúc đối soát.

## Phạm vi
**Làm:** đọc file đơn của Shopee, TikTok Shop; xem trước; ghép mã hàng của sàn với hàng trong Omnistock và nhớ lại; ghi hàng loạt đơn đã bán, trừ kho, ghi sàn thu hộ; báo đơn sàn đã hủy mà Omnistock đã ghi.

**Không làm:** gọi API sàn; đẩy tồn, giá lên sàn; in phiếu giao; tự hủy, tự trả hàng; file đối soát tiền (CHN-4); Lazada; GrabFood, ShopeeFood (món phải qua bếp); tùy chọn món, hàng bán theo cân.

## Luồng chính
1. Ở **Kênh bán**, bấm **Nhập đơn từ file**, chọn sàn. Tên cửa hàng sẽ trừ kho hiện rõ.
2. Chọn tệp, hoặc dán bảng chép từ Excel.
3. Lần đầu có mã hàng lạ thì chọn hàng tương ứng. Lần sau máy nhớ.
4. Xem trước: bao nhiêu đơn sẽ ghi, tổng tiền, đơn bỏ qua, đơn cần xem.
5. Bấm **Ghi 42 đơn**. Xong thì thấy số đơn đã ghi và từng đơn chưa ghi được kèm lý do.

## Quy tắc

### Đọc file
1. File đọc **trong trình duyệt**, không gửi lên máy chủ. Chỉ gửi mã đơn, ngày đặt, mã hàng và tên phân loại của sàn, số lượng, tiền. Tên, số điện thoại, địa chỉ người mua bị bỏ ngay lúc đọc.
2. Nhận `.xlsx`, `.csv` và bảng dán. Không chạy công thức. Tối đa 5 MB, 2.000 dòng, 500 đơn mỗi lần; tệp nén phình quá 50 MB thì dừng.
3. Nhận cột theo tên. Cột cần có: mã đơn, trạng thái, ngày đặt, mã hàng hoặc tên hàng, số lượng, tiền hàng. Thiếu hay lạ tên thì người dùng chỉ cột, trình duyệt nhớ cho lần sau; cột đã chỉ chỉ dùng cho chỗ máy không nhận ra, và luôn được nói ra ở phần xem trước. Các tên cột người mua đã biết không có trong danh sách để chỉ. Tên cột lấy từ nguồn công khai ở cuối trang, sửa lại khi có file thật.
4. Mã đơn là chữ. Mã bị Excel đổi thành `5,76E+17` là lỗi. Mã toàn số dài hơn 15 chữ số mà tận cùng bằng `000` trong bảng dán cũng báo lỗi, vì Excel làm mất số cuối; câu báo hướng dẫn chọn thẳng tệp tải từ sàn.
5. Các dòng cùng mã đơn gộp thành một đơn. Một dòng không đọc được thì **cả đơn** đó không ghi, đơn khác vẫn ghi.

### Đơn nào được ghi
6. Theo trạng thái trên sàn:

| Trạng thái | Làm |
|---|---|
| Đã xác nhận, chờ lấy hàng, đang giao, đã giao | Ghi |
| Chưa thanh toán, chờ xác nhận | Bỏ qua, nhập ở lần sau |
| Đã hủy, chưa có trong Omnistock | Bỏ qua |
| Đã hủy hoặc trả hàng, đã có trong Omnistock | Không tự sửa. Liệt kê ở **Cần trả hàng**, bấm vào mở đơn để lập phiếu trả |
| Trả hàng, chưa có trong Omnistock | Đưa vào **Cần xem**: file không nói chắc khách còn giữ hàng nào |
| Chữ lạ, kể cả ở trạng thái phụ của TikTok Shop | Đưa vào **Cần xem**, không ghi. Đơn đã ghi từ trước cũng vào đây, để xem đã hủy chưa |

7. Mã đơn đã có (gõ tay hay nhập trước) thì bỏ qua, không đổi gì. Nhập lại cùng file bao nhiêu lần cũng được.
8. Đơn đặt trên sàn quá 7 ngày thì **không chọn sẵn**, kèm câu "Có thể kho đã trừ". Người dùng tự chọn nếu đúng là chưa ghi.
9. Đơn ghi vào **ngày kinh doanh lúc nhập**, không lùi ngày bán. Ngày đặt trên sàn lưu riêng, hiện ở trang đơn.

### Ghép hàng
10. Tìm theo thứ tự: mã đã ghép trước đó → mã vạch trong Omnistock trùng đúng mã hàng của sàn → người dùng chọn. Không tự ghép theo tên gần giống.
11. Mã hàng của sàn trống thì dùng tên hàng kèm tên phân loại làm khóa.
12. Một mã trên sàn ghép với **một** hàng và một số lượng ("Combo 3 hộp" là 3 hộp). Bộ gồm nhiều hàng khác nhau thì tạo combo trong Omnistock rồi ghép vào combo đó.
13. Ghép chung cho mọi cửa hàng, riêng từng sàn. Sửa ghép chỉ áp cho đơn nhập sau. Mỗi lần ghép, sửa có nhật ký.
14. Đơn còn mã chưa ghép thì chưa ghi, nằm ở **Cần ghép**, có số đếm. Không đơn nào biến mất mà không có lý do.
15. Hàng đã ngừng bán, hoặc đang tắt ở kênh đó, thì đơn báo lỗi và nêu tên hàng. Tồn không đủ **không chặn**, như bán ở quầy: hàng đã bán trên sàn rồi.

### Tiền
16. Đơn nhập từ file lấy **giá trong file**: tiền hàng sau giảm giá của shop, **trước** phần sàn tự tài trợ, không gồm phí giao. Đây là số sàn phải trả trước khi trừ phí.
17. Đây là ngoại lệ có chủ ý của luật "máy khách chỉ gửi mã và số lượng", vì giá do sàn chốt. Máy chủ vẫn tự cộng tổng, và lưu cả **giá kênh lúc nhập** để so.
18. Tiền dòng không chia hết cho số lượng thì tách hai dòng cùng hàng, tổng đúng bằng số trong file. Ví dụ 3 cái, 100.000 ₫ → 2 cái × 33.333 ₫ và 1 cái × 33.334 ₫.
19. File có voucher của shop cho cả đơn thì ghi thành giảm giá toàn đơn, lý do "Voucher shop trên sàn". Voucher của sàn không trừ.
20. Tổng tự cộng khác tổng hàng ghi trong file (nếu file có) thì đơn vào **Cần xem**, không ghi. Ở trình duyệt: TikTok Shop so với `SKU Subtotal After Discount` cộng phần sàn trợ giá; Shopee so với `Giá ưu đãi` khi cột đó có số.
21. Giá trong file thấp hơn giá kênh từ **30%** thì tô ở phần xem trước và vào sổ cảnh báo của chủ quán (R16). Vẫn ghi được. Xét từng dòng và cả đơn sau voucher, để voucher không che được. Mỗi **lần nhập** chỉ một cảnh báo, cộng dồn số đơn, để đợt khuyến mại không thành trăm dòng.
22. Mỗi đơn ghi trọn trong một transaction: tạo đơn quầy, trừ kho, sàn thu hộ, giao, đóng đơn. Lỗi ở bước nào thì đơn đó không để lại gì. Đơn 0 ₫ sau giảm giá: không ghi, đưa vào **Cần xem**.
23. Vẫn cần ca đang mở như CHN-0. Két không đổi. Đơn không tích điểm, không dùng voucher của quán.
24. Hàng có ghi serial thì đơn vẫn ghi; trang đơn hiện còn thiếu serial như [INV-11](INV-11-serial-bao-hanh.md).

## Quyền
Thêm việc **Nhập đơn từ file sàn** vào danh sách việc của vai trò riêng ([TEN-11](TEN-11-vai-tro-rieng.md)).

| Việc | Ai |
|---|---|
| Nhập đơn | Chủ, quản lý của cửa hàng, có ca đang mở |
| Ghép hàng, sửa ghép | Chủ, quản lý phụ trách mọi cửa hàng |
| Xem cảnh báo R16 | Chủ quán |

Thu ngân không có quyền này, vì đây là đường duy nhất đặt giá ngoài thực đơn. Thu ngân vẫn gõ tay từng đơn theo giá kênh.

## Tiêu chí chấp nhận
- AC1. File mẫu Shopee và TikTok Shop → đúng số đơn, dòng, tổng tiền. `.xlsx` và `.csv` cùng nội dung → cùng kết quả. Cột đảo thứ tự → vẫn đúng.
- AC2. Mã đơn dạng `E+17`, thiếu cột, tệp hỏng, tệp trống, quá 2.000 dòng, tệp nén phình quá 50 MB → báo rõ cách sửa, không gửi gì lên máy chủ.
- AC3. Yêu cầu gửi đi không chứa tên, số điện thoại, địa chỉ người mua có trong file.
- AC4. 42 đơn hợp lệ → 42 đơn kênh Shopee đã xong; kho trừ đúng một lần; sàn nợ thêm đúng tổng; két không đổi.
- AC5. Gửi lại cùng yêu cầu, nhập lại cùng file, hai người nhập cùng file cùng lúc → mỗi mã một đơn, kho và sổ sàn không tăng thêm.
- AC6. Một đơn lỗi trong lô → đơn đó không để lại đơn, kho, tiền; các đơn khác vẫn ghi. Kết quả trả lý do của từng đơn.
- AC7. Mã chưa ghép → đơn không ghi. Ghép rồi nhập lại → ghi được. Lần sau tự nhận.
- AC8. Mã sàn trùng đúng mã vạch → tự ghép. Tên giống mà mã khác → không tự ghép.
- AC9. Ghép "Combo 3" với 3 hộp, bán 2 combo → kho trừ 6 hộp, tiền dòng đúng bằng file.
- AC10. Tiền dòng chia không hết, với số lượng và số tiền ngẫu nhiên → tổng các dòng luôn bằng số trong file.
- AC11. Giá file 200.000 ₫, giá kênh 250.000 ₫ → đơn 200.000 ₫, trang đơn hiện giá kênh. Đổi giá kênh sau đó → đơn không đổi.
- AC12. Giá thấp hơn giá kênh đúng 30% → có R16; thấp hơn 29% → không.
- AC13. Đơn đã hủy trên sàn mà đã ghi → nằm ở Cần trả hàng; đơn, kho, tiền không đổi. Trạng thái lạ → Cần xem.
- AC14. Đơn đặt 8 ngày trước → không chọn sẵn; 6 ngày → chọn sẵn.
- AC15. Chưa mở ca → 409, không đơn nào được ghi. Thu ngân, phục vụ → 403. Cửa hàng khác, tenant khác → 404; ghép với hàng của tenant khác → 404.
- AC16. Đối soát ([CHN-0](CHN-0-ban-qua-kenh.md)) chọn được các đơn vừa nhập bằng cách dán cột mã.
- AC17. 500 đơn, mỗi đơn 3 dòng → xong dưới 60 giây trên máy dev; số câu lệnh mỗi đơn không tăng theo cỡ lô.

## Ca lỗi
- **Mất mạng giữa chừng:** trình duyệt gửi từng lô 50 đơn; bấm lại thì đơn đã ghi được bỏ qua.
- **Ca bị đóng giữa chừng:** các đơn còn lại báo chưa mở ca, đơn đã ghi giữ nguyên.
- **Giá kênh, ghép hàng vừa đổi lúc đang xem trước:** máy chủ dùng ghép mới nhất; khác thứ đang hiện thì từ chối đơn đó và báo tải lại.
- **Nhập nhầm cửa hàng:** không có nút hủy cả lô, phải trả từng đơn. Vì vậy tên cửa hàng hiện ngay trên nút ghi khi quán có từ hai cửa hàng.

## Lạm dụng
1. **Sửa file để hạ giá, lấy hàng ra ngoài (F-01, F-12):** thu ngân không nhập được; giá thấp vào R16 và nhật ký có tên người nhập; đơn vẫn treo ở "sàn còn nợ" tới khi đối soát. **Không chặn hết:** quản lý vừa nhập vừa tự đối soát được, và giảm dưới 30% thì không có cảnh báo. Chủ quán so với trang bán hàng của sàn.
2. **Bịa mã đơn để hợp thức hóa hàng mất:** như CHN-0, đơn quá hạn được tô.
3. **Ghép sai có chủ ý** (bán áo đắt, trừ kho áo rẻ): nhật ký ghép có hàng cũ, hàng mới, tên người; kiểm kê lệch theo từng loại.
4. **Tệp độc:** đọc chữ trong trình duyệt, giới hạn cỡ sau giải nén, không chạy công thức; tên hàng hiện như chữ thường.
5. **Tenant, cửa hàng khác:** RLS, khóa ngoại ghép. **Khách, đại lý:** không có đường vào.
6. **Giấu doanh thu bằng cách không nhập:** phần mềm không biết đơn chưa nhập. Màn nhập nêu số đơn bị bỏ qua và lý do, nhật ký lưu các số đó.

## Dữ liệu và API
Migration mới (số kế tiếp lúc làm):
- `channel_item`: `channel`, `code` (khóa đã chuẩn hóa), `label`, `item_id`, `quantity`, `version`; duy nhất `(tenant_id, channel, code)`; RLS, khóa ngoại ghép tới `menu_item`. Đây cũng là bảng ghép SKU mà CHN-2 sẽ dùng.
- `channel_import`: lần nhập, cửa hàng, sàn, người, số bỏ qua. Chỉ ghi thêm. Số đơn đã ghi đếm từ `sales_order`, không lưu lại, vì lô gửi nhiều lần.
- `sales_order`: thêm `channel_ordered_at`, `channel_import_id`, trống với đơn cũ.
- `order_line`: thêm `channel_list_price`, là giá kênh lúc nhập.

API, dưới `/api/v1`:
- `GET menu/channel-items/{channel}`, `PUT menu/channel-items/{channel}`: đọc, lưu ghép theo lô.
- `POST stores/{storeId}/channel-imports/preview`: gửi mã đơn, mã hàng; trả đơn nào đã có, ghép ra hàng gì, giá kênh. Không ghi gì.
- `PUT stores/{storeId}/channel-imports/{id}/orders`: tối đa 50 đơn; trả kết quả từng đơn. Mã đơn nội bộ sinh một lần ở trình duyệt; chỉ mục `sales_order_market_code` sẵn có chặn trùng.

Phần ghi nằm ở module `payment`, gọi `ordering` qua interface công khai, vì `ordering` không biết `payment`. Thứ tự khóa giữ như cũ: đơn → ca → sổ sàn → nhật ký.

Đọc `.xlsx` bằng phần giải nén có sẵn của trình duyệt, không thêm thư viện. Trình duyệt cũ không hỗ trợ thì hướng dẫn dán bảng.

## Dữ liệu cá nhân và pháp lý
Không lưu thông tin người mua. Mã đơn sàn đã lưu từ CHN-0. Hóa đơn, thuế và doanh thu ghi nhận theo giá nào khi sàn trợ giá: **chưa xác minh**, chờ kế toán.

## Phát hành
Chỉ thêm bảng và cột có thể trống, đơn cũ không đổi. Lùi bản được: bản cũ đọc đơn nhập như đơn sàn thường. R16 bật sẵn như các luật khác; ở quán thí điểm thì tắt công tắc hai tuần đầu và so bằng nhật ký, vì mỗi đơn đã ghi cả tổng tiền lẫn tổng theo giá kênh. Theo dõi: tỷ lệ đơn ghi được ngay, số mã phải ghép tay, số lần nhập lỗi.

Xong thì viết thêm vào [bài 17](../huong-dan/17-kenh-ban.md), chụp ảnh, ghi kết quả ở `docs/kiem-thu/`.

## Cấu trúc file, tìm ngày 30/12/2026
Chủ dự án không có file mẫu. Dưới đây là phần tìm được từ nguồn công khai; **chưa ai trong dự án mở file thật**.

| Nguồn | Tin tới đâu |
|---|---|
| [TikTok Shop Academy, Exporting Orders](https://seller-sg.tiktok.com/university/essay?knowledge_id=1955916023072514&lang=en) | Chính thức, bản Singapore: tên và nghĩa các cột hay dùng |
| [WorldFirst, quy cách file TikTok US Shop](https://www.worldfirst.com.cn/content/articles/b2c_portal/tiktok-us-shop-file-specifications) | Bên thứ ba, 2024, bản Mỹ: đủ hàng tiêu đề, dòng giải thích và công thức |
| [Dự án mã mở ONE, PR 359](https://github.com/tinhocthanhduc-dotcom/ONE_AI_COMPANY/pull/359) | Bên thứ ba: nói đã đối chiếu hai file thật ở Việt Nam ngày 17/12/2026; test dùng tiêu đề thật, giá trị giả. Nguồn **duy nhất** cho Shopee. Chỉ lấy dữ kiện, không chép mã |

| | Shopee | TikTok Shop |
|---|---|---|
| Mã đơn | `Mã đơn hàng` | `Order ID`, 18 chữ số, phải giữ là chữ |
| Trạng thái | `Trạng Thái Đơn Hàng`, `Trạng thái Trả hàng/Hoàn tiền` | `Order Status`, `Order Substatus`, `Cancelation/Return Type` |
| Ngày đặt | `Ngày đặt hàng`, `2026-12-01 10:00` | `Created Time`, `17/12/2026 15:30:32` |
| Mã hàng | `SKU phân loại hàng`; trống thì `SKU sản phẩm`, chỉ khi hàng không có phân loại, vì mã đó chung cho mọi phân loại | `Seller SKU` |
| Tên, phân loại | `Tên sản phẩm`, `Tên phân loại hàng` | `Product Name`, `Variation` |
| Số lượng | `Số lượng` | `Quantity` |
| **Tiền dòng** (quy tắc 16) | `Giá gốc` × `Số lượng` − `Tổng số tiền được người bán trợ giá`. Cột `Giá ưu đãi` có thể trống | `SKU Subtotal Before Discount` − `SKU Seller Discount` |
| Voucher shop cả đơn | `Mã giảm giá của Shop`, **lặp ở mọi dòng**, chỉ lấy một lần | Không thấy cột riêng |

Bẫy khi đọc:
- TikTok: `SKU Subtotal After Discount` đã trừ cả phần sàn tài trợ. Dùng thẳng cột này là ghi thiếu tiền sàn nợ. `Order Amount` là số khách trả, gồm phí giao.
- TikTok: dưới hàng tiêu đề có thể có một dòng giải thích ("Platform unique order ID."), phải bỏ. Trong `.xlsx`, mỗi ô nằm trong một thẻ `<row>` riêng cùng số dòng, phải gộp lại; tổng số ô vẫn phải có trần.
- TikTok ở Việt Nam: tiêu đề tiếng Anh, trạng thái tiếng Việt. Có bản để ngày kiểu Mỹ và tiền kiểu `VND 180,000`, nên ngày nào đọc được hai cách thì xét cả cột, không đoán từng ô.
- Shopee: hai cột chỉ khác một chữ hoa, `Tổng số tiền Người mua thanh toán` (của dòng) và `Tổng số tiền người mua thanh toán` (của đơn). So tên cột không phân biệt hoa thường là lẫn.
- Shopee: `Tổng giá trị đơn hàng (VND)` không bằng tổng tiền dòng, nên **không** dùng cho quy tắc 20.

Trạng thái đã thấy: Shopee `Hoàn thành`, `Đã giao`, câu dài "Người mua xác nhận đã nhận được hàng, tuy nhiên… Trả hàng/Hoàn tiền tới ngày…" (là đã giao, **không** phải trả hàng); cột trả hàng `Đã Chấp Thuận Yêu Cầu`, `Yêu cầu bị từ chối`. TikTok `Đã hoàn tất`, `Đã vận chuyển`, `Đang trung chuyển`, `Đã hủy`; loại `Cancel`, `Return/Refund`.

**Chưa xác minh:**
- Chữ Shopee ghi trong file cho đơn chờ xác nhận, chờ lấy hàng, đang giao, đã hủy; chữ TikTok ghi cho đơn chưa trả tiền, chờ gửi. Gặp chữ lạ thì vào **Cần xem** (quy tắc 6), không ghi sai.
- Giảm giá combo do shop chịu ở Shopee nằm ở cột nào, có trong `Tổng số tiền được người bán trợ giá` không. Nếu nằm riêng thì đơn combo bị ghi thừa tiền.
- `SKU Seller Discount` của TikTok đã gồm voucher của shop chưa.
- Đủ hàng tiêu đề của file Shopee; tên cột TikTok khi Seller Center để tiếng Việt.

Quán đầu tiên nhập file thật phải so tổng tiền với trang bán hàng của sàn trước khi tin số.

**Giả định, đổi được khi duyệt:** giá lấy theo file thay vì giá kênh; chỉ chủ và quản lý được nhập; mức cảnh báo 30%; mốc 7 ngày.

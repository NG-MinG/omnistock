# ORD-5: Phí giao theo km, chọn địa chỉ có gợi ý

**Trạng thái:** Đã duyệt 28/12/2026, bản đồ TrackAsia; code chờ người đọc từng dòng · **Mức rủi ro:** Đỏ (tiền, đường công khai, migration, dữ liệu cá nhân, gọi ra ngoài) · **Người duyệt:** chủ dự án

Nối tiếp [ORD-3](ORD-3-web-dat-hang-va-giao.md). Mọi quy tắc ở đó giữ nguyên, trừ chỗ ghi ở đây.

## Vấn đề
- Phí giao đang theo khu vực do khách tự chọn. Khách ở xa chọn khu vực gần thì máy không biết; nhân viên phải tự nhìn địa chỉ rồi gọi lại, hoặc chịu lỗ chuyến đó.
- Khách gõ địa chỉ tay nên thiếu phường, sai tên đường; người giao phải gọi hỏi.
- Quán muốn "3 km đầu 15.000, xa quá 8 km không giao" thì chưa đặt được cho đúng.

## Phạm vi
Làm: quán chọn cách tính phí theo khu vực hoặc theo km; vị trí cửa hàng; bậc phí theo km và khoảng cách xa nhất; miễn phí giao có giới hạn km; khách chọn địa chỉ từ gợi ý; quãng đường và phí hiện trước khi gửi; cách xử lý khi dịch vụ bản đồ hỏng; trần số lần gọi để không phát sinh chi phí.

Không làm lần này:
- **Bản đồ để ghim vị trí, nút "vị trí của tôi".** Bản đồ cần thêm thư viện nặng và mở CSP cho tên miền ngoài. Định vị trên máy khách kéo theo quy định riêng về dữ liệu vị trí. Xét lại khi số liệu cho thấy nhiều khách không tìm được địa chỉ.
- Phí theo giờ cao điểm, thời tiết, cân nặng; tự báo giờ tới; tối ưu đường đi nhiều đơn; lấy phí từ đơn vị giao hàng ngoài.

## Quy tắc
1. Mỗi cửa hàng chọn **một** cách tính: theo khu vực (như hiện nay, mặc định) hoặc theo km. Đổi qua lại không mất phần đã đặt của cách kia.
2. Muốn bật theo km phải có **vị trí cửa hàng**, do chủ hoặc quản lý chọn từ gợi ý, và ít nhất một bậc phí. Tỉnh, thành của vị trí này được ghép vào chữ khách gõ khi hỏi bản đồ, trừ khi khách đã ghi tỉnh, thành: hỏi "227 Nguyễn Văn Cừ" mà không kèm thì bản đồ trả Nghệ An trước (thử 28/12/2026).
3. **Bậc phí:** 1 tới 10 bậc "tới N km: phí X". Số km là số nguyên từ 1 tới 50, bậc sau lớn hơn bậc trước. Phí 0 tới 1.000.000đ, không bắt buộc tăng dần. Bậc cuối là **khoảng cách xa nhất** quán giao.
4. Quãng đường là đường đi xe máy từ cửa hàng tới khách do dịch vụ bản đồ trả về, tính bằng **mét, số nguyên**, không làm tròn trước khi chọn bậc. Đúng 3.000 m thuộc bậc "tới 3 km", 3.001 m thuộc bậc sau. Màn hình ghi "2,4 km".
5. Phí là phí của bậc, không nhân với số km. Không có số lẻ nên không cần làm tròn tiền.
6. **Miễn phí giao** từ một mức tiền món như hiện nay, thêm giới hạn "trong N km" không bắt buộc. Ngoài giới hạn thì tính phí thường.
7. **Máy chủ báo quãng đường, trình duyệt không được gửi số km.** Khi khách chọn địa chỉ, máy chủ hỏi bản đồ rồi trả một **phiếu báo phí** có chữ ký: cửa hàng, máy của khách, địa chỉ, quãng đường, hạn 30 phút. Lúc đặt, máy chủ kiểm chữ ký rồi tự tính phí theo bậc phí **đang có hiệu lực**. Phí khác số khách thấy → `TOTAL_CHANGED` như cũ.
8. Địa chỉ trên đơn là địa chỉ trong phiếu báo phí, cộng một ô riêng "Số nhà, hẻm, tầng" khách gõ thêm. Khách không sửa được phần đã tính phí.
9. Không tìm được đúng số nhà thì khách chọn tên đường gần nhất rồi ghi số nhà vào ô riêng. Vẫn không có thì gọi cửa hàng; trang hiện số điện thoại.
10. **Bản đồ hỏng hoặc hết hạn mức** (lỗi mạng, quá giờ, sai khóa, hết trần): máy chủ, không phải khách, quyết định chuyển sang khu vực. Cửa hàng có đặt khu vực thì khách chọn khu vực và gõ địa chỉ như cũ, đơn ghi rõ "chưa đo được quãng đường". Không có khu vực thì tạm ngưng giao tận nơi, vẫn nhận đơn đến lấy. **Địa chỉ quá xa, không có đường tới, hay mã địa chỉ sai không phải là bản đồ hỏng:** khách không được chuyển sang khu vực, nếu không thì chỉ cần chọn một nơi thật xa là được phí rẻ.
11. Phí đã báo trên đơn đã đặt không đổi, kể cả khi quán đổi bậc phí hay vị trí sau đó.
12. Quán đổi vị trí thì phiếu báo phí cũ hết hiệu lực ngay.
13. Phí giao vẫn nằm ở mục phụ thu của đơn: không giảm giá, không chịu phí dịch vụ, không tích điểm, báo cáo ghi riêng ([08](../08-nghiep-vu-chuan.md), mục 3).

## Luồng chính
1. Quản lý mở **Trang đặt hàng**, chọn "Theo km", tìm địa chỉ cửa hàng, đặt các bậc. Có ô thử một địa chỉ để xem ra bao nhiêu km và phí.
2. Khách chọn **Giao tận nơi**, gõ từ 3 chữ, chọn một gợi ý. Tổng tiền đổi ngay, kèm "2,4 km".
3. Khách ghi số nhà, tên, số điện thoại rồi gửi.
4. Nhân viên thấy địa chỉ, quãng đường, phí khi nhận đơn. Người giao thấy địa chỉ và quãng đường.

## Quyền
| Việc | Ai |
|---|---|
| Đặt cách tính, vị trí, bậc phí, thử địa chỉ | Chủ, quản lý của cửa hàng (dòng "Mở trang đặt hàng, đặt phí giao" đã có ở bảng quyền) |
| Xem quãng đường trên đơn | Người đang xem được đơn web đó |

## Tiêu chí chấp nhận
- AC1. Bật theo km mà thiếu vị trí hoặc thiếu bậc → 400. Bậc trùng km, giảm km, quá 10 bậc, km ngoài 1–50, phí âm → 400. Thu ngân lưu → 403. Hai người sửa cùng lúc → 409 `EDIT_CONFLICT`.
- AC2. Bậc 3 km 15.000đ, 5 km 25.000đ, 8 km 40.000đ: 3.000 m → 15.000đ; 3.001 m → 25.000đ; 8.000 m → 40.000đ; 8.001 m → 409 `TOO_FAR`, không tạo đơn.
- AC3. Miễn phí từ 200.000đ trong 5 km: đơn 200.000đ cách 5.000 m → phí 0; cách 5.001 m → 40.000đ.
- AC4. Phiếu báo phí bị sửa một ký tự, của cửa hàng khác, tenant khác, máy khác, hoặc quá 30 phút → 409 `QUOTE_GONE`, không tạo đơn.
- AC5. Quán đổi bậc phí sau khi khách xem → 409 `TOTAL_CHANGED`. Quán đổi vị trí → 409 `QUOTE_GONE`. Đơn đã đặt trước đó giữ nguyên phí.
- AC6. Cửa hàng đang tính theo km mà yêu cầu gửi mã khu vực thay cho phiếu → 409 `QUOTE_NEEDED`. Cửa hàng theo khu vực: mọi tiêu chí của ORD-3 vẫn đạt.
- AC7. Bản đồ trả lỗi hoặc một lượt hỏi quá 3 giây → khách nhận danh sách khu vực kèm phiếu "chưa đo được"; đặt được; đơn không có quãng đường. Cửa hàng không có khu vực → 409 `DELIVERY_UNAVAILABLE`, đến lấy vẫn đặt được.
- AC7b. Địa chỉ cách cửa hàng xa hơn bậc cuối theo đường chim bay → 409 `TOO_FAR` mà không gọi đo đường. Không có đường tới → `TOO_FAR`. Mã địa chỉ không có thật → 409 `PLACE_GONE`. Cả ba không được trả phiếu "chưa đo được".
- AC8. Gửi lại cùng mã đơn sau khi phiếu đã hết hạn → vẫn trả đơn cũ, không tạo đơn thứ hai, không gọi bản đồ.
- AC9. Quá trần trong ngày của cửa hàng → không gọi bản đồ nữa, xử lý như AC7; cửa hàng khác không bị ảnh hưởng. 20 yêu cầu cùng lúc ở sát trần → không vượt trần.
- AC10. Không có câu SQL nào đang mở transaction khi gọi bản đồ. Test dùng máy chủ giả trả chậm.
- AC11. Log, nhật ký, địa chỉ URL của Omnistock không chứa địa chỉ khách hay khóa bản đồ.
- AC12. Đơn xong quá 30 ngày → địa chỉ bị xóa như ORD-3; quãng đường được giữ. Không bảng nào có tọa độ của khách.
- AC13. Ở 390 px: chọn địa chỉ không quá 2 chạm sau khi gõ; dùng được bằng bàn phím và trình đọc màn hình.

## Ca lỗi
- **Gõ nhanh:** chờ 400 ms sau phím cuối mới hỏi, bỏ kết quả của lần gõ cũ.
- **Mất mạng khi đang hỏi phí:** giữ địa chỉ đã chọn, có nút thử lại; chưa có phí thì chưa gửi được đơn.
- **Bản đồ trả đường vô lý:** quãng đường dưới 0, hoặc ngắn hơn đường chim bay quá 200 m, coi như bản đồ hỏng (AC7). Cho lệch 200 m vì bản đồ kéo điểm về mặt đường gần nhất.
- **Bản đồ hỏng liên tục:** 5 lỗi liền thì ngưng gọi 60 giây.

## Lạm dụng
1. **Khách chọn địa chỉ gần để trả phí rẻ rồi ghi nơi khác vào ô số nhà.** Không chặn hết được. Hai phần hiện tách nhau trên màn nhận đơn; quán từ chối hoặc báo "không giao được". Đây là rủi ro còn lại.
2. **Khách làm cho bản đồ "hỏng" để được chọn khu vực rẻ:** khách không tự chuyển được, chỉ máy chủ chuyển. Hết trần trong ngày thì có thể, nên màn đơn ghi "chưa đo được quãng đường" để quán nhìn lại.
3. **Gọi dồn để đốt tiền bản đồ:** chỉ gọi khi có mã trang đúng và trang đang nhận đơn giao theo km; giới hạn theo máy, theo địa chỉ mạng, theo cửa hàng mỗi ngày; trần chung của Omnistock mỗi ngày. Mã máy do khách tự đặt nên giới hạn theo địa chỉ mạng mới là cái chặn thật. Số ở mục Dữ liệu.
4. **Dùng trang của quán làm dịch vụ bản đồ miễn phí:** như điểm 3; API chỉ trả nhãn địa chỉ và quãng đường, không trả tọa độ.
5. **Nhân viên sửa bậc phí cho người quen:** chỉ chủ, quản lý; nhật ký ghi bậc cũ và mới.
6. **Đại lý:** vào hỗ trợ theo [PAR-2](PAR-2-dai-ly-ho-tro.md) chỉ xem. **Tenant khác:** RLS; phiếu báo phí gắn tenant và cửa hàng trong chữ ký.

## Dữ liệu và API
**Migration V83**
- `web_shop` thêm `fee_by` (`ZONE`, `DISTANCE`, mặc định `ZONE`), `place` jsonb (nhãn, tỉnh thành, tọa độ của cửa hàng, tính bằng phần triệu độ để không có số lẻ), `distance_fees` jsonb, `free_ship_within_km`. Ràng buộc: `DISTANCE` thì phải có vị trí và bậc.
- `web_order` thêm `distance_m` (chỉ ghi lúc tạo) và `address_detail` (phần khách tự gõ, xóa cùng địa chỉ), đều cho phép trống.
- Bảng mới `map_usage (tenant_id, store_id, day, calls)`: đếm lượt gọi mỗi ngày, có RLS và khóa ngoại ghép. Tăng bằng một câu lệnh có điều kiện, vượt trần thì không tăng. Tăng **trước** khi gọi, trong transaction riêng.

**Phiếu báo phí không lưu ở database.** Nó là chuỗi ký HMAC-SHA256 bằng khóa của máy chủ. Tenant, cửa hàng, máy khách, vị trí cửa hàng được trộn vào chữ ký mà không nằm trong phiếu. Nhờ vậy khách vãng lai không ghi được gì vào database và không có địa chỉ bỏ dở nằm lại. Tọa độ khách chỉ có trong bộ nhớ lúc tính. Đã cân nhắc bảng `delivery_quote`: bị loại vì phải dọn địa chỉ của khách không đặt.

**API công khai**, header `X-Shop-Code`. Dùng `POST` để địa chỉ không nằm trong URL:
- `POST /api/v1/public/shop/places` nhận chữ khách gõ, trả tối đa 5 gợi ý (mã, nhãn); nhãn là tên địa điểm rồi tới địa chỉ, không có hai nhãn trùng nhau; bản đồ hỏng thì trả danh sách trống kèm phiếu "chưa đo được".
- `POST /api/v1/public/shop/delivery-quotes` nhận mã gợi ý, trả nhãn, quãng đường, phí, mức được miễn phí, phiếu báo phí.
- `PUT /api/v1/public/shop/orders/{id}` thêm `quote`, `addressDetail`, đều không bắt buộc để trang cũ đang mở vẫn gửi được đơn theo khu vực.

**API quản lý**, dưới `/api/v1/stores/{storeId}`: `GET|PUT web-shop` thêm trường mới; `POST web-shop/places` (gợi ý), `POST web-shop/place` (lấy vị trí của một gợi ý), `POST web-shop/distance-checks` (thử một địa chỉ với vị trí đang nhập, trước khi lưu).

**Gọi ra ngoài.** Interface `MapProvider` trong module `webshop`, ba hàm: gợi ý, lấy vị trí, đo đường. Đổi nhà cung cấp là viết thêm một lớp. Địa chỉ gọi lấy từ cấu hình; hạn kết nối 1 giây, mỗi lượt 3 giây; giới hạn dung lượng trả về; không theo chuyển hướng. Khóa chỉ ở máy chủ nên **CSP của trang khách không đổi**. Không cần hàng đợi của [ADR-0010](../adr/0010-hang-doi-viec-sau-commit.md) vì khách đang chờ kết quả, hỏng thì chuyển sang khu vực.

**Trần, đều là giả định:** 30 lượt mỗi phút một máy, 120 lượt mỗi phút một địa chỉ mạng; 1.000 lượt mỗi ngày một cửa hàng (tối đa khoảng 15.000đ), đổi được ở Thiết lập từ 100 tới 5.000; trần chung 20.000 lượt mỗi ngày, đếm trong bộ nhớ của từng bản API nên khởi động lại thì đếm lại từ đầu. Một lần tính phí tốn 2 lượt, mỗi lần gợi ý 1 lượt. Quán tập huấn tính chung trần.

## Nhà cung cấp: TrackAsia
Chủ dự án chọn 28/12/2026, ghi là "map asia"; tìm chỉ ra một dịch vụ khớp là TrackAsia (track-asia.com, Công ty TNHH Công nghệ Global ADVN). Bản trước đề xuất Vietmap. Số liệu đọc từ trang chính thức ngày 28/12/2026.

| | TrackAsia | Vietmap |
|---|---|---|
| Gợi ý, lấy vị trí, đo đường | 15đ mỗi lượt khi dưới 200.000 lượt [1] | 50đ mỗi lượt [6] |
| Gói tháng nhỏ nhất | 500.000đ: 100.000 lượt gợi ý, lấy vị trí; phần đo đường ghi 20.000 ở trang chủ nhưng 10.000 ở trang giải pháp [1][2] | Không xem |
| Miễn phí | 3.000 lượt thử [1] | 60.000 lượt [6] |
| Đường xe máy | Có, `mode=motorcycling` [3] | Có |
| Địa giới sau 1/7/2025 | Có, `new_admin=true` [3] | Có |
| Hóa đơn VAT, trả bằng đồng | Có [4] | Có |
| Nơi xử lý câu hỏi | **Cả trong nước và nước ngoài** [5] | Không thấy ghi |

**Chi phí một lần khách tính phí**, giả định 6 lượt gợi ý, 1 lần lấy vị trí, 1 lần đo: 8 lượt = **120đ** (Vietmap 400đ). 10.000 lần mỗi tháng khoảng 1.200.000đ trả theo lượt. Khách bỏ dở cũng tốn.

**Đã gọi thử** bằng khóa công cộng dành cho xem tài liệu, chỉ với địa chỉ công cộng:
- Gợi ý, lấy vị trí, đo đường xe máy đều chạy. Quãng đường là mét, số nguyên (3.528 m cho một tuyến trong TP.HCM).
- Tham số `location` **không** kéo kết quả về gần cửa hàng; ghép tên tỉnh, thành thì đúng (quy tắc 2).
- Trả lời thường trong 0,3–1,6 giây, lần đầu 4,0 giây. Lần chậm như vậy sẽ bị coi là hỏng.
- Sai khóa: 401. Mã địa chỉ sai: 400 `INVALID_REQUEST`. Không có kết quả: 200 `ZERO_RESULTS`.

**Điều khoản phải theo** [4]: khóa máy chủ không để lộ ra trình duyệt; không lấy dữ liệu hàng loạt; không bán lại như dịch vụ API; `public_key` không dùng cho bản chạy thật. Thiết kế này chỉ giữ nhãn địa chỉ của đơn đã đặt, không giữ kết quả gợi ý.

**Trước khi chạy thật:**
- Chủ dự án tự đăng ký, tự đặt khóa vào cấu hình.
- Hỏi TrackAsia bằng văn bản: có được phục vụ nhiều quán dưới một tài khoản không; được giữ nhãn địa chỉ trên đơn không; có giữ chữ khách gõ không, ở nước nào; có thể chỉ xử lý trong nước không; hạn mức đo đường của gói 500.000đ.
- Đo 50 địa chỉ thật ở TP.HCM, Hà Nội và một tỉnh, có hẻm và chung cư. Đạt khi ít nhất 45 địa chỉ có gợi ý đúng đường trong 5 kết quả đầu, và quãng đường lệch không quá 10% so với đi thật hoặc bản đồ đối chiếu. **Chưa đo.**

## Dữ liệu cá nhân và pháp lý
- Chữ khách gõ và địa chỉ đã chọn được gửi cho nhà cung cấp bản đồ. Không gửi tên, số điện thoại, món, mã đơn. Trang ghi: "Địa chỉ được gửi cho {nhà cung cấp} để tính quãng đường."
- Luật 91/2025/QH15, Điều 20: đưa dữ liệu cá nhân cho tổ chức ở nước ngoài là chuyển xuyên biên giới; hồ sơ đánh giá nộp trong 60 ngày kể từ ngày chuyển đầu tiên [7]. TrackAsia ghi máy chủ trả lời câu hỏi đặt cả ở nước ngoài [5], nên phải coi là **có thể** thuộc diện này: hỏi luật sư trước khi quán đầu tiên bật theo km.
- Điều 31 định nghĩa dữ liệu vị trí là dữ liệu xác định **qua công nghệ định vị** [8]. Bản này không định vị máy khách. Địa chỉ gõ tay có bị coi là dữ liệu vị trí không: **chưa xác minh**. Báo chí ghi Nghị định 356/2025/NĐ-CP xếp dữ liệu vị trí vào nhóm nhạy cảm, chưa đọc được nguyên văn.
- Hợp đồng xử lý dữ liệu với nhà cung cấp, câu thông báo ở trên: hỏi luật sư cùng L7 của [04](../04-phap-ly-tuan-thu.md).

## Phát hành
- Mặc định theo khu vực, không quán nào đổi hành vi sau khi nâng cấp. Chưa có khóa bản đồ trong cấu hình thì không hiện lựa chọn "Theo km".
- Thứ tự, mỗi bước một PR: (1) migration, bậc phí, tính phí với bản đồ giả; (2) nối nhà cung cấp, trần, ngưng khi hỏng; (3) màn quản lý; (4) màn khách; (5) hướng dẫn, ảnh, kiểm thử.
- Bước 1, 3, 4 làm được khi chưa có tài khoản bản đồ. Bước 2 chạy thử với máy chủ giả; khóa thật do chủ dự án tự đặt vào cấu hình.
- Lùi bản: chuyển quán về theo khu vực rồi lùi code; cột mới để lại không ảnh hưởng.
- Theo dõi: tỷ lệ phải chuyển sang khu vực, tỷ lệ khách gõ mà không chọn được địa chỉ, lượt gọi mỗi đơn, thời gian trả lời p95.

## Câu hỏi còn mở
Đã quyết 28/12/2026: dùng TrackAsia; Omnistock trả tiền bản đồ, có trần mỗi cửa hàng (giả định đã nêu lúc duyệt, chủ dự án không đổi).

Giả định, đổi sau không phải làm lại: phiếu 30 phút; các mức trần; 10 bậc; xa nhất 50 km; bậc phí thay vì "phí mở đầu cộng mỗi km" (dễ nói với khách, không sinh số lẻ).

## Nguồn
1. [TrackAsia, bảng giá ở trang chủ](https://track-asia.com/en#bang-gia)
2. [TrackAsia, trang giải pháp](https://track-asia.com/en/solution)
3. TrackAsia, tài liệu [gợi ý v2](https://docs.track-asia.com/api-integration/autocomplete/v2/), [lấy vị trí v2](https://docs.track-asia.com/api-integration/place-detail/v2/), [chỉ đường v2](https://docs.track-asia.com/api-integration/directions/v2/)
4. [TrackAsia, điều khoản](https://track-asia.com/en/page/privacy-policy)
5. [TrackAsia, chính sách dữ liệu](https://track-asia.com/en/page/general-policy)
6. [Vietmap, giá và tổng quan API](https://maps.vietmap.vn/docs/map-api/overview/)
7. [Luật 91/2025/QH15, Điều 20](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-20), bản đăng lại, chưa đối chiếu Công báo
8. [Luật 91/2025/QH15, Điều 31](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-31), như trên

# CRM-2: Tích điểm, hạng khách và voucher

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, quyền, dữ liệu cá nhân, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Quán giữ khách quen bằng thẻ giấy và phiếu giảm giá in. Thẻ giấy không biết ai đã dùng gì, phiếu bị dùng lại, và nhân viên có thể áp phiếu cho bill khách đã trả đủ rồi giữ phần chênh (F-04), tích điểm của khách vào số mình (F-11), hoặc một người gom nhiều phiếu (F-25).

## Phạm vi
**Làm:** gắn khách vào bill; tích điểm theo hạng khi đóng bill; dùng điểm trừ vào bill; hạng theo số tiền mua trong 12 tháng; điểm hết hạn; voucher theo mã, có số lượt, hạn dùng, đơn tối thiểu; thu lại và trả lại điểm khi trả hàng; cảnh báo một khách tích quá dày; thu ngân thêm nhanh khách mới.

**Không làm:** khách tự nhận điểm hoặc xem điểm bằng điện thoại (cần xác thực số qua Zalo hoặc SMS); nhắn tin điểm, sinh nhật (chờ Zalo, L9); in hàng loạt mã voucher dùng một lần; voucher riêng theo món (theo cửa hàng, khung giờ: [CRM-4](CRM-4-voucher-co-dieu-kien.md)); chồng voucher với giảm giá; thẻ trả trước (L8); nhập điểm cũ từ file (chủ quán ghi tay từng khách).

## Quy tắc
### Điểm
1. **1 điểm = 1 đồng** khi dùng. Mỗi hạng tích một mức phần trăm. Chỉ có một con số để hiểu.
2. Điểm tích khi bill **đóng hoàn tất**, trên tiền món sau mọi khoản giảm, tính cả phần trả bằng điểm là khoản giảm. Phí dịch vụ, phụ thu không tích. Làm tròn xuống.
3. Chỉ gắn, đổi, bỏ khách khi bill còn mở. Bill đã đóng không gắn thêm được.
4. Bill bị dồn sang bill khác thì khách của bill nhận món được giữ. Bill tách ra chưa có khách.
5. Bill ghi nợ vẫn tích như thường, nhưng khách có khoản **quá hạn** thì chưa dùng được điểm.
6. Dùng điểm theo bội **1.000**, không quá số điểm còn hạn và không quá tiền món còn lại của bill. Mỗi bill một lần dùng.
7. Dùng điểm phải gõ **đủ số điện thoại** của khách do khách đọc. Thu ngân chỉ thấy 3 số cuối, server so khớp.
8. Hạn của điểm chốt **lúc tích**. Đổi luật chỉ áp cho điểm tích sau đó. Điểm sắp hết hạn dùng trước. Điểm được trả lại giữ hạn cũ, nên dùng rồi bỏ không kéo dài được hạn. Ngoại lệ hiếm: điểm trả lại sau khi đã hết hạn, mà khách đã tiêu điểm mới hơn, thì tính dư cho khách nhiều nhất bằng số đã tiêu.
9. Trả hàng, hoàn tiền sau khi đóng: thu lại điểm đã tích theo tỷ lệ tiền hoàn; trả lại điểm đã dùng theo tỷ lệ hàng trả. Khách đã tiêu số điểm bị thu lại thì số dư **âm**, tích bù lần sau.
10. Tắt chương trình: không tích thêm; điểm đã có vẫn dùng được tới hết hạn.
11. Sổ điểm chỉ ghi thêm. Chủ quán cộng, trừ tay thì phải có lý do.

### Hạng
12. Hạng tính từ tiền món đã mua (trừ phần hoàn) trong **365 ngày** gần nhất, tự lên và xuống. Hạng đầu bắt đầu từ 0 đồng. Từ 1 đến 5 hạng, mức mua và phần trăm tăng dần.

### Voucher
13. Voucher có mã, giảm phần trăm (bắt buộc có số tiền tối đa) hoặc số tiền; đơn tối thiểu; ngày bắt đầu, kết thúc theo ngày kinh doanh; tổng số lượt. Vì vậy quán luôn biết trước **tối đa mất bao nhiêu**.
14. "Mỗi khách một lần" bật sẵn: bill phải có khách **có số điện thoại**.
15. Mỗi bill **một** voucher **hoặc** một khoản giảm toàn đơn. Điểm dùng thêm được, tính sau voucher. Món tặng tính trước cả hai.
16. Đơn tối thiểu xét trên tiền món sau món tặng, xét lại mỗi khi bill đổi: hủy món xuống dưới mức thì voucher giảm 0 đồng.
17. Voucher đã tạo thì **không sửa** được, chỉ dừng hẳn. Mã của voucher đã dừng dùng lại được cho voucher mới.
18. Bill hủy, bỏ voucher, hoặc voucher không giảm được đồng nào lúc đóng bill: lượt được trả lại. Trả hàng sau khi đóng bill: **không** trả lại lượt.

### Duyệt
19. Voucher và điểm không tính vào hạn mức tự giảm của người bấm, vì chủ quán đã đặt trước luật. Nhưng vẫn nằm trong tổng giảm khi xét khoản giảm tay hay món tặng trên cùng bill.
20. Bill **đã in tạm tính** thì cần người khác duyệt, như ORD-7 quy tắc 6 và 7. Chờ duyệt thì điểm và lượt voucher giữ chỗ; từ chối thì trả lại.
21. Không giảm dưới số khách đã trả.

### Đơn của sàn (bổ sung 25/12/2026)
22. Đơn Shopee, TikTok Shop, Lazada, GrabFood, ShopeeFood không gắn khách, không tích hay dùng điểm, không nhận voucher của quán: khách là của sàn, khuyến mại do sàn tính, và nhân viên có thể gắn số của mình để gom điểm từ đơn người khác. Giảm giá tay vẫn được, có hạn mức và duyệt như [ORD-7](ORD-7-giam-gia-mon-tang.md), để bill khớp tiền sàn báo. Đơn Zalo, Facebook, web là khách của quán nên như thường.

## Quyền
| | Chủ quán | Quản lý | Thu ngân |
|---|:-:|:-:|:-:|
| Gắn khách, thêm nhanh khách (tên, số điện thoại), dùng điểm, nhập mã voucher | ✓ | ✓ | ✓ |
| Xem chương trình, voucher, ai đã dùng; xem sổ điểm; dừng voucher | ✓ | ✓ | |
| Đổi luật tích điểm, tạo voucher, cộng trừ điểm tay | ✓ | | |

Phục vụ, bếp, kho, đại lý: không thấy. Quản lý không tạo voucher vì đó là cách lách hạn mức giảm giá.

## Tiêu chí chấp nhận
- AC1. Hạng 5%, bill món 200.000, phí dịch vụ 10.000 → tích 10.000. Đóng lại lần nữa → không tích thêm.
- AC2. Có 10.000 điểm, dùng 10.000 cho bill 100.000 → phải trả 90.000, tích 5% của 90.000.
- AC3. Dùng quá số điểm → `NOT_ENOUGH_POINTS`; quá tiền món → `POINTS_TOO_MANY`; sai số điện thoại → `PHONE_MISMATCH`, không trừ gì.
- AC4. Hai máy cùng dùng hết điểm của một khách ở hai bill → một máy được.
- AC5. Voucher 1 lượt, hai bill cùng áp → một bill được, bill kia `VOUCHER_USED_UP`.
- AC6. Khách đã dùng voucher "mỗi khách một lần" → `VOUCHER_USED`. Bill chưa có khách → `MEMBER_NEEDED`.
- AC7. Voucher giảm 10% tối đa 30.000: bill 200.000 giảm 20.000, bill 1.000.000 giảm 30.000. Hủy món xuống dưới đơn tối thiểu → giảm 0; đóng bill → lượt trả lại.
- AC8. Bill đã in: thu ngân áp voucher hay điểm → chờ duyệt, tổng chưa đổi. Từ chối → điểm, lượt trở lại.
- AC9. Trả hết hàng của bill đã tích 10.000 và dùng 10.000 → số dư về đúng như trước bill đó. Trả một nửa → một nửa.
- AC10. Điểm quá hạn không dùng được, không tính vào số dư. Dùng một phần trước hạn thì chỉ phần còn lại mất.
- AC11. Đổi khách của bill khi đang dùng điểm hay voucher theo khách → `BENEFIT_IN_USE`.
- AC12. Thu ngân tạo voucher, đổi luật, cộng điểm → 403; quản lý tạo voucher → 403. Quán khác không thấy gì.
- AC13. Khách tích từ 3 bill trong một ngày ở một cửa hàng → cảnh báo có tên người gắn khách. Vẫn tích bình thường.
- AC14. Xóa thông tin khách → điểm về 0; bill đang mở gắn khách đó vẫn đóng được.
- AC15. Role ứng dụng không sửa, không xóa được sổ điểm và điều khoản voucher.
- AC17. Đơn Shopee: gắn khách, dùng điểm, nhập voucher → 409 `MARKETPLACE_BILL`, đóng đơn không tích điểm. Đơn Zalo → tích như thường.
- AC16. Với dữ liệu ngẫu nhiên (gọi, tặng, voucher, điểm, hủy, bỏ), tổng bill = số tính tay theo quy tắc 15.

## Lạm dụng
- **Thu đủ tiền rồi áp voucher hay điểm của người khác để giữ phần chênh:** không giảm dưới số đã thu; sau khi in phải có người duyệt; điểm cần số điện thoại đầy đủ; mỗi voucher có danh sách ai áp, bill nào. **Còn sót:** không in bill và chưa bấm thu. Chủ quán nhìn danh sách lượt dùng theo người.
- **Nhân viên tích vào số mình:** cảnh báo quá 3 bill một ngày, có tên người gắn. Chỉ gắn được khi bill còn mở.
- **Khách gom voucher bằng nhiều số:** số điện thoại không trùng, có tổng lượt nên thiệt hại có trần. Chưa xác thực số điện thoại nên **không chặn hết**.
- **Mua, tích, dùng điểm rồi trả hàng:** số dư được phép âm.
- **Quản lý tự phát voucher 100%:** không tạo được.
- **Đại lý, quán khác:** không có đường vào; bảng có RLS.

## Dữ liệu và API
V33. Module mới `promotion`, gọi `customer` và `ordering`; `ordering` không biết gì về khách, chỉ báo việc bằng sự kiện `OrderClosed`, `OrderRefunded`, `BenefitReleased`.
- `loyalty_program` (một dòng mỗi quán), `point_entry` (chỉ ghi thêm), `bill_member`, `voucher`, `voucher_use`.
- `order_discount` thêm `kind`, `min_subtotal`, `max_amount`: voucher và điểm là khoản giảm của đơn, nên mọi chỗ tính tiền, báo cáo dùng lại nguyên.
- `GET/PUT /loyalty/program`, `GET /loyalty/members/{customerId}`, `PUT /loyalty/members/{customerId}/adjustments/{id}`, `GET /vouchers`, `PUT /vouchers/{id}`, `PUT /vouchers/{id}/stopped`, `GET /vouchers/{id}/uses`, `PUT /customers/{id}/enrolment`; dưới `/stores/{s}/orders/{o}`: `GET, PUT member`, `PUT vouchers/{id}`, `PUT points/{id}`. Bỏ và duyệt dùng lại API giảm giá.

Thứ tự khóa: đơn → khách → voucher → nhật ký. Tích, thu lại, trả lại điểm chỉ thêm dòng khi đang giữ khóa đơn nên không khóa khách.

## Dữ liệu cá nhân và pháp lý
Không thêm loại dữ liệu mới ngoài tên, số điện thoại của PAY-5; lịch sử mua gắn với khách là mục đích mới. **Chưa xác minh**, chờ luật sư: câu xin đồng ý khi gắn khách, thời hạn giữ, thủ tục khuyến mại phải thông báo hay đăng ký, cách ghi điểm và voucher trên hóa đơn.

## Phát hành
Chỉ thêm bảng và cột có mặc định. Chương trình mặc định tắt. Đang có bill mở dùng voucher hay điểm thì không lùi về bản cũ được: bản cũ bỏ qua đơn tối thiểu và số tiền tối đa.

## Câu hỏi còn mở
- Mức phần trăm và hạng gợi ý (1%, 3%, 5%) là ước đoán, chỉnh sau khi hỏi quán thật.
- Ngưỡng 3 bill một ngày có quá nhạy với quán cà phê không?

# 09. Đề xuất giải pháp nghiệp vụ

> **31/12/2026:** tài liệu này viết khi phần mềm còn nhắm tới quán ăn. Phần bàn, bếp, gọi món và định lượng món ở dưới chỉ còn giá trị lịch sử; phạm vi hiện tại là bán lẻ và bán đa kênh ([ADR-0015](adr/0015-chi-ban-le-da-kenh.md)). Ba mũi nhọn cần chọn và kiểm chứng lại với chủ cửa hàng bán lẻ.

> **Trạng thái: đã quyết** ngày 22/12/2026, theo ủy quyền của chủ dự án; kết quả ở mục 7. Quy tắc áp dụng nằm ở [01](01-yeu-cau.md), [06](06-lo-trinh.md), [08](08-nghiep-vu-chuan.md); file này giải thích lý do.
>
> Thông tin thị trường lấy từ **tóm tắt kết quả tìm kiếm**, chưa mở từng trang gốc và chưa dùng thử sản phẩm nào. Độ tin cậy: 🟢 nghiên cứu có bình duyệt · 🟡 báo chí, hoặc hãng tự mô tả sản phẩm của mình · 🔴 bên bán quảng cáo, blog, nguồn mâu thuẫn.

## 1. Kết luận

**Bán sự yên tâm về tiền, không bán "thêm một phần mềm tính tiền".** Mỗi sáng chủ quán mở điện thoại và trả lời được ba câu:

1. Tiền hôm qua có đủ không, thiếu ở đâu?
2. Có ai làm gì bất thường không?
3. Món nào đang lãi, món nào đang mòn lãi?

Ba giải pháp mũi nhọn ở mục 3 trả lời ba câu này. Phần còn lại chỉ cần ngang thị trường và làm kỹ hơn ở vài điểm hay hỏng.

## 2. Thị trường đang có gì

| Nghiệp vụ | Đã có trên thị trường | Kết luận cho Omnistock |
|---|---|---|
| Bán hàng, hóa đơn giá rẻ | Giá phổ biến khoảng 120–300 nghìn/tháng 🔴 [1]. Sapo tặng 2.000 hóa đơn và 2 năm phần mềm 🟡 [2]. Nhà nước hỗ trợ phần mềm kế toán miễn phí cho hộ kinh doanh 🟡 [3] | **Không đua giá** |
| QR gọi món | Sapo có QR từng bàn, gọi nhân viên, xin thanh toán, nhân viên xác nhận đơn 🟡 [4] | Phải có, không phải điểm khác biệt |
| Báo có chuyển khoản | Sapo có loa đọc; KiotViet liên kết Techcombank 🟡 [5] | Phải có. Khoảng trống ở khoản tiền **không khớp** |
| Chi phí và lãi trên sàn | Sapo có báo cáo chi phí sàn, đối soát thuế sàn, lãi gộp theo đơn và SKU ở gói cao 🟡 [6] | Tới P4 mới làm; làm ngang trước |
| Đồng bộ tồn sàn | Trang hỗ trợ của Sapo ghi nhận tồn lệch khi sửa thẳng trên sàn và lỗi sàn trả về khó hiểu 🟡 [7] | Điểm hay hỏng, đáng làm kỹ |
| Chống thất thoát | Sapo có phân quyền sửa/hủy đơn. **Không tìm thấy** mô tả đối chiếu tự động bếp, bill, tiền ở các hãng trong nước | Có thể là khoảng trống. "Không tìm thấy" chưa phải "không có": phải dùng thử để chắc |

Ba dữ kiện quyết định hướng đi:

- **Giám sát làm nhân viên đổi hành vi.** Nghiên cứu trên 392 nhà hàng ở Mỹ: sau khi có phần mềm phát hiện gian lận, mức trộm giảm 22%, doanh thu tăng khoảng 7%, chủ yếu vì nhân viên đổi cách làm chứ không phải vì đuổi người 🟢 [8]. Không được hứa con số này với quán Việt Nam: khác quy mô, khác cách trả tiền.
- **Người báo tin phát hiện nhiều hơn máy.** Trong các vụ gian lận được ACFE thống kê, 43% lộ nhờ báo tin, 3% nhờ giám sát tự động 🔴 (số liệu qua blog) [9].
- **Giá đầu vào đang ăn vào lãi.** 73,6% đơn vị F&B được Kamereo khảo sát thấy giá nguyên liệu tăng, nhưng chỉ 50,9% tăng giá bán 🟡 [10].

## 3. Ba giải pháp mũi nhọn

### 3.1 Chốt ngày ba chiều

**Vấn đề.** Đơn, tiền và hóa đơn nằm ở ba nơi. Lệch chỉ lộ ra cuối tháng, khi không ai nhớ chuyện gì đã xảy ra.

**Cải tiến.** Hệ thống tự ghép ba nguồn mỗi ngày và chỉ đưa cho chủ quán **những khoản không khớp**, mỗi khoản có sẵn việc cần làm.

Ví dụ một ngày:

| | Theo đơn | Thực tế | Lệch | Hệ thống nói gì |
|---|---:|---:|---:|---|
| Tiền mặt bán hàng | 4.200.000 | 4.150.000 | −50.000 | Ca chiều, quầy 1 thiếu |
| Chuyển khoản | 7.900.000 | 8.020.000 | +120.000 | 1 khoản lúc 19:42 chưa gắn đơn |
| Khách nợ | 350.000 | 350.000 | 0 | |
| **Tổng đơn** | **12.450.000** | | | |
| Hóa đơn đã phát hành | 12.450.000 | 12.270.000 | −180.000 | 2 đơn gửi lỗi, bấm để gửi lại |

**Luồng**

1. Thu ngân đếm mù và đóng ca như [08, mục 4](08-nghiep-vu-chuan.md#4-thu-tiền-và-ca).
2. Lúc quán đóng cửa, hệ thống kiểm tra hóa đơn trước. Không chờ tới giờ chốt 04:00, vì dữ liệu hóa đơn phải gửi trong ngày ([04, mục 3](04-phap-ly-tuan-thu.md#3-hóa-đơn-và-thuế)).
3. Tới giờ chốt, hệ thống ghép tiền ngân hàng với đơn theo mã đơn, số tiền và tài khoản nhận. Đủ cả ba mới tự khớp.
4. Phần còn lại vào hàng chờ: *tiền thừa chưa rõ*, *chuyển thiếu*, *chuyển hai lần*, *đơn chưa có tiền*, *hóa đơn lỗi*. Mỗi loại có cách xử lý riêng và người phụ trách.
5. Chủ quán nhận một tin buổi sáng: "Khớp" hoặc "Còn 3 khoản, tổng 350.000đ".
6. Giải trình là bản ghi mới, không sửa số đã chốt.

**Điểm dễ sai**

- Dịch vụ chỉ báo tiền từ QR do chính nó tạo thì không thấy khoản khách tự gõ số tài khoản. Cần loại báo **mọi khoản tiền vào** tài khoản. Đưa tiêu chí này vào P0-13.
- Chủ quán hay dùng chung tài khoản cá nhân. Khuyên mở tài khoản riêng cho quán; nếu không, cho đánh dấu "không phải tiền bán hàng", có nhật ký.
- Doanh thu, tiền thu và hóa đơn không phải lúc nào cũng bằng nhau trong ngày (cọc, nợ, COD). Phải ghép theo từng đơn, không so ba con số tổng.

**Liên quan:** PAY-2, PAY-3, PAY-4, EIN-3, R8. **Đo:** tỷ lệ tiền tự khớp; số phút chủ quán xử lý mỗi ngày; số khoản treo quá 3 ngày.

### 3.2 Chống thất thoát bằng đối chiếu và bằng người

**Vấn đề.** Phân quyền chỉ trả lời "ai được hủy". Nó không trả lời "món này đã nấu, khách đã ăn, sao bill không có?".

**Cải tiến.** Bốn lớp, mỗi lớp dùng một nguồn mà người gian lận khó kiểm soát cùng lúc:

| Lớp | Cách làm | Chặn |
|---|---|---|
| **Bếp với bill** | Bếp chỉ nấu theo phiếu. Món bếp đã báo xong mà không nằm trong bill nào thì thành cảnh báo | F-01, F-02, F-06 |
| **Khách với bill** | QR trên bill mở trạng thái thật: đã trả, chưa trả hay đã hủy. Khách có lý do để quét: lấy hóa đơn, về sau là tích điểm | F-01, F-05, F-11 |
| **Duyệt từ xa** | Yêu cầu hủy, hoàn, giảm giá hiện trên điện thoại quản lý, kèm món, bàn, giờ gửi bếp, đã in tạm tính chưa | F-04, F-07, F-10 |
| **Người báo tin** | Nhân viên gửi báo cáo thẳng tới chủ quán, không qua quản lý; khách có nút "bill này sai" (P2) | Thông đồng giữa thu ngân và quản lý |

**Khi quản lý vắng mặt.** Khách không chờ được, còn chặn cứng thì nhân viên sẽ dùng chung PIN. Món **chưa nấu** chỉ cần bếp xác nhận: bếp độc lập với người thu tiền và luôn có mặt. Món đã nấu vẫn cần quản lý. Chủ quán có thể tự bật "duyệt sau" có giới hạn; quy tắc ở [08, mục 2](08-nghiep-vu-chuan.md#2-bán-tại-bàn).

**Cách đưa vào quán.** Báo công khai cho nhân viên từ ngày đầu, vì tác dụng đến từ việc đổi hành vi, và người bị theo dõi phải được thông báo. Báo cáo dùng từ "cần xem lại", không dùng "gian lận".

**Giới hạn phải nói thẳng.** Ở quán ít người, chủ quán có thể đoán ra ai báo tin; không được quảng cáo là ẩn danh tuyệt đối. Quán không dùng phiếu bếp thì lớp đầu không có tác dụng. Thu tiền mặt không nhập máy vẫn có thể xảy ra.

**Liên quan:** ORD-2, DIN-3, EIN-2, RSK-1, RSK-2, RSK-3, R1–R8. **Đo:** tỷ lệ hủy sau tạm tính; tỷ lệ cảnh báo đúng; thời gian duyệt trung vị.

### 3.3 Giá vốn món đủ dùng, không cần quản kho

**Vấn đề.** Định lượng đầy đủ cần nhập kho, kiểm kê và công thức cho mọi món. Quán nhỏ khó theo được lâu, nên không biết giá thịt tăng đã ăn mất bao nhiêu lãi.

**Cải tiến.** Tách "biết lãi món" khỏi "quản kho":

1. Chọn 10–20 món bán chạy và các nguyên liệu đắt nhất của chúng. Phần nhỏ (gia vị, gas, bao bì) gộp thành một số ước lượng.
2. Tiền đi chợ vốn đã phải ghi phiếu chi trong ca (PAY-6). Thêm số lượng và đơn giá vào phiếu đó là có giá mới, không cần nhập liệu lần hai.
3. Khi lãi một món giảm quá mức chủ quán đặt, hệ thống báo và nêu ba lựa chọn: tăng giá, chỉnh khẩu phần, hoặc giữ nguyên. Chủ quán quyết; hệ thống không tự đổi giá.

Ví dụ một tô phở 60.000đ, 80 g thịt, các chi phí khác 12.000đ (thuế 8% chỉ để minh họa):

| | Thịt 280.000đ/kg | Thịt 320.000đ/kg |
|---|---:|---:|
| Tiền thịt | 22.400 | 25.600 |
| Giá vốn | 34.400 | 37.600 |
| Giá bán chưa thuế | 55.556 | 55.556 |
| **Lãi gộp** | **21.156 (38,1%)** | **17.956 (32,3%)** |

Muốn giữ nguyên số tiền lãi mỗi tô thì giá bán khoảng 63.500đ. Bán 100 tô một ngày, chậm nhận ra một tháng là mất 9,6 triệu đồng lãi.

**Giới hạn.** Đây là giá vốn **ước tính**, phải ghi rõ trên màn hình, không dùng cho sổ kế toán và không phát hiện được mất nguyên liệu. Hai việc đó cần INV-3 và INV-5 ở P3.

**Liên quan:** CAT-5, PAY-6, RPT-2. **Đo:** số món có giá vốn sau 2 tuần; số lần chủ quán đổi giá hoặc khẩu phần sau cảnh báo.

## 4. Những phần làm ngang thị trường, kỹ hơn ở điểm hay hỏng

| Giải pháp | Làm kỹ hơn ở đâu | GĐ |
|---|---|---|
| **VietQR** (PAY-1, PAY-2) | Có sẵn cách xử lý khi khách chuyển thiếu, thừa, hai lần hoặc sau khi bàn đã đóng. Mất tín hiệu ngân hàng thì ghi "chờ xác nhận", không cho bấm "đã nhận" | P1 |
| **QR gọi món** (DIN-2) | Chỉ lượt gọi đầu cần xác nhận. **Không ép khách dùng:** khảo sát của Toast ở Mỹ có 20% khách không thích điểm gì ở thực đơn QR 🟡 [11]. Nhân viên và khách gọi chung một phiên bàn; luôn có thực đơn giấy | P1 |
| **Bán khi mất mạng** (ORD-4) | POS hiện rõ việc gì còn làm được. Tiền mặt bán bình thường; chuyển khoản ghi "chờ xác nhận"; điểm và voucher tạm khóa | P1 |
| **Ngưỡng 1 tỷ của hộ kinh doanh** (EIN-5) | Cộng doanh thu mọi kênh, nhắc ở mức 80%. Quán không bán sàn cũng cần, nên làm phần này sớm hơn phần sổ sàn. **Đã có** ([đặc tả](specs/EIN-5-doanh-thu-ca-nam.md)): chủ quán tự nhập mức, Omnistock không đề xuất con số khi L5 chưa có trả lời | P2 |
| **Bộ triển khai cho partner** (PAR-1, TEN-5) | Danh sách việc theo từng quán: nhập thực đơn, in thử, tập huấn, bán thử, rà soát sau 7 ngày. Partner thấy **tiến độ**, không thấy doanh thu | P2 |
| **Kéo khách quen về kênh riêng** (ORD-3, CRM-2) | Khách tại quán quét QR trên bill để đặt lại lần sau. Không lấy số điện thoại từ đơn sàn để quảng cáo | P2 |
| **Tồn sàn** (CHN-2) | So tồn định kỳ, phát hiện ai đó sửa thẳng trên sàn và hỏi giữ số nào. Lỗi sàn được dịch sang tiếng Việt kèm một nút xử lý | P4 |
| **Lãi thực từng đơn sàn** (CHN-4) | Ước tính lúc có đơn, thay bằng số thật khi sàn trả tiền, và chỉ ra khoản nào lệch | P4 |

Lãi thực đáng làm vì phí sàn tăng từ tháng 5/2026: TikTok Shop tăng phí giao dịch từ 5% lên 6%; có người bán Shopee nói tổng phí của họ lên hơn 30,5% 🟡 [12]. Ví dụ đơn 200.000đ, giá vốn 110.000đ, đóng gói 4.000đ, tổng phí 30,5% (61.000đ): còn lãi **25.000đ** trước thuế và quảng cáo, không phải 90.000đ. Mức phí là dữ liệu theo ngành hàng và ngày hiệu lực, không viết cứng.

## 5. Không nên làm

- **Đua giá hoặc tặng hóa đơn.** Đối thủ lớn chịu lỗ lâu hơn.
- **Chấm điểm nhân viên bằng AI.** Chưa có dữ liệu, khó giải thích, dễ kết tội oan. Dùng luật rõ ràng.
- **Hứa "giảm 22% thất thoát".** Số của thị trường khác.
- **Kho đầy đủ cho quán ăn ngay từ đầu.** Quán bỏ dở thì số sai còn tệ hơn không có số.
- **Kế toán đầy đủ, app gom nhiều quán, giữ tiền hộ.** Đã loại ở [01, mục 5](01-yeu-cau.md#5-ngoài-phạm-vi-ban-đầu).

## 6. Kiểm chứng trước khi viết code

Làm được ngay, không cần phần mềm, gộp với P0-18:

| Bước | Việc | Đi tiếp khi |
|---|---|---|
| 1. Dùng thử đối thủ | Mở bản dùng thử KiotViet, Sapo FnB, CukCuk và thử cùng 8 tình huống: hủy sau tạm tính, khách chuyển thiếu, chuyển hai lần, hóa đơn lỗi, mất mạng, gộp bàn, lệch ca, giá nguyên liệu tăng | Ít nhất một trong ba mũi nhọn chưa ai làm tốt |
| 2. Chốt ngày bằng bảng tính | 3 quán, mỗi quán 7 ngày: tự ghép đơn, sao kê, hóa đơn rồi gửi chủ quán bản tóm tắt buổi sáng | Ít nhất 2/3 chủ quán muốn nhận tiếp **và** tìm ra khoản lệch họ chưa biết |
| 3. Giá vốn 10 món | Cùng chủ quán tính trong một buổi | Xong dưới 60 phút, và chủ quán thay đổi ít nhất một quyết định |
| 4. Hỏi giá | Đưa hai mức giá, hỏi đặt cọc cho bản thí điểm | Có ít nhất 1 quán đồng ý trả tiền |

Bước nào không đạt thì bỏ hoặc sửa giải pháp tương ứng, không code. Sao kê và sổ của quán là dữ liệu riêng: xin phép bằng văn bản, che tên khách, xóa sau khi xong.

Trong thí điểm P1, để luật cảnh báo chạy ngầm 4 tuần làm mốc so sánh rồi mới bật. Ba quán đủ để biết có dùng được không, **không đủ** để chứng minh giảm được bao nhiêu phần trăm.

## 7. Quyết định

| # | Quyết định | Lý do |
|---|---|---|
| D1 | ✅ Ba giải pháp mục 3 là mũi nhọn, quán ăn trước | Mục 2 |
| D2 | ✅ PAY-4 lên P1: tiền mặt, chuyển khoản, hóa đơn. COD và cọc ở P2 | Điều kiện xong P1 là giải thích được 100% chênh lệch tiền |
| D3 | ✅ Thêm CAT-5 ở đầu P2; lãi gộp tách thành RPT-2 ở P2 | Trước đây hứa lãi gộp ở P1 khi chưa có giá vốn |
| D4 | ✏️ Sửa: bếp xác nhận hủy món chưa nấu; "duyệt sau" mặc định **tắt** | Duyệt sau bật sẵn cho phép rút tới 200.000đ mỗi ca mà không ai chặn |
| D5 | ✏️ Sửa: P1 chỉ có kênh báo tin của nhân viên; nút "bill này sai" của khách ở P2 | Đường công khai dễ bị phá, chưa cần cho thí điểm |
| D6 | ✅ Nhắc ngưỡng 1 tỷ thành EIN-5 ở P2 | Quán không bán sàn cũng cần |

Để bù phần thêm vào P1: combo và thực đơn theo giờ dời sang P2 (CAT-6).

Các bước kiểm chứng ở mục 6 vẫn chặn phần chốt ngày và giá vốn. Thực đơn, bàn, đơn, thu tiền thì quán nào cũng cần nên không phải chờ.

**Thứ tự đặc tả:** thực đơn → bàn và đơn → hủy/duyệt (3.2) → thu tiền và ca → chốt ngày (3.1) → giá vốn (3.3).

## 8. Nguồn

1. Giá: [kinhdoanh.com](https://kinhdoanh.com/so-sanh/phan-mem-pos), [sheet.com.vn](https://sheet.com.vn/blog/gia-phan-mem-pos-ban-le-so-sanh-2026), [loopin.one](https://loopin.one/vi/viet-nam/phan-mem-pos-tot-nhat-2026). Các nguồn lệch nhau; có nguồn ghi gói CukCuk đầy đủ khoảng 1,5 triệu/tháng. Phải lấy báo giá thật.
2. [Sapo 6870](https://www.sapo.vn/blog/phan-mem-mien-phi-cho-ho-kinh-doanh)
3. [VOH về Nghị định 20/2026](https://voh.com.vn/phap-luat/ho-kinh-doanh-duoc-dung-phan-mem-ke-toan-tich-hop-mien-phi-647082.html)
4. [Sapo QR Order](https://www.sapo.vn/qr-order.html), [hướng dẫn thiết lập](https://www.sapo.vn/blog/cach-thiet-lap-menu-dien-tu-qr-order-tren-sapo)
5. [Loa trên Sapo](https://www.sapo.vn/cap-nhat-tinh-nang/tich-hop-thiet-bi-loa-doc-thong-bao-chuyen-khoan-qr-tren-sapo), [Techcombank và KiotViet](https://techcombank.com/thong-tin/thong-bao/lien-ket-qr-cua-hang-techcombank-kiotviet)
6. [Chi phí sàn](https://www.sapo.vn/cap-nhat-tinh-nang/toi-uu-quan-quan-ly-chi-phi-san), [đối soát thuế sàn](https://www.sapo.vn/cap-nhat-tinh-nang/doi-soat-thue-san-shopee-tiktokshop), [Sapo cho TikTok Shop](https://www.sapo.vn/ban-hang-tren-tiktokshop.html)
7. [Trợ giúp Sapo về lệch kho và giá](https://help.sapo.vn/cac-van-de-thuong-gap-khi-dong-bo-kho-va-gia-giua-sapo-va-san-tmdt), [xử lý đồng bộ lỗi](https://www.sapo.vn/cap-nhat-tinh-nang/cach-xu-ly-san-pham-va-don-hang-dong-bo-loi)
8. Pierce, Snow, McAfee, *Cleaning House*, Management Science 61(10), 2015: [bản ghi](https://ideas.repec.org/a/inm/ormnsc/v61y2015i10p2299-2319.html), [ScienceDaily](https://www.sciencedaily.com/releases/2013/09/130903123050.htm). Hai con số 22% và 7% lấy từ báo chí viết về nghiên cứu.
9. [Katalystos dẫn ACFE](https://www.katalystos.com/blog/employee-theft-and-pos-fraud-in-restaurants)
10. [Fireant dẫn Kamereo](https://fireant.vn/bai-viet/fb-viet-nam-2026-doanh-thu-phuc-hoi-nhung-chi-phi-dau-vao-tang-cao/42994625)
11. [Khảo sát của Toast](https://pos.toasttab.com/vi-us/blog/on-the-line/qr-code-menu-insights)
12. [VOV](https://vov.vn/kinh-te/chiem-98-thi-phan-tiktok-shop-va-shopee-tang-phi-siet-loi-nhuan-nguoi-ban-post1288742.vov), [Thương hiệu & Công luận](https://thuonghieucongluan.com.vn/shopee-va-tiktok-shop-dong-loat-tang-phi-nguoi-ban-chiu-ap-luc-lon-hon-a318526.html). Tổng phí là lời kể của người bán, không phải số của sàn.

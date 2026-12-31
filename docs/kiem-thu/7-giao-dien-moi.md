# Giao diện làm lại

Ngày 23/12/2026. Phạm vi: `apps/admin`, `apps/storefront`, trang đăng nhập Keycloak. Lần hai cùng ngày làm lại cả trang giới thiệu, theo góp ý: tím chủ đạo, chữ hiện đại, ít màu, dễ thao tác hơn.

## Đổi gì ở lần hai
| Trước | Sau |
|---|---|
| Vàng, hồng, xanh, chàm cùng lúc | Một màu tím; hổ phách và đỏ chỉ ở nhãn nhỏ |
| Font Archivo bóp hẹp | Plus Jakarta Sans |
| Sơ đồ bàn chỉ có ô màu | Thêm lọc: Tất cả, Cần ra bàn, Có khách, Trống, kèm số đếm |
| "Cần xem" là một câu dài | Từng việc là một nút, bấm là tới chỗ xử lý |
| Bếp là ba cột chữ | Ba làn có số món |
| Danh sách bàn, mã QR, thực đơn kéo dài hết màn hình | Xếp lưới, thấy nhiều hơn trong một màn |
| Hiện, ẩn đột ngột | Phiếu trượt, hộp thoại, món mới, con số có chuyển động; tắt theo cài đặt của máy |

## Đổi gì ở lần ba
Góp ý: trang quản trị rời rạc, thô, màu chưa hài hòa.

| Trước | Sau |
|---|---|
| Tiêu đề, ô chọn, bộ lọc, thẻ trôi riêng trên nền | Một tấm trắng liền khối, ngăn bằng đường kẻ |
| Bốn thẻ số liệu, một thẻ tím đặc | Một dải số liệu chia bằng vạch |
| Món và bill, ca và đơn là các thẻ cạnh nhau | Hai ngăn của cùng một tấm |
| Ô bàn có ba kiểu nền và viền | Một kiểu ô, khác nhau ở nền nhạt và viền |
| Nút phụ nào cũng có viền | Nền nhạt, không viền |
| Tím rực, hổ phách và đỏ lệch tông | Tím dịu hơn, các màu cùng độ sáng; đổi ở cả bốn phần |

Cả ba lượt kiểm trình duyệt ở dưới đã chạy lại sau lần ba. `make smoke` không chạy lại vì API không đổi.

## Đổi gì ở lần bốn
Góp ý: nhiều chữ mô tả, ít hình; danh sách thiếu nút bấm, ô tìm và bộ lọc rõ ràng.

| Trước | Sau |
|---|---|
| Danh sách món, nguyên liệu chỉ có tên | Mỗi món có hình gợi nhớ, chọn tự động theo tên |
| Tồn kho là một cột số | Ô có thước đo, vạch là mức nhắc |
| Xuất nhập, thẻ kho toàn số | Thanh bán được so với hao; biểu đồ tồn theo thời gian |
| Doanh thu một con số | Thêm biểu đồ bán theo giờ |
| Ô tìm riêng từng nơi, ít bộ lọc | Một thanh chung: tìm, lọc kèm số đếm, nút chính. Dùng ở thực đơn, nhân viên, đơn, kho, cần duyệt |
| Phải đoán là bấm được vào hàng | Mỗi hàng có nút **Sửa**, **Thêm** hoặc mũi tên |
| "Còn", "Chưa trừ kho" lặp ở mọi dòng | Chỉ ghi cái khác thường; phần còn lại nằm ở bộ lọc |

Đã chạy lại sau lần bốn: `make preview` 85/85, `make e2e` 73/73, `make guide` 8/8. Hình gợi nhớ không phải ảnh món thật; tải ảnh lên chưa làm. Chưa đổi: sơ đồ bàn, bếp, cảnh báo, trang khách.

## Đổi gì ở lần này: font và thành phần
Góp ý: thành phần quá đơn giản; thiếu nhóm, lọc, tìm, thao tác; cần font chuyên nghiệp, hiện đại.

| Trước | Sau |
|---|---|
| Plus Jakarta Sans | Inter, ở cả bốn phần |
| Phải mò trong menu | **Tìm nhanh** ⌘K: mục, đơn đang bán, bàn có khách |
| Ngày chỉ lùi, tiến từng ngày | Mở lịch, có Hôm nay, Hôm qua, Tuần trước |
| Đơn hàng một kiểu danh sách | Danh sách gom nhóm, hoặc bảng thẻ theo chặng; tự chọn cột |
| Bán được chỉ có một con số | Hơn, kém bao nhiêu so với cùng thứ tuần trước, có vạch trên biểu đồ |
| Màn trống là một dòng chữ xám | Hình, một câu, nút bắt đầu |
| Sơ đồ bàn không có ô tìm; Cảnh báo không có gì | Đều có tìm và lọc |

Đã chạy lại: `make preview` 107/107, e2e quản trị 78/78, `make guide` 10/10.

## Đã kiểm
`make preview`: trình duyệt thật, API và Keycloak đóng thế, dữ liệu cố ý xấu (tên món 60 ký tự, bill hàng triệu, 5 trạng thái món, email dài, màn trống).

| Phần | Kết quả |
|---|---|
| 16 màn hình quản trị ở 1440, 820, 390 px: mở được, không kéo ngang, axe không báo lỗi | Đạt |
| 5 màn hình lúc chưa có dữ liệu, axe | Đạt |
| Trang khách ở 390 px: thực đơn, giỏ, phần đã gọi | Đạt |

Với API, PostgreSQL và Keycloak thật:

| Phần | Kết quả |
|---|---|
| `make e2e` | 58/58 quản trị, 5/5 trang giới thiệu |
| `make smoke` | Đạt |
| `make guide`: chụp lại 40 ảnh, đã xem từng ảnh | 7/7 kịch bản |
| Trang đăng nhập: đăng nhập, sai mật khẩu, quên mật khẩu, tạo tài khoản, nhập mã, ở hai cỡ màn hình | Đạt, trừ hai điểm ở dưới |

## Lỗi tìm ra khi xem ảnh, đã sửa
| Lỗi | Nơi |
|---|---|
| Font nhúng dạng `data:` bị CSP chặn: tắt nhúng khi build, không nới CSP | Mọi trang quản trị, trang khách |
| Hộp thoại và phiếu trượt không có hiệu ứng vào, đo từng khung hình mới thấy | Quản trị |
| Chữ "Omnistock" trắng trên nền sáng | Đăng nhập |
| Trang bị kéo ngang trên điện thoại vì hàng nhóm món | Gọi món |
| Ba cột đè lên nhau ở máy tính bảng | Bếp |
| Nút "Chưa nấu, cho hủy" bị cắt mất chữ (axe không bắt được) | Bếp |
| Cột tiền lệch theo số nút của từng dòng | Bill |
| Hàng lọc bàn làm trang bị kéo ngang trên điện thoại | Sơ đồ bàn |
| Lượt khách chờ bị ép thành cột quá hẹp ở máy tính bảng | Sơ đồ bàn |
| Hai ngăn xếp dọc bị giãn, để trống nửa màn hình | Tiền và ca, Trong ngày |
| Tên cửa hàng dài bị cắt ngang chữ | Ô chọn cửa hàng |
| Trang nhập mã hai lớp bị kéo ngang trên điện thoại | Đăng nhập |
| Mã dự phòng bị ngắt giữa dòng, dễ chép sai | Cài hai lớp |

## Còn lại ở trang đăng nhập
Nằm trong template gốc của Keycloak 26.8.4. Không sửa vì phải chép template, nâng cấp sẽ khó:
- Ô email chỉ đọc ở trang nhập mã không có nhãn cho trình đọc màn hình.
- Trang tạo tài khoản báo một lỗi script trong trình duyệt, không ảnh hưởng thao tác.

## Test đã sửa
Ba chỗ trong `apps/admin/e2e`, vì giao diện đổi có chủ ý; điều được kiểm vẫn giữ: câu "Cần xem: 1 ca lệch tiền." nay là danh sách đúng một mục; liên kết "Xem cảnh báo" nay là "1 cảnh báo"; màu nền trang đăng nhập.

## Chưa kiểm
- Chưa có người ngoài dùng thử. "Dễ dùng hơn" hiện là nhận định khi thiết kế, chưa đo.
- Máy tính bảng thật trong bếp, máy in thật.
- Giao diện đăng nhập trên staging: cấu hình đã có, chưa triển khai.

## Bản lần bốn đã bỏ (23/12/2026)

Đã thử góc sắc, bỏ hết viền và thêm hình món minh họa, rồi quay về bản lần ba theo yêu cầu. Kiểm lại sau khi quay về: `make e2e` 58 + 5, `make guide` 7, `make preview` 54, test đơn vị 35, đều đạt; 40 ảnh hướng dẫn đã chụp lại.

## Bản lần năm đã bỏ (23/12/2026)

Đã dựng bản góc vuông hẳn (khung tím đậm, các ô ghép sát, bếp nền tối) cho cả bốn giao diện, rồi quay về bản lần ba theo yêu cầu. Mã và ảnh hướng dẫn trùng khớp bản lưu trước khi làm. Kiểm lại sau khi quay về: `make e2e` 58 + 5, `make preview` 54, test đơn vị 35, đều đạt.

## Bớt chữ, nhìn là hiểu (23/12/2026)

Giữ nguyên phong cách bản lần ba, chỉ sửa trang quản trị ở những chỗ phải đọc nhiều.

| Trước | Sau |
|---|---|
| Ô bàn ghi "2 chờ mang ra", "1 đang chờ bếp", "Trống" | Biểu tượng kèm số; bàn trống chỉ có dấu + |
| Mỗi món lặp lại nhãn trạng thái, "gọi lúc", hai nút chữ | Món gom theo chặng, tên chặng viết một lần; nút ✓ và ✕ |
| Ca liệt kê tám dòng tiền | Nhãn lệch, số phải có, số đếm được; cách tính gập lại |
| Cảnh báo là một câu văn | Số tiền lớn; hủy nhiều thì hai thanh so sánh; lệch ca thì chấm tròn |
| Phiếu duyệt là bốn dòng chữ | Nhãn bàn, nhãn "ghi hao hụt", lý do, người xin |
| Câu giải thích dưới tiêu đề luôn hiện | Nút "i", bấm mới mở |
| Thối tiền chữ nhỏ, mệnh giá nút nhỏ | Số thối lớn, nút mệnh giá to |

Kiểm: `make e2e` 58 + 5, `make guide` 7, `make preview` 54 (ba cỡ, có axe), test đơn vị 36, đều đạt.

Test đã sửa vì chữ đổi có chủ ý: câu đếm bàn nay kiểm bằng số trên nút lọc; "Đã gửi bếp" và "Đã phục vụ" nay đếm số món trong đúng nhóm; "xin tính tiền lúc" nay là nhãn "Xin tính tiền"; một ảnh hướng dẫn cảnh báo khoanh vào tiêu đề thay cho câu văn.

Chưa kiểm: nhân viên mới có hiểu ngay các biểu tượng trên ô bàn không. Trên máy cảm ứng không rê chuột để xem tên được, nên bảng nghĩa nằm trong hướng dẫn.

## Màu chủ đạo theo logo (23/12/2026)

Chỉ đổi màu, giữ nguyên bố cục, bo góc và chữ. Mã màu đo từ ảnh logo người dùng gửi.

| Màu | Lấy từ | Dùng cho |
|---|---|---|
| Chàm `#323dd1` | Phần chàm của biểu tượng | Nút chính, mục đang chọn, số việc chờ, favicon |
| Xanh đen `#020558` | Chữ trong logo | Đầu trang khách, khối cuối trang giới thiệu |
| Chàm đậm `#252da6`, các nền nhạt và xám | Pha từ chàm | Rê chuột, chữ trên nền nhạt, nền, viền |

Tương phản đo được: chữ trắng trên chàm 7,7; chàm trên nền nhạt nhất cho nhãn 6,3; chữ phụ trên nền trang 5,8; viền ô nhập trên nền trắng 3,4.

Kiểm: `make e2e` 58 + 5, `make guide` 7, `make preview` 54 (ba cỡ, có axe), test đơn vị 36, đều đạt. Test nền trang đăng nhập đổi mã màu mong đợi vì màu đổi có chủ ý.

Chưa làm: logo chưa được đưa vào sản phẩm. Ảnh chia sẻ và trang giới thiệu vẫn dùng chữ Omnistock.

## Dễ dùng hơn (23/12/2026)

Cài thêm hai skill: `taste-skill` (thẩm mỹ, câu chữ) và `ux-flow` (rà luồng việc); nay đã gộp vào `omnistock-design` và `ui-check`. Rồi đọc mã và ảnh của luồng gọi món, bếp, thu tiền, duyệt và khách quét mã để tìm chỗ vướng. Không đổi màu, bo góc hay API.

| Chỗ vướng | Mức | Đã sửa |
|---|---|---|
| Nhân viên không ghi chú được cho món không có tùy chọn | Cao | Nút "Ghi chú" ở từng món trong lượt gọi |
| Điện thoại khách tự tải lại trang thì mất hết món đang chọn | Cao | Giữ trong thẻ trình duyệt tối đa 2 giờ, kèm mã lượt gọi; giá lấy lại từ thực đơn |
| Bấm nhầm bàn trống là bàn bị mở, phải đi vòng mới trả được | Vừa | Nút "Trả bàn trống" ngay ở màn gọi món; nút lùi về thẳng sơ đồ bàn |
| Lý do hủy và bàn chuyển tới nằm trong danh sách thả xuống | Vừa | Hiện hết thành nút, chạm một lần; số phần có nút − + |
| Chưa mở ca mà thu tiền thì nút đậm là "Đóng" | Vừa | Nút đậm là "Mở ca" |
| Gửi bếp, duyệt, nhận lượt khách, đóng bàn xong không có gì báo | Vừa | Báo ngắn ở góc màn hình |
| Hộp thu tiền đóng lại là mất số tiền thối | Vừa | Báo "Thối lại" còn hiện 15 giây |
| Báo lỗi trên điện thoại che thanh mục ở đáy | Vừa | Nằm trên thanh mục |
| Cuộn thực đơn dài thì ô tìm và nhóm món trôi mất | Vừa | Dính trên đầu khi cầm điện thoại dọc |
| Khách không biết đã chọn món nào nếu không mở giỏ | Vừa | Số phần hiện ngay ở món |
| Bàn vừa mở ghi "0 đ" | Thấp | "Chưa có món" |

Kiểm: `make e2e` 60 + 5 (thêm 2: trả bàn mở nhầm và ghi chú, ở hai cỡ máy), `make guide` 7, `make preview` 57 (thêm ba hộp hỏi), test đơn vị 39, đều đạt. axe từng báo lỗi ở ô thông báo mới, đã sửa.

Test đã sửa vì thao tác đổi có chủ ý: chọn lý do hủy và chọn bàn nay là chạm vào nút thay cho danh sách thả xuống.

Chưa làm: chưa thử với nhân viên quán thật.

## Lần năm: gọn lại, có ảnh (23/12/2026)

Theo góp ý "rối rắm, nhiều chữ", "nội dung dài bị vỡ, lệch", "không có ảnh món".

| Trước | Nay |
|---|---|
| Đầu trang nhiều hàng, 4–6 nút | Một hàng: một nút chính, tối đa một nút phụ, còn lại trong "…" |
| Ô chọn cửa hàng chiếm một hàng ở mọi trang | Nằm cạnh tên quán |
| Danh sách nào cũng có ô tìm và bộ lọc | Chỉ khi có từ 8 mục |
| Giỏ món che nửa màn hình điện thoại | Thu thành một thanh, bấm để mở |
| Món, nguyên liệu chỉ có hình vẽ | Có ảnh thì hiện ảnh |
| Kiểm kê ghi "sổ → đếm", nhãn đè lên số | Số đếm và phần lệch |
| Máy tính bảng dùng bố cục máy tính, bị bóp cột | Bố cục riêng: nút xuống dưới, kho hai cột |

Kiểm: 88 màn hình ở ba cỡ với tên dài và số lớn, không kéo ngang, axe không lỗi; 74 + 5 test trình duyệt.

Test đã sửa vì thao tác đổi có chủ ý: việc nằm trong "…", tên nút ngắn hơn, ô tìm chỉ hiện từ 8 mục, giỏ phải mở trên điện thoại.

Chưa làm: chưa thử với nhân viên quán thật.

## Lần bảy: phiếu nhập và các màn chính (23/12/2026)

Theo góp ý: phiếu "chắp vá", viền và màu "quá đậm, thô", muốn "giống một ứng dụng chuyên nghiệp".

| Trước | Nay |
|---|---|
| Phiếu là một cột ô nhập rời, ô chọn của trình duyệt | Khối trắng có tên trên nền xám, hai cột ở máy tính, ô chọn có tìm kiếm |
| "(không bắt buộc)" ở nhiều ô, lỗi chỉ hiện khi bấm lưu | Dấu * ở ô bắt buộc, lỗi hiện khi rời ô |
| Nhập mười món phải mở phiếu mười lần | **Lưu và thêm tiếp** |
| Màu cỡ của áo gõ mỗi ô một giá trị | Một ô, gõ rồi Enter, có gợi ý |
| Viền đậm, chữ đậm 700, chàm đậm | Viền nhạt, đậm nhất 600, chàm pha sáng `#4652e0` |
| Thực đơn hai cột, nút "Sửa" lặp ở mỗi món | Bảng có ảnh, sắp theo cột, bấm cả hàng |
| Kho là lưới thẻ thưa | Bảng theo nhóm Hết, Sắp hết, Còn, có thước và mức nhắc |
| Sơ đồ bàn không có số liệu chung | Dải: tạm tính chưa thu, bàn có khách, món chờ mang ra, món chờ bếp |
| Ô món chỉ có hình nhỏ ở góc | Quán có ảnh thì ảnh chiếm đầu ô |
| Giỏ không có thành tiền từng dòng | Như hóa đơn: tên, thành tiền, số lượng |

**Lỗi tìm được khi kiểm:** quét hai mã liền nhau đúng lúc bảng mã vạch vừa tải về thì mất số của mã đầu (mất 24 lon trong ca kiểm kê; 3/30 lần chạy). Đã sửa ở `use-scanner.ts`, thêm 2 test đơn vị; chạy lại 80/80 lần đạt.

**Đánh đổi:** viền ô nhập nay nhạt hơn mức tương phản 3:1 mà WCAG khuyên cho viền, theo ý người dùng. Chữ vẫn đạt AA (trắng trên nút 5,9).

Test đã sửa vì màn hình đổi có chủ ý: tên nút, ô chọn kiểu mới, ảnh và giá của món nằm ở ô khác của hàng.

Chưa làm: thử với nhân viên quán thật; người dùng chưa nhận xét bản này.

## Lần tám: nâng cấp thẻ món, điều hướng, giỏ hàng (24/12/2026)

Theo quy trình ba bước ở skill `ui-revamp`: token, thành phần lõi, trạng thái chờ. Bản cũ còn ở `docs/thiet-ke/ban-truoc-revamp-2026-12-24/`.

| Trước | Nay |
|---|---|
| Khối nào cũng phẳng như nhau, phân biệt bằng viền | Ba bậc nổi: nền xám, khối trắng, thứ bấm được có bóng nhẹ |
| Mục đang mở trên thanh bên chỉ đổi màu chữ | Nổi thành thẻ trắng; điện thoại có viên nền sau biểu tượng |
| Bàn trống và bàn có khách gần giống nhau | Bàn trống chìm, bàn có khách nổi, bàn cần người có viền chàm |
| Ảnh món nhỏ trên điện thoại | Ảnh chiếm đầu ô ở mọi cỡ |
| Đang tải là vài thanh xám chung cho mọi màn | Khung chờ đúng hình màn sắp hiện: danh sách, ô, cột bếp, số liệu |
| Giỏ của khách chỉ có chữ | Phiếu kéo từ dưới, có ảnh, nút tăng giảm |

**Lỗi tìm được khi kiểm, đã sửa:** ô có gợi ý vẫn tính là "đang mở" khi không còn gợi ý nào, khiến trình đọc màn hình mất phần còn lại của phiếu; nhãn nút giỏ của khách khác chữ đang hiện.

Chưa làm: thử với nhân viên quán thật; người dùng chưa nhận xét bản này.

## Lần chín: xây lại khung quản trị (24/12/2026)

Theo góp ý: "thiếu quá nhiều chức năng, như đăng xuất", "danh sách quán có quá nhiều mà không cho search", "UI rất sơ sài". Bản cũ còn ở `docs/thiet-ke/ban-truoc-2026-12-24-khung/`.

**Vì sao trước đó không thấy:** nút Đăng xuất có, nhưng nằm dưới danh sách quán; dữ liệu thử chỉ có 2–3 quán, còn tài khoản thật có hơn 8.000. Nay có ca kiểm với 900 quán, và đòi Đăng xuất phải nằm trong tầm nhìn.

| Trước | Nay |
|---|---|
| Đăng xuất ở cuối danh sách quán | Nút tài khoản ở góc trên phải, luôn thấy |
| Đổi quán phải cuộn, không tìm được | Ô tìm không cần dấu, Enter là mở; quán mở gần đây ở trên cùng |
| Chỉ có một quán vẫn phải chọn | Vào thẳng |
| Muốn tạo đơn phải về đúng trang | **Tạo đơn** ở mọi trang |
| 14 mục một hàng dài | Sáu nhóm có tên; thu gọn được |
| Tấm trắng kéo tới đáy dù chỉ có vài dòng | Tấm cao vừa nội dung, đầu trang tách ra trên nền xám |
| Trong ngày: nửa phải trống | Giờ bán và ca bên trái, món bán chạy bên phải |
| Nhân viên, danh sách quán của vận hành: danh sách rời | Bảng, sắp theo cột |

**Lỗi tìm được khi kiểm, đã sửa:**
- Trên máy tính bảng, 15 màn có bảng bị khuất cột cuối. Phép kiểm cũ chỉ đo cả trang nên bỏ sót; nay đo từng bảng, và bảng tự đổi sang dạng hai dòng khi thiếu chỗ. Lỗi này có thể đã có từ trước lần chín.
- Bảng quán của vận hành: lý do khóa dài đẩy mất nút khóa, mở lại.
- Thông báo "Đã thu" che nút Hoàn tiền và Đóng bàn trên điện thoại.
- Phiếu tạm tính in dính nút của đầu trang.
- Tên tài khoản hiện ngược ("Quán Chủ").

**Kết quả:** 279/279 màn hình ở ba cỡ, 158/158 test trình duyệt qua Keycloak thật, 17/17 trang giới thiệu, 25/25 bộ ảnh hướng dẫn. Backend không đổi nên không chạy lại `make verify`.

**Test đã sửa vì thao tác đổi có chủ ý:** danh sách thành bảng, đăng xuất và thêm điện thoại nằm ở nút tài khoản, một quán thì vào thẳng. Test "không lưu gì ở trình duyệt" nay cho đúng một thứ: mã các quán mở gần đây, vẫn không có token.

Chưa làm: thử với nhân viên quán thật; người dùng chưa nhận xét bản này.

## Lần mười: trang khách gọi món (24/12/2026)

Theo góp ý: "phần gọi món của user cũng đang quá sơ sài". Bản cũ còn ở `docs/thiet-ke/ban-truoc-2026-12-24-khach/`.

| Trước | Nay |
|---|---|
| Bấm món là thêm ngay, không xem được ảnh lớn, mô tả | Bấm món để xem kỹ, bấm **+** để thêm nhanh |
| Muốn bớt phải mở giỏ | **−** và **+** ngay trên món |
| Hơn 310 px đầu màn chưa có món; ảnh nhỏ | Ảnh món lớn, đầu trang còn 64 px |
| Máy tính là một cột hẹp giữa trang trống | Ba cột món, giỏ mở sẵn bên phải |
| "Đã gọi" trộn trạng thái với hóa đơn | Chia theo đang chờ, đã mang ra, đã hủy; tiền ở khối riêng |
| Gọi thêm món cũ phải tìm lại trong thực đơn | **Gọi thêm** ngay ở món đã gọi |
| Nút gọi nhân viên nằm khuất | Ở đầu mọi trang |

Backend không đổi: lượt đầu vẫn chờ xác nhận, gửi lại vẫn không trùng, giá vẫn do máy chủ tính.

**Test đã sửa vì thao tác đổi có chủ ý:** thêm nhanh nay là nút **+**. Thêm ca mới cho máy tính, cho "Gọi thêm" và cho quán chưa có ảnh.

**Kết quả:** 283/283 màn hình, 160/160 test trình duyệt qua Keycloak thật, 17/17 trang giới thiệu, 25/25 bộ ảnh hướng dẫn. Backend không đổi nên không chạy lại `make verify`.

Chưa làm: thử trên điện thoại thật và với khách thật; người dùng chưa nhận xét bản này.

## Lần mười một: hình ảnh, ô nhập, phân trang, mất kết nối (24/12/2026)

Theo góp ý: danh sách "toàn là chữ", ô nhập không có gợi ý, số chỉ gõ được mà không bấm tăng giảm được, không có phân trang, màn mất kết nối kém. Bản ngay trước đợt này không lưu riêng; bản gần nhất còn giữ là `docs/thiet-ke/ban-truoc-2026-12-24-khung/`.

| Trước | Nay |
|---|---|
| Món chưa có ảnh chỉ hiện biểu tượng | 37 ảnh mẫu theo tên món, giấy phép CC0; có dạng lưới ảnh. Khách chỉ thấy khi chủ quán bấm **Dùng ảnh mẫu** |
| Nhân viên chỉ có tên | Ảnh nhân viên (TEN-7), chưa có thì chữ cái trên nền màu riêng |
| Nhiều ô nhập trống trơn | Ô nào cũng có gợi ý |
| Số phải gõ | Có **−** và **+**, phím mũi tên, vẫn gõ thẳng được. Ô quá hẹp thì ẩn hai nút, nhường chỗ cho con số |
| Giỏ gọi món, tách bill, combo, khách lấy thay, trang khách: số chỉ bấm **−** **+**, không gõ được | Gõ thẳng được ở mọi chỗ; bỏ trống thì về số cũ, quá mức thì về mức cao nhất |
| Danh sách dài cuộn mãi | 20 dòng một trang |
| Mất kết nối là một dòng chữ | Dải báo trên cùng, dữ liệu cũ ở lại, tự thử lại sau 5 giây |

**Lỗi tìm được khi kiểm, đã sửa:** ở 7 phiếu, nút **−** **+** chiếm hết chỗ nên con số bị khuất; ở ô "Tích %" của luật điểm, gõ không vào và phiếu lưu số cũ. Test trình duyệt bắt được, bộ ảnh thì không, nên bộ ảnh nay đo chỗ trống của mọi ô số. Ở Quầy, xóa trống rồi gõ 5 ra 15. Người dùng tự thấy số giữa hai nút không gõ được: lần soát đầu chỉ xem ô nhập mà bỏ sót các nút có sẵn; nay bộ ảnh kiểm cả hai.

**Test đã sửa vì thao tác đổi có chủ ý:** bỏ ảnh món thì về ảnh mẫu, không về biểu tượng; danh sách quán hiện "1–20 trong 900". Một ca bộ ảnh chập chờn vì bấm trong lúc trang đang chuyển, nay đợi trang mới.

**Kết quả:** 24/12/2026: bộ ảnh 351/351, trình duyệt 168/168, ảnh hướng dẫn 25/25, trang giới thiệu 17/17, `make web-check` đạt, `make verify` 466 test đạt. Các số này gồm cả [ngành hàng và đường dẫn trang](35-nganh-hang.md).

Chưa làm:
- Phân trang ở máy chủ: làm sau, xem [48](48-xem-dong-cu.md).
- Bỏ ảnh nhân viên chỉ gỡ liên kết, tệp còn trong kho ảnh.
- Đặc tả TEN-7 (mức Đỏ) chờ người review. Chưa thử với nhân viên quán thật.

## Lần mười hai: phong cách bán hàng đa kênh (28/12/2026)

Theo yêu cầu: "revamp lại UI chuẩn, phong cách bán hàng đa kênh, chuyên nghiệp". Bản cũ còn ở `docs/thiet-ke/ban-truoc-2026-12-28/` (mã và bốn ảnh). Chỉ đổi trang quản trị; màu chàm, bo góc, font giữ nguyên.

| Trước | Nay |
|---|---|
| Đơn Shopee, mang đi, tại quầy cùng một ô chàm nhạt | Mỗi kênh một màu, giống nhau ở Đơn hàng, Kênh bán, ô **Bán qua**, Báo cáo |
| **Trong ngày** không nói tiền tới từ kênh nào; ở Báo cáo thì nằm cuối trang | **Theo kênh bán** ngay dưới số bán được, ở cả hai trang. Chỉ bán tại chỗ thì không hiện |
| 212 px mới tới tấm nội dung (1440×900, quán sắp hết hạn gói) | 142 px |
| Thanh bên tràn, phải cuộn mới thấy Nhân viên, Thiết lập | Đủ 19 mục của chủ cửa hàng bán lẻ; **Kênh bán**, **Đơn web** thành nhóm **Đa kênh** |
| Quầy 3 hàng một dòng | 4 hàng một dòng |

**Lỗi tìm được khi xem ảnh, đã sửa:** ô hàng nhiều loại bị dòng "6 loại" đè lên tên; biểu tượng kênh mất màu ở dòng đang trỏ tới trong ô chọn.

**Kết quả:** bộ ảnh 583/583 (thêm ca chọn kênh bán), test đơn vị 257/257 (thêm hai ca thanh kênh). Biểu tượng trắng trên màu kênh đạt từ 4,76:1. `use-scanner.test.tsx` đỏ một lần khi chạy cùng lúc với bộ ảnh vì đo theo thời gian; chạy riêng năm lần đều đạt, không sửa test.

Chưa làm:
- `make e2e` và `make guide`: Docker trên máy không phản hồi. Ảnh ở `docs/huong-dan/` vì vậy **còn là giao diện cũ**.
- Người dùng đã duyệt giữ màu kênh (28/12/2026).

## Lần mười ba: trang khách, bộ lọc, lúc chờ, trang đăng nhập (28/12/2026)

Phần A của đợt làm lại giao diện, kế hoạch người dùng duyệt ngày 28/12/2026. Bản cũ ở cùng thư mục `docs/thiet-ke/ban-truoc-2026-12-28/`, gồm cả giao diện Keycloak.

| Trước | Nay |
|---|---|
| Giỏ của khách trên máy tính: "55.000 ₫" gãy ba dòng khi ghi chú phí dài | Một dòng |
| Khách qua 330 px mới thấy món đầu tiên (390×844, phí dài) | 204 px; quán có thêm phụ thu bàn thì 220 px |
| Đơn hàng trên điện thoại: hàng đầu tiên ở 372 px | 317 px; hết dải nhắc gói cước thì 265 px, **vẫn quá mức 220** |
| Máy tính bảng: bộ lọc bị cắt đôi ở nút thứ hai | Thu thành một ô chọn khi không đủ chỗ |
| Viền tiêu điểm 2,17:1 trên trắng | 3,56:1 trên trắng, 3,2:1 trên nền trang |
| Trang đăng nhập lệch màu, độ đậm, bo góc | Theo `palette.css` |
| Mở một đơn, một bàn thì khung chờ là danh sách | Khung hai ngăn |

**Lỗi tìm được khi xem ảnh, đã sửa:** biểu tượng kênh vẫn chìm màu ở dòng đang chọn (lần mười hai tưởng đã sửa), nay bộ ảnh đo màu nét; phiếu **Người liên hệ** vẽ khung chờ ở cuối trang và chờ mãi khi tải hỏng; màn Quầy mở từ báo giá, phiếu tìm lô, danh sách người giao bỏ dữ liệu cũ khi một lần tải lại hỏng.

**Kết quả:** `make web-check` đạt (test đơn vị 257, 13, 5), bộ ảnh 586/586 (thêm ba ca).

Chưa làm:
- `make e2e`, `make guide`: Docker trên máy vẫn không phản hồi. Trang đăng nhập mới chỉ tính tương phản, **chưa xem bằng mắt**.

## Lần mười bốn: logo thật, bố cục, cảnh báo (28/12/2026)

Theo ba góp ý cùng ngày: logo nền tảng phải là logo thật; layout gắn kết, dễ dùng; cảnh báo không chuyên nghiệp, không đồng nhất. Bản trước từng bước ở `docs/thiet-ke/ban-truoc-2026-12-28/`: `admin-truoc-logo.tgz`, `admin-truoc-gan-ket.tgz`, `admin-truoc-canh-bao.tgz`, ảnh hướng dẫn cũ ở `anh-huong-dan.tgz`.

| Trước | Nay |
|---|---|
| Kênh bán là biểu tượng tự vẽ | Logo của Shopee, ShopeeFood, Lazada, Zalo, Facebook, TikTok, GrabFood. TikTok Shop dùng logo TikTok. **Phải xin phép từng hãng trước khi phát hành** (L11, `docs/04-phap-ly-tuan-thu.md`) |
| Ô **Bán được** nhồi 4–5 dòng chữ nhỏ, ba ô bên cạnh trống | So với kỳ trước ngay dưới số; chi tiết thành một dòng ngang |
| **Cần duyệt**: hàng nào cũng có nút đậm | Nút nền chàm nhạt, thẳng hàng với tên việc |
| Rời màn khi còn dở (Gọi món, Quầy, Trả hàng, Thiết lập): hộp của trình duyệt | Hộp của Omnistock, nút nói rõ việc |
| Lỗi trong phiếu chép ở hơn 30 nơi, dải báo mỗi nơi một kiểu | `Problem`, `Notice`, `ConfirmDialog`; trang khách `Bar` |

**Lỗi tìm được khi xem ảnh, đã sửa:** số bàn hiện "10 /14"; biểu tượng cách chữ quá xa trong hộp hỏi; nút "…" ở **Khách hàng** đứng trước nút chính, khác các màn khác.

**Test đổi có chủ ý:** `settings.spec.ts` bấm **Ở lại** trong hộp mới thay vì đóng hộp của trình duyệt; điều được kiểm giữ nguyên.

## Lần mười lăm: nhóm trên thanh bên, bỏ nền xám (28/12/2026)

Theo góp ý "tìm cách gom nhóm khác cho sidebar, không thích layout màu nền xám xám". Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-thanh-ben.tgz`.

| Trước | Nay |
|---|---|
| Bảy nhóm, tên nhóm là chữ nhỏ, 23 mục cùng một cỡ, cùng có biểu tượng | Cây hai tầng: ba việc trong ngày ở trên, rồi năm nhóm có biểu tượng, mục con thụt vào |
| **Kênh bán**, **Đơn web** ở nhóm **Đa kênh**; **Báo cáo** ở **Quản lý** | **Đơn web** về **Bán hàng**; **Tiền và ca**, **Kênh bán**, **Báo cáo** về nhóm **Tiền** |
| Tấm trắng nổi trên nền xám `#f1f3f8` | Một mặt trắng liền, ngăn bằng đường kẻ |
| Phiếu nhập, trang chọn quán, trang khách, đăng nhập: nền xám | Nền chàm rất nhạt `#f0f2fe` |

Quyền xem từng mục, đường dẫn và số việc chờ không đổi. Trên điện thoại, **Thêm** xếp theo nhóm mới.

**Test đổi có chủ ý:** test menu trong `preview/screens.spec.ts` viết lại theo cách mở, gập mới.

## Lần mười sáu: ít kiểu chữ, biểu tượng nhẹ (28/12/2026)

Theo góp ý "quá nhiều font style, icon đậm nên đọc rất khó focus". Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-kieu-chu.tgz`.

Đo phần nhìn thấy ngay ở 1440×900, dữ liệu xem thử. Kiểu là một cặp cỡ và độ đậm; chữ đậm tính từ 500 trở lên:

| Màn | Kiểu chữ | Phần chữ đậm |
|---|---|---|
| Trong ngày | 11 → 7 | 66% → 44% |
| Bàn | 13 → 9 | 53% → 29% |
| Cần duyệt | 8 → 5 | 65% → 37% |
| Đơn hàng | 8 → 5 | 83% → 47% |
| Thực đơn | 8 → 5 | 74% → 24% |
| Kho | 8 → 6 | 82% → 45% |
| Báo cáo | 10 → 7 | 62% → 45% |
| Nhân viên | 8 → 5 | 50% → 20% |

- Bốn cỡ 13, 15, 18, 26 thay cho tám cỡ; ba độ đậm 400, 500, 600 thay cho 400, 500, 550, 600.
- Biểu tượng nét 1,5 px thay cho 2 px, màu chữ phụ; bỏ hẳn ở tab và nhãn số liệu.
- Số việc chờ ở thanh bên và tab: nền chàm nhạt thay cho nền đặc. Thanh dưới của điện thoại giữ nền đặc.
- Áp cho cả trang khách gọi món. Ghi chú cho bếp giữ 16 px.

## Lần mười bảy: màn một bàn, đệm thanh bên (28/12/2026)

Theo góp ý "thiết kế lại giao diện" kèm ảnh màn một bàn, và "sidebar bổ sung thêm padding cho các nút bấm và icon". Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-mot-ban.tgz`.

| Trước | Nay |
|---|---|
| Mỗi chặng một nhãn màu rời, món không có ảnh | Dải tên như nhóm của mọi danh sách; món có ảnh của quán, chưa có thì ảnh mẫu |
| Nút dấu tích không chữ, đổi chỗ khi thiếu nút hủy | Nút **Đã ra** (điện thoại chỉ còn dấu tích), chỗ cố định |
| Cột tiền ở bill gãy vì nút bỏ đẩy số vào trong | Số luôn sát mép phải |
| **Gọi món** và **Thu** cùng đậm | Còn tiền phải thu thì chỉ **Thu** đậm. Phục vụ không thu tiền nên **Gọi món** vẫn đậm |
| Hàng thanh bên 32 px, đệm 12 px | 40–44 px, đệm 14 px; mục con 36 px |

Áp cho cả màn xem một đơn. Quyền, thứ tự chặng, câu chữ về tiền không đổi. Ảnh lấy theo tên món, nên món đã đổi tên sau khi bán thì dùng ảnh mẫu.

Kết quả: 590/590 ảnh xem thử của bản này đạt. Test trình duyệt chạy trọn cùng bản lần mười tám.

## Lần mười tám: bớt thông tin, dọn quán thử (28/12/2026)

Theo yêu cầu soát mọi màn xem chỗ nào quá nhiều thông tin, rối, chồng chéo. Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-go-roi.tgz`.

| Màn | Trước | Nay |
|---|---|---|
| Trong ngày, Báo cáo | Dưới số chính có tới 6 khoản, 3 dòng trên điện thoại | Còn số đơn; tiền bán gồm những khoản nào nằm sau nút "i" |
| Trong ngày | Lời nhắc mức doanh thu năm đứng trên cùng | Xuống dưới số liệu trong ngày |
| Quầy | Giỏ bốn món là nút **Thu** bị đẩy khỏi màn hình | Danh sách tự co, nút **Thu** luôn thấy |
| Cửa hàng | Ba đường dẫn nhỏ dưới tên quán | Một nút "…" |
| Bàn gộp | Bill và nút "Tách Bàn…" lẫn một hàng | Hàng này chỉ có bill và chữ "Đang gộp…"; tách bàn nằm ở "…" |
| Kho, Ra vào | Bảng đầy số 0 | Ô không phát sinh là dấu gạch |
| Điện thoại | Dải nhắc hạn gói ở mọi trang | Chỉ ở **Trong ngày** và **Cửa hàng**; quá hạn vẫn hiện ở mọi trang |
| Điện thoại | Nút tải tệp rơi một mình một hàng, tên trang Mã QR bị cắt, ghi chú giá dài 4 dòng, chữ đè nhau ở Đặt bàn | Đã gọn |

Đổi có chủ ý trong test: các nút đã vào "…" thì mở menu rồi bấm; tiền giờ ở báo cáo thì mở nút "i" rồi vẫn so đúng số tiền. Quyền, thứ tự luồng, câu chữ về tiền không đổi.

Kết quả: 334/334 test trình duyệt, 590/590 ảnh xem thử, 257/257 test của trang quản trị, 13/13 của trang khách. Ảnh hướng dẫn: 46/47 bài ở lượt chạy trọn, bài còn lại trỏ bộ lọc cũ, sửa kịch bản rồi chạy riêng thì đạt.

Còn lại: màn **Lịch hẹn** ở cỡ 1280 px, bộ lọc cuối phải kéo ngang mới thấy đủ.

**Dữ liệu máy dev.** Khoảng 22.000 quán do test sinh ra đã được xóa theo yêu cầu người dùng; bản đang dùng có 10 quán mẫu và một đại lý (`make demo`, xem `docs/10-devops.md`).

## Lần mười chín: trang chọn quán (28/12/2026)

Theo yêu cầu có lối về trang chọn quán, lọc theo lĩnh vực, sắp xếp, và thấy quán mở gần đây. Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-chon-quan.tgz`.

| Chỗ | Nay |
|---|---|
| Hộp đổi quán | Nút **Xem chi tiết mọi cửa hàng** ở chân hộp, luôn thấy dù danh sách dài |
| Trang chọn quán | Lọc **Lĩnh vực** kèm số quán; chỉ hiện lĩnh vực đang có, đại lý đứng riêng |
| | **Sắp xếp**: tên A–Z, Z–A, mở gần đây, theo lĩnh vực; máy nhớ lựa chọn |
| | **Mở gần đây**: ba quán, mới nhất trước. Đang tìm hoặc lọc thì ẩn |
| Thẻ quán | Thêm tên lĩnh vực |

"Mở gần đây" lưu trên từng máy, chỉ gồm mã quán; đổi máy hoặc xóa dữ liệu trình duyệt thì mất.

Kết quả: lượt chạy trọn đạt 593/593 ảnh xem thử và 334/336 test trình duyệt. Hai lượt đỏ là cùng một test: trình duyệt chỉ được nhớ mã quán, mà bản đầu lưu thêm giờ mở. Đã bỏ phần giờ, giữ nguyên test; sau đó chạy lại các bài về phiên đăng nhập và chọn quán (16/16), ảnh các màn chọn quán (14/14), 261/261 test của trang quản trị, bài hướng dẫn 1 và 14 (11/11).

## Lần hai mươi: trang chọn quán, biểu tượng thanh bên, bảng phân quyền (28/12/2026)

Theo góp ý "chỉnh lại UI cho chuyên nghiệp, hiện đại" ở trang chọn quán, và "bổ sung icon cho subitem, sửa lỗi khi thu nhỏ bị overflow khi có scrollbar". Bản trước: `docs/thiet-ke/ban-truoc-2026-12-28/admin-truoc-chon-quan-2.tgz`.

| Trước | Nay |
|---|---|
| Nền tím nhạt, lưới thẻ giống hệt nhau | Khung trắng như bên trong: lĩnh vực ở thanh bên, mọi quán là bảng |
| Mọi ô chữ cùng một màu chàm | Mỗi lĩnh vực một sắc nhạt cố định; quán có logo thì vẫn hiện logo |
| "Chủ quán" lặp ở từng thẻ | Cột vai trò chỉ hiện khi bạn giữ vai trò khác nhau ở các quán |
| Quán mở gần đây trông y như danh sách dưới | Ba thẻ nổi trên một hàng, cả ở điện thoại |
| Mục con ở thanh bên không có biểu tượng | Có, nhỏ hơn và thụt vào; **Tiền và ca**, **Kho**, **Khách hàng** đổi biểu tượng để không trùng với nhóm |
| Thu gọn thanh bên mà có thanh cuộn thì các nút tràn ngang | Giấu thanh cuộn khi thu gọn, vẫn cuộn được; khi mở rộng dùng thanh cuộn mảnh |

`preview/sidebar.spec.ts` bật thanh cuộn thật (Playwright mặc định giấu) rồi đo: bản cũ tràn 5 px, bản mới 0.

Đổi có chủ ý trong test: ở máy tính, lĩnh vực là nút ở thanh bên thay cho ô chọn.

**Bảng phân quyền.** Theo góp ý "phần phân quyền chưa làm rõ, chưa có matrix phân quyền cụ thể". **Nhân viên** có thêm phần **Phân quyền**: từng việc, theo cả bảy vai trò, chọn được riêng một vai trò kể cả vai trò riêng của quán. Không đổi quyền nào. Cùng bảng ở `docs/08-nghiep-vu-chuan.md` mục 9.

- `e2e/rights.spec.ts` gọi máy chủ thật bằng từng vai trò cho từng việc rồi so với bảng. Thử sửa sai một ô ("Báo hết món" của thu ngân) thì test đỏ đúng ô đó.
- Test này chỉ biết được hay không. "Có mức", "của mình" do đọc code mà ghi; giới hạn cụ thể nằm ở test riêng của từng việc.
- `rights.test.ts` đỏ khi bảng trong tài liệu khác bảng trên màn hình.
- Lệch tìm thấy: tài liệu ghi phục vụ được xin hoàn tiền, máy chủ từ chối. Chờ người dùng quyết.

Kết quả: ảnh xem thử 600/600, test trình duyệt 338/338, hướng dẫn 48/48, test đơn vị trang quản trị 265/265. Ba bài xem thử từng đỏ ở lượt trước vì hai bộ test chạy chồng, cùng đóng gói lại trang; chạy một mình thì đạt. Không chạy `make verify` vì không sửa `apps/api`.

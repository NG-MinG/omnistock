# 03. Chống gian lận, sai phạm và phá hoại

Tài liệu gồm hai phần: gian lận **trong kinh doanh** (người có quyền hợp lệ làm sai) và tấn công **vào hệ thống**. Phần đầu gây mất tiền thường xuyên hơn nhưng hay bị bỏ quên khi làm phần mềm.

## 1. Nguyên tắc

1. **Không xóa, chỉ ghi thêm.** Đơn, tiền, kho, hóa đơn không có nút xóa. Hủy và sửa là bản ghi mới có người làm, lý do, người duyệt.
2. **Người làm không tự duyệt.** Áp dụng cho hoàn tiền, hủy món đã nấu, giảm giá vượt mức, điều chỉnh kho.
3. **Tiền chỉ được xác nhận từ nguồn tiền,** tức ngân hàng hoặc cổng thanh toán, không từ ảnh chụp hay lời nói.
4. **Đối chiếu hai nguồn độc lập:** bếp với hóa đơn, tiền đếm với hệ thống, tồn thực với tồn sổ.
5. **Chặn cứng khi chắc chắn, cảnh báo khi nghi ngờ.** Chặn nhầm giờ cao điểm làm cửa hàng tắt luôn tính năng.
6. **Cảnh báo không phải kết luận.** Chỉ nêu sự việc và bằng chứng; con người quyết định kỷ luật hay khóa tài khoản.

## 2. Gian lận trong kinh doanh

### 2.1 Nhân viên

| Mã | Hành vi | Ngăn chặn | Phát hiện |
|---|---|---|---|
| F-01 | Thu tiền mặt rồi hủy đơn hoặc hủy món | Món chưa nấu: bếp xác nhận mới hủy được. Món đã nấu hoặc đã in tạm tính: quản lý duyệt | Tỷ lệ hủy theo nhân viên so với đồng nghiệp cùng ca; hủy ngay sau in tạm tính |
| F-02 | Bán không nhập máy | Bếp chỉ làm theo phiếu hệ thống; khách tự gọi qua QR | Tiêu hao nguyên liệu cao hơn lý thuyết; bàn có khách nhưng không có phiên |
| F-03 | Đưa QR cá nhân để nhận chuyển khoản | QR động hiện trên màn hình phụ hoặc in trên bill, kèm tên chủ tài khoản của quán | Đơn treo chưa trả tăng; tỷ lệ chuyển khoản giảm bất thường theo ca |
| F-04 | Giảm giá hoặc áp voucher khống sau khi khách trả đủ | Hạn mức theo vai trò; sau khi in bill phải có người khác duyệt; không giảm dưới số đã thu; dùng điểm phải gõ đủ số điện thoại khách; mỗi voucher có danh sách ai áp, bill nào (đã có, [CRM-2](specs/CRM-2-diem-hang-voucher.md)) | Giảm giá thêm vào sau bản in đầu |
| F-05 | In bill cũ đưa khách mới | Bill in lại có dòng "BẢN IN LẠI, LẦN n"; sổ phiếu in ghi ai in, lúc nào (PRN-1). QR trên bill mở trạng thái thật: chưa làm, cần mã riêng cho từng bill | In lại nhiều lần; bàn phục vụ hai lượt chung một đơn |
| F-06 | Chuyển hoặc gộp bàn để giấu món | Chỉ chuyển món trong nhóm bàn đang gộp, tổng không đổi; ghi nhật ký từng món ở hai đầu | Món biến mất giữa hai bàn |
| F-07 | Hoàn tiền khống vào túi mình | Hoàn về đúng nguồn đã trả; tiền mặt cần duyệt và xác nhận của khách | Hoàn không kèm hàng trả về kho |
| F-08 | Thiếu tiền ca, bù trừ giữa các ca | Đếm mù: nhập số đếm trước khi thấy số hệ thống | Chênh lệch lặp lại, kể cả thừa tiền |
| F-09 | Mở ngăn kéo khi không bán | Phải chọn lý do | Số lần mở không kèm đơn |
| F-10 | Dùng chung PIN, dùng PIN quản lý | PIN riêng, tự khóa màn hình; duyệt từ điện thoại quản lý thay vì gõ PIN tại quầy | Một PIN ở hai nơi; duyệt khi quản lý không trong ca |
| F-11 | Tích điểm của khách vào số mình | Chỉ gắn khách khi bill còn mở, ghi ai gắn (đã có). Khách tự nhận điểm bằng QR trên bill (chưa làm, chờ xác thực số điện thoại) | Một khách tích điểm quá dày (R11) |
| F-12 | Lấy hàng, khai hủy hỏng hoặc sửa kiểm kê | Kiểm kê mù; người lập khác người duyệt (đã có). Ảnh hàng hỏng kèm phiếu xuất, mỗi ảnh dùng một lần (đã có) | Hao hụt lệch chuẩn theo SKU (R10); so theo người lập phiếu ([INV-6](specs/INV-6-hao-hut-theo-nguoi.md), chưa tự cảnh báo) |
| F-13 | Tắt mạng POS để giấu đơn | Số thứ tự liên tục theo thiết bị | Hụt số; mất mạng riêng một máy trong khi máy khác vẫn có |
| F-14 | Xuất danh sách khách đem bán | Che số điện thoại; xuất dữ liệu cần quyền riêng và xác thực lại | Xem hoặc xuất số lượng lớn |
| F-15 | Bán lẻ: quét món rẻ đưa món đắt, hoặc không quét | Màn Quầy hiện tên và giá lớn cho khách cùng nhìn; chỉ người sửa được giá mới đổi được mã vạch | Kiểm kê theo từng loại lệch với sổ |
| F-16 | Thu tiền mặt rồi ghi khách nợ; thu nợ rồi bỏ túi | Mặc định không ai được nợ, chỉ chủ và quản lý đặt mức; khách quá hạn thì thu ngân không ghi thêm; sổ nợ ghi rõ người ghi, chỉ chủ điều chỉnh ([PAY-5](specs/PAY-5-khach-no.md)) | Khách nói không nợ; tiền ghi nợ trong ca tăng bất thường; khách quá hạn nhiều |
| F-17 | Quán buffet: thu tiền 6 người, bán 4 vé, bỏ túi 2 vé | Bán vé phải ghi số khách; đóng bàn thiếu vé phải có lý do; vé cuối không hủy được khi đã gọi món; hạ số khách thì vẫn đối chiếu với số cao nhất từng ghi ([DIN-9](specs/DIN-9-ve-buffet.md)). **Không chặn hết:** ghi sai số khách ngay từ đầu thì phần mềm không biết | R15; số vé trên báo cáo so với số khách đếm tay |

### 2.2 Khách hàng và người ngoài

| Mã | Hành vi | Ngăn chặn | Phát hiện |
|---|---|---|---|
| F-20 | Ảnh chuyển khoản giả | Chỉ báo "đã nhận" khi có tín hiệu ngân hàng; đúng số tiền **và** mã đơn | Đơn chờ tiền quá lâu |
| F-21 | Kẻ xấu dán đè QR thanh toán của quán | Không dùng QR thanh toán tĩnh dán bàn; QR động theo đơn; nhân viên kiểm tra QR bàn đầu ca | Khách nói đã trả nhưng không có tiền về |
| F-22 | Dán đè QR gọi món dẫn tới trang giả | In tên miền chính thức cạnh QR; trang gọi món không bao giờ hỏi OTP ngân hàng hay số thẻ | Bàn có khách nhưng không có lượt quét |
| F-23 | Gọi món từ xa để phá | Phiên bàn, xác nhận lượt đầu, giới hạn số lượng (xem [02, mục 7](02-giai-phap-ky-thuat.md#7-bán-tại-bàn-bằng-qr)) | Quá nhiều thiết bị một bàn |
| F-24 | Đơn COD ảo, "bom hàng" | Xác thực số điện thoại; đặt cọc với đơn lớn hoặc khách mới | Lịch sử không nhận hàng trong tenant; nhiều đơn cùng địa chỉ/thiết bị |
| F-25 | Gom voucher bằng nhiều tài khoản | Giới hạn theo số điện thoại đã xác thực, thiết bị, địa chỉ; ngân sách tối đa cho chiến dịch. Đã có: mỗi khách một lần theo số điện thoại **chưa xác thực**, tổng lượt và mức giảm tối đa nên thiệt hại có trần | Cụm tài khoản mới dùng chung đặc điểm |
| F-26 | Trả hàng tráo, trả thiếu | Quay video đóng gói gắn mã đơn; kiểm hàng trước khi hoàn | Tỷ lệ trả theo khách, theo SKU |
| F-27 | Đối thủ giữ hết hàng rồi không trả tiền | Giữ hàng có hạn; giới hạn lượng giữ | Giữ nhiều, trả ít |
| F-28 | Đánh giá giả, tống tiền bằng đánh giá xấu | Chỉ đơn đã hoàn thành được đánh giá. Không xóa đánh giá thật chỉ vì xấu | Đánh giá dồn dập trong thời gian ngắn |

### 2.3 Tenant và partner

| Mã | Hành vi | Ngăn chặn | Phát hiện |
|---|---|---|---|
| F-30 | Tenant giấu doanh thu, đòi "hai sổ" | Hệ thống **không có** chức năng xóa đơn, ẩn đơn hay báo cáo riêng cho thuế. Đây là giới hạn sản phẩm, không bán ngoại lệ | Đơn đã trả tiền nhưng chưa có hóa đơn |
| F-31 | Lập cửa hàng ma để lừa khách | Xác thực người đại diện, mã số thuế; giới hạn khi mới mở | Đơn trả trước nhiều nhưng không giao; tài khoản nhận tiền khác tên |
| F-32 | Bán hàng cấm, hàng giả | Danh mục cấm; kiểm duyệt theo từ khóa và hình; kênh báo cáo; gỡ trong thời hạn | Báo cáo của người dùng |
| F-33 | Partner tạo tenant ảo lấy hoa hồng | Hoa hồng tính trên tiền thuê bao đã thu và tenant có hoạt động thật; giữ 30–60 ngày; thu hồi khi hoàn tiền | Nhiều tenant chung thiết bị, tài khoản ngân hàng, mã số thuế |
| F-34 | Partner cướp tenant của nhau | Đổi partner phải do tenant xác nhận; lưu lịch sử | Đổi hàng loạt |
| F-35 | Partner xem hoặc đem dữ liệu tenant đi | Mặc định không có quyền; tenant cấp có hạn giờ, chỉ xem, che dữ liệu khách | Xem ngoài phạm vi yêu cầu hỗ trợ |
| F-36 | Nhân viên cũ, partner cũ còn quyền | Thu hồi tức thì mọi phiên; rà soát quyền hằng quý | Tài khoản không dùng 60 ngày |
| F-37 | Đổi tài khoản nhận tiền của quán | Xác thực lại + chờ 24 giờ + báo mọi chủ sở hữu qua kênh khác | Mọi lần đổi đều là cảnh báo mức cao |

### 2.4 Luật cảnh báo ban đầu (P1)

Bắt đầu bằng luật rõ ràng, giải thích được. Chưa dùng học máy vì chưa có dữ liệu gán nhãn. Ngưỡng là **điểm khởi đầu**, tinh chỉnh theo từng ngành sau 4 tuần chạy ngầm. **Đã chạy: R1, R2, R3, R4, R9, R10, R11, R12, R13, R14, R15, R16** ([RSK-2](specs/RSK-2-canh-bao-va-bao-tin.md)); các luật khác chờ thiết bị, tài khoản nhận tiền, hóa đơn.

| Luật | Điều kiện | Mức |
|---|---|---|
| R1 | Hủy sau khi in tạm tính, giá trị ≥ 100.000đ | Cao |
| R2 | Tỷ lệ hủy của một người ≥ 3 lần trung vị cửa hàng trong 7 ngày, tối thiểu 20 đơn, 5 đơn hủy và 3 người để so | Trung bình |
| R3 | Lệch ca ≥ 50.000đ trong 3 trên 5 ca gần nhất | Trung bình |
| R4 | Đơn đã xong được hoàn tiền mà không có hàng về, cộng dồn mỗi đơn ≥ 100.000đ | Cao |
| R5 | Hụt số thứ tự đơn của một thiết bị | Cao |
| R6 | Đổi tài khoản nhận tiền | Cao, tạm giữ 24 giờ |
| R7 | Xuất hoặc xem > 200 hồ sơ khách trong một giờ | Cao |
| R8 | Đơn đã trả tiền nhưng chưa có hóa đơn khi đóng ngày | Cao |
| R9 | Bill giảm ≥ 100.000đ sau khi in tạm tính, không do chủ quán cho | Cao |
| R10 | Một nguyên liệu hỏng, mất, đếm thiếu ≥ 10% trong 30 ngày, đã bán ≥ 50 phần | Trung bình |
| R11 | Một khách tích điểm ở ≥ 3 bill trong một ngày tại một cửa hàng | Trung bình |
| R12 | Một người có ≥ 3 lượt dừng giờ trong 7 ngày, ≥ 10% số lượt, mà ≥ 30 phút sau bàn mới đóng | Trung bình |
| R13 | Cọc của khách đặt bàn trừ vào bill không phải của lượt khách đó, cộng dồn ≥ 100.000đ | Cao |
| R14 | Một khách mua ≥ 3 bill theo giá nhóm trong một ngày tại một cửa hàng, không tính báo giá và bill chủ tự lập | Trung bình |
| R15 | Đóng bàn buffet mà số vé ít hơn số khách từng ghi, phần thiếu ≥ 100.000đ | Trung bình |
| R16 | Đơn nhập từ file sàn có một dòng, hoặc cả đơn sau voucher của shop, thấp hơn giá kênh ≥ 30%; gộp theo lần nhập | Trung bình |

Mỗi cảnh báo tạo một hồ sơ: sự việc, bằng chứng, người phụ trách, kết luận (đúng, sai, không rõ). Nhân viên cũng báo tin được thẳng tới chủ quán, không qua quản lý (RSK-3). Khách ở bàn báo được "bill này sai", kể cả 2 giờ sau khi đóng bàn, và thấy đúng số quán đã ghi ([RSK-3](specs/RSK-3-khach-bao-bill-sai.md)); ở quán ít người không hứa ẩn danh tuyệt đối. Kết luận dùng để chỉnh ngưỡng. Luật có trên 70% báo sai thì sửa hoặc tắt.

## 3. Tấn công vào hệ thống

| Mối đe dọa | Biện pháp |
|---|---|
| Đọc dữ liệu tenant khác (đổi ID trên URL) | RLS, khóa ghép, test hai tenant cho mọi endpoint |
| Chiếm tài khoản, dò mật khẩu, bom OTP | MFA bắt buộc cho chủ, partner, vận hành; giới hạn theo tài khoản, IP, thiết bị; trần chi phí OTP mỗi ngày |
| Webhook giả hoặc phát lại | Kiểm chữ ký trên **nội dung gốc**, so sánh thời gian hằng định, chống trùng; luôn gọi lại API sàn hoặc cổng thanh toán để lấy số thật |
| Sửa giá từ trình duyệt | Server tự tính toàn bộ tiền; client chỉ gửi ID và số lượng |
| Dùng voucher hai lần do gửi song song | Ràng buộc duy nhất và cập nhật có điều kiện trong database |
| Lộ token sàn | Mã hóa bằng khóa ngoài database; không ghi log; thu hồi được từng kết nối |
| DDoS, bot cào thực đơn | CDN/WAF, CrowdSec, giới hạn theo tenant để một quán bị đánh không kéo sập quán khác |
| File độc hại | Kiểm tra loại thật, mã hóa lại ảnh, phục vụ từ tên miền riêng |
| Mã độc tống tiền | Sao lưu bất biến khác nhà cung cấp, khóa tài khoản riêng; diễn tập khôi phục |
| Chuỗi cung ứng | Khóa phiên bản, quét CVE, SBOM, ghim GitHub Action theo mã commit |
| Nhân viên vận hành phá hoặc trộm | Không vào thẳng database production; truy cập khẩn cấp có hạn, hai người, có ghi phiên; "đăng nhập hộ" hiện rõ cho tenant |
| POS bị mất | Thu hồi thiết bị từ xa; dữ liệu tại máy mã hóa; không lưu token sàn trên POS |
| Agent AI bị cài lệnh hoặc sửa sai | Xem [05, mục 4](05-ai-sdlc.md#4-rào-chắn-cho-ai) |

### Nhật ký không sửa được

Role ứng dụng chỉ có quyền thêm và đọc bảng nhật ký. Mỗi dòng chứa băm của dòng trước nên sửa hoặc xóa ở giữa sẽ làm đứt chuỗi. Chuỗi băm **không** tự chống được người có toàn quyền database xóa phần cuối hoặc tính lại tất cả. Vì vậy mỗi giờ ứng dụng chép băm mới nhất của từng tenant ra kho Object Lock thuộc tài khoản khác, và một chương trình riêng đối chiếu ([RSK-1](specs/RSK-1-neo-nhat-ky.md)). Còn hở: dòng vừa ghi mà bị sửa trước lần neo kế tiếp, tối đa 1 giờ.

Phải ghi nhật ký: đăng nhập, đổi quyền, đổi giá, giảm giá, hủy, hoàn, in lại, mở ngăn kéo, đóng ca, điều chỉnh kho, đổi tài khoản nhận tiền, kết nối kênh, xuất dữ liệu, truy cập hỗ trợ. Không ghi mật khẩu, OTP, token, số thẻ.

## 4. Khi có sự cố

| Mức | Ví dụ | Việc đầu tiên |
|---|---|---|
| S1 | Lộ dữ liệu, sai tiền diện rộng, bị chiếm quyền | Cô lập, thu hồi token, giữ bằng chứng, gọi người phụ trách ngay |
| S2 | Một tenant bị gian lận, một kênh sai tồn | Tạm giữ hoặc ngắt kênh, báo tenant |
| S3 | Cảnh báo lẻ | Xử lý trong ngày làm việc |

Với S1 có dữ liệu cá nhân, đồng hồ **72 giờ** báo cơ quan chuyên trách chạy từ lúc phát hiện; nếu Omnistock là bên xử lý thì phải báo ngay cho tenant ([04, mục 4](04-phap-ly-tuan-thu.md#4-dữ-liệu-cá-nhân)). Có sẵn mẫu thông báo và danh sách liên hệ **trước** khi mở bán.

## 5. Giới hạn cần nói rõ với khách hàng

- Phần mềm không ngăn được nhân viên thu tiền mặt mà không nhập máy. Nó chỉ làm việc đó khó hơn và dễ lộ hơn qua bếp, kho và QR.
- Chia sẻ "danh sách đen" khách giữa các tenant có rủi ro pháp lý về dữ liệu cá nhân. Mặc định mỗi tenant chỉ dùng lịch sử của mình.
- Theo dõi nhân viên phải được thông báo cho họ. Dùng dữ liệu tối thiểu, không theo dõi vị trí ngoài ca.

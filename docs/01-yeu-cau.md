# 01. Phân tích yêu cầu

## 1. Sản phẩm

Omnistock là phần mềm quản lý bán hàng dạng dịch vụ (SaaS) cho cửa hàng bán lẻ và quán ăn uống tại Việt Nam. Điểm khác biệt là sự yên tâm về tiền: chốt ngày tự đối soát, chống thất thoát, biết lãi từng món ([09](09-giai-phap-nghiep-vu.md)). Một cửa hàng dùng một hệ thống cho cả quầy, bàn, đặt hàng online và các kênh Shopee, TikTok Shop, Zalo, Facebook, với chung hàng hóa, tồn kho, đơn hàng và sổ tiền.

### Mô hình tổ chức

```
Nền tảng Omnistock
└── Partner (đại lý, đơn vị triển khai)      0..1 partner cho mỗi tenant
    └── Tenant (chủ kinh doanh, 1 mã số thuế)
        └── Brand (thương hiệu)
            └── Store (cửa hàng, chi nhánh)
                └── Kho, quầy thu ngân, khu vực, bàn, bếp
```

- **Tenant** là ranh giới dữ liệu và ranh giới pháp lý. Chuỗi nhượng quyền có mã số thuế riêng thì mỗi bên nhận quyền là một tenant.
- **Partner** giới thiệu, triển khai, hỗ trợ tenant và hưởng hoa hồng. Partner **không** mặc nhiên xem được dữ liệu của tenant.
- Tenant bán trực tiếp không qua partner thì trường partner để trống.

> **Đã chốt 22/12/2026:** partner là đại lý/đơn vị triển khai. Omnistock xây mới độc lập ([ADR-0004](adr/0004-xay-moi-doc-lap.md)); quy tắc nghiệp vụ theo [08](08-nghiep-vu-chuan.md).

### Người dùng

| Vai trò | Việc chính | Thiết bị |
|---|---|---|
| Chủ kinh doanh | Xem doanh thu, duyệt việc bất thường, cấu hình | Điện thoại, web |
| Quản lý cửa hàng | Ca, nhân viên, kho, duyệt hủy/giảm giá | Web, POS |
| Thu ngân | Bán, thu tiền, đóng ca | POS |
| Phục vụ | Mở bàn, gọi món, chuyển bàn | POS cầm tay |
| Bếp/bar | Nhận món, báo xong, báo hết món | Màn hình bếp (KDS) |
| Kho/đóng gói | Nhập, xuất, kiểm kê, đóng đơn sàn | Web, điện thoại |
| Tài xế | Giao đơn được phân, báo đã giao, nộp tiền thu hộ | Điện thoại |
| Khách | Quét QR gọi món, đặt online, tích điểm | Web, Zalo Mini App |
| Partner | Tạo và hỗ trợ tenant, xem hoa hồng | Web |
| Vận hành nền tảng | Hỗ trợ, gói cước, rủi ro | Web nội bộ |

## 2. Yêu cầu chức năng

Cột "GĐ" là giai đoạn trong [lộ trình](06-lo-trinh.md).

| Mã | Yêu cầu | GĐ |
|---|---|---|
| **TEN: tenant và phân quyền** | | |
| TEN-1 | Đăng ký tenant, xác thực người đại diện và mã số thuế | P0 |
| TEN-2 | Phân quyền theo vai trò **và** theo cửa hàng; giới hạn theo số tiền (vd. giảm giá tối đa 10%) | P0 |
| TEN-3 | Đăng ký thiết bị POS; đổi nhân viên nhanh bằng PIN cá nhân | P1 |
| TEN-5 | Nhập dữ liệu ban đầu từ file mẫu; chế độ tập huấn | P1, đã nhập được thực đơn (CAT-7), tồn, giá vốn, nợ nhà cung cấp (INV-8), khách và nợ cũ (CRM-1); tập huấn đã có ([đặc tả](specs/TEN-5-tap-huan.md)) |
| TEN-6 | Logo của quán; địa chỉ, số điện thoại từng cửa hàng; hiện trên phiếu tạm tính và trang khách | P1, đã có |
| TEN-7 | Ảnh nhân viên, chỉ người quản lý họ xem được | P2, đã có |
| TEN-8 | Ngành hàng: 11 ngành cụ thể thuộc ba nhóm; đổi câu chữ, mục hiện sẵn, màn mở đầu, nút thêm mới | P1, đã có ([đặc tả](specs/TEN-8-nganh-hang.md)) |
| TEN-9 | Thiết lập: mức nghiệp vụ, phần đang dùng, giờ chốt ngày, đặt chung cả quán hoặc riêng từng cửa hàng | P1, đã có ([đặc tả](specs/TEN-9-cau-hinh.md)) |
| TEN-11 | Vai trò riêng: gộp nhiều việc cho một người, bật tắt từng việc | P1, đã có ([đặc tả](specs/TEN-11-vai-tro-rieng.md)) |
| TEN-12 | Nhịp làm việc khi quán đông, ít người | P0, đã có ([đặc tả](specs/TEN-12-nhip-lam-viec.md)) |
| TEN-13 | Hồ sơ đầy đủ: khách, nhà cung cấp, nhân viên, người liên hệ của quán và đại lý, dòng cuối phiếu | P0, đã có ([đặc tả](specs/TEN-13-ho-so-day-du.md)) |
| TEN-14 | Lời mời đang chờ: xem, tạo lại liên kết, hủy | P1, đã làm, chờ người review ([TEN-14](specs/TEN-14-loi-moi-dang-cho.md)) |
| TEN-15 | Trung tâm cấu hình: tìm mọi thứ chỉnh được từ một ô, lọc mức đã đổi | P1, đã làm 29/12/2026 ([TEN-15](specs/TEN-15-trung-tam-cau-hinh.md)) |
| TEN-16 | Trợ lý dựng quán: vài câu hỏi điền sẵn bản nháp, danh sách việc cần làm | P1, đã làm 29/12/2026 ([TEN-16](specs/TEN-16-tro-ly-dung-quan.md)) |
| TEN-17 | Chép cấu hình giữa cửa hàng | P1, đã làm 29/12/2026 ([TEN-17](specs/TEN-17-chep-cau-hinh.md)) |
| TEN-18 | Lịch sử cấu hình, trả về bản trước | P1, đã làm 29/12/2026 ([TEN-18](specs/TEN-18-lich-su-cau-hinh.md)) |
| TEN-10 | Lý do riêng của quán: hủy, giảm giá, trả hàng, xuất kho, chi tiền | P2, đã có ([đặc tả](specs/TEN-10-ly-do-rieng.md)) |
| TEN-4 | Gói cước, hạn mức, khóa mềm khi quá hạn (vẫn xem và xuất được dữ liệu) | P2, đã có ([đặc tả](specs/TEN-4-goi-cuoc.md)); thu tiền thuê bao tự động chưa |
| **CAT: hàng hóa và thực đơn** | | |
| CAT-1 | Sản phẩm, biến thể (size, màu), mã vạch, đơn vị quy đổi | P1, đã có |
| CAT-2 | Món, topping/tùy chọn có min-max | P1 |
| CAT-6 | Combo, thực đơn theo giờ | P2, đã có |
| CAT-7 | Nhập nhóm, món, hàng hóa từ bảng Excel, CSV; xem trước, không đổi món đã có | P1, đã có |
| CAT-8 | Giá theo lịch: giờ vàng, thứ trong tuần, khoảng ngày; giảm, tăng theo phần trăm hay số tiền, hoặc đồng giá | P2, đã có ([đặc tả](specs/CAT-8-gia-theo-lich.md)) |
| CAT-9 | Dịch vụ: bán như hàng hóa, không có tồn, trả thì không có gì về kho | P2, đã có ([đặc tả](specs/CAT-9-dich-vu.md)) |
| CAT-10 | Giá sỉ theo số lượng, cộng chung các cỡ, màu của một sản phẩm | P2, đã có ([đặc tả](specs/CAT-10-gia-si-theo-so-luong.md)) |
| CAT-11 | Giá theo nhóm khách ở Quầy: giảm chung và giá riêng từng món | P2, đã có ([đặc tả](specs/CAT-11-gia-theo-nhom-khach.md)) |
| CAT-12 | Bán theo kg, mét, lít; gõ số cân hoặc quét tem cân | P2, đã có ([đặc tả](specs/CAT-12-ban-theo-can.md)) |
| CAT-3 | Bảng giá theo cửa hàng và kênh; chọn hàng, tùy chọn bán hay không bán theo kênh và cửa hàng ([CHN-0](specs/CHN-0-ban-qua-kenh.md)); lịch sử giá | P1, đã có |
| CAT-4 | Báo hết món/hết hàng, có hiệu lực trên mọi kênh | P1 |
| CAT-5 | Giá vốn món **ước tính** từ giá nguyên liệu trên phiếu nhập; báo khi lãi món giảm | P2, đã có |
| **INV: tồn kho** | | |
| INV-1 | Sổ kho chỉ ghi thêm: nhập, xuất, chuyển, kiểm kê, hủy hỏng | P3, đã có |
| INV-2 | Giữ hàng khi đặt, trừ khi giao, trả khi hủy | P3, đã có cho đơn web; trừ khi quán bắt đầu soạn |
| INV-3 | Định lượng nguyên liệu theo món, so tiêu hao lý thuyết với thực tế | P3, đã có |
| INV-4 | Hạn dùng theo đợt hàng, nhắc hàng sắp và đã hết hạn | P3, đã có; số lô ở INV-12 |
| INV-5 | Nhà cung cấp, đặt mua, nhận hàng, công nợ phải trả, giá vốn bình quân | P3, đã có |
| INV-6 | So hao hụt theo người lập phiếu với mức chung và kỳ trước | P3, đã có |
| INV-7 | Chuyển kho hai bước giữa các cửa hàng, ghi phần lệch dọc đường | P3, đã có |
| INV-8 | Nhập nguyên liệu, tồn, giá vốn, hạn dùng và nợ nhà cung cấp đầu kỳ từ Excel, CSV | P3, đã có |
| INV-9 | Khách không gọi được món đã hết theo kho, bật tắt theo cửa hàng | P3, đã có ([đặc tả](specs/INV-9-tu-bao-het-theo-kho.md)) |
| INV-10 | Hạn trả riêng từng nhà cung cấp, nhắc khi tới hạn | P3, đã có ([đặc tả](specs/INV-10-han-tra-nha-cung-cap.md)) |
| INV-11 | Ghi số serial, IMEI vào đơn bán; hạn bảo hành; tra đơn bằng serial | P3, đã có ([đặc tả](specs/INV-11-serial-bao-hanh.md)) |
| INV-12 | Số lô nhà sản xuất, đơn vị nhiều bậc | P3, đã có ([đặc tả](specs/INV-12-so-lo-va-don-vi-nhieu-bac.md)); không biết khách nào mua lô nào |
| **ORD: đơn hàng** | | |
| ORD-9 | Báo giá, giao một đơn nhiều lần | P2, đã có ([đặc tả](specs/ORD-9-bao-gia-giao-nhieu-lan.md)). Tổng nợ theo công trình: chưa |
| ORD-1 | Một mô hình đơn cho mọi kênh, giữ nguyên giá và thuế tại lúc bán | P1, đã có tại bàn và mang đi |
| ORD-2 | Hủy, trả, hoàn tiền một phần; mỗi việc là bản ghi mới, có lý do và người duyệt | P1 |
| ORD-3 | Web đặt hàng riêng của cửa hàng: giao tận nơi, đến lấy, hẹn giờ | P2, đã có; chỉ trả tiền mặt |
| ORD-4 | POS vẫn bán được khi mất mạng, đồng bộ lại không trùng đơn | P1 |
| ORD-6 | Trả hàng theo đơn gốc; đổi hàng: trả và bán mới trong một thao tác | P3, đã có |
| ORD-7 | Giảm giá toàn đơn, tặng món: hạn mức theo vai trò, vượt mức thì có người duyệt | P1 |
| ORD-8 | Tìm đơn theo món, mã vạch, serial khi khách mất bill | P3, đã có |
| ORD-5 | Phí giao theo khu vực, giao cho tài xế của quán, tài xế cập nhật trạng thái | P2, đã có; [phí theo km](specs/ORD-5-phi-giao-theo-km.md) đã viết xong, chờ khóa bản đồ |
| **DIN: bán tại bàn** | | |
| DIN-1 | Sơ đồ bàn; mở, chuyển, gộp, tách bàn; tách hóa đơn | P1 |
| DIN-2 | Quét QR tại bàn để xem thực đơn, gọi món, gọi phục vụ, xin thanh toán | P1 |
| DIN-3 | Chuyển món tới đúng bếp/bar, màn hình bếp, in phiếu | P1, đã có trên màn hình; in phiếu chờ P0-12 |
| DIN-5 | Phí dịch vụ, phụ thu bàn, tính tiền phòng, bàn theo giờ, món tặng có lý do | P1, đã có |
| DIN-6 | Giá phòng, bàn theo khung giờ, thứ, ngày lễ; tự chia khi khách ngồi vắt qua lúc đổi giá | P2, đã có ([đặc tả](specs/DIN-6-gia-gio-theo-lich.md)) |
| DIN-7 | Số khách mỗi bàn, tiền bình quân mỗi khách | P2, đã có ([đặc tả](specs/DIN-7-so-khach-moi-ban.md)) |
| DIN-9 | Vé buffet: món theo vé, đối chiếu số vé với số khách, giờ ăn | P2, đã có đợt 1 ([đặc tả](specs/DIN-9-ve-buffet.md)) |
| DIN-10 | Buffet đợt 2: giới hạn số phần theo đầu người, phụ thu đồ thừa, giá vốn mỗi khách | P2, chưa có đặc tả |
| DIN-4 | Đặt bàn trước, có thể đặt cọc | P3, đã có, gồm khách tự đặt qua web và tiền cọc |
| **SVC: dịch vụ** | | |
| SVC-1 | Lịch hẹn theo người làm | P2, đã có ([đặc tả](specs/SVC-1-lich-hen.md)) |
| SVC-2 | Người làm dịch vụ, hoa hồng | P2, đã có ([đặc tả](specs/SVC-2-nguoi-lam-hoa-hong.md)) |
| SVC-4 | Mức hoa hồng theo dịch vụ, chốt hoa hồng, ngày nghỉ của thợ | P2, đã có ([đặc tả](specs/SVC-4-tra-hoa-hong-ngay-nghi.md)) |
| SVC-3 | Thẻ nhiều buổi trả trước | Chờ kế toán, xem [11](11-nghiep-vu-da-nganh.md) |
| **CHN: đa kênh** | | |
| CHN-0 | Ghi tay đơn của sàn và mạng xã hội; sàn thu hộ, sàn còn nợ, đối soát | P2, đã có |
| CHN-7 | Nhập đơn từ file Shopee, TikTok Shop xuất ra, trong lúc chờ sàn duyệt API | P2, [đặc tả](specs/CHN-7-nhap-don-tu-file-san.md) đã làm xong; **chưa thử với file thật của sàn**, chờ người review từng dòng |
| CHN-1 | Kết nối gian hàng Shopee, TikTok Shop bằng ủy quyền chính thức | P4 |
| CHN-2 | Ghép SKU nội bộ với SKU sàn; đẩy tồn và giá | P4 |
| CHN-3 | Kéo đơn, cập nhật trạng thái, in phiếu giao, xử lý hủy/trả | P4 |
| CHN-4 | Đối soát tiền sàn trả: phí, voucher, thuế đã khấu trừ | P4 |
| CHN-5 | Zalo: Mini App đặt hàng, tin thông báo đơn, chat OA | P2 |
| CHN-6 | Facebook: gom tin nhắn và bình luận, tạo đơn từ hội thoại | P5 |
| **PAY: thanh toán** | | |
| PAY-1 | Tiền mặt, VietQR động theo đơn, thẻ, ví; trả bằng nhiều cách | P1 |
| PAY-2 | Tự xác nhận chuyển khoản từ thông báo của ngân hàng/cổng thanh toán | P1 |
| PAY-3 | Mở/đóng ca, đếm tiền **trước khi** thấy số hệ thống | P1 |
| PAY-6 | Thu khác, chi khác, nộp két trong ca | P1 |
| PAY-7 | Tiền thu hộ: tài xế của quán nộp lại; đối soát với bên giao hàng ngoài; tiền cọc | P2, đã có: [tài xế của quán](specs/ORD-3-web-dat-hang-va-giao.md), [tiền cọc](specs/PAY-7-tien-coc.md), [bên giao hàng ngoài](specs/PAY-7-don-vi-giao-hang.md) |
| PAY-8 | Làm tròn tiền mặt theo mức của cửa hàng, ghi riêng, không sửa bill | P1, đã có |
| PAY-4 | Chốt ngày: đối soát từng đơn với tiền nhận và hóa đơn, báo các khoản không khớp | P1 |
| PAY-5 | Khách nợ: ghi nợ, trả dần, hạn mức, người duyệt | P2, đã có ([đặc tả](specs/PAY-5-khach-no.md)) |
| **EIN: hóa đơn điện tử và thuế** | | |
| EIN-1 | Phát hành hóa đơn khởi tạo từ máy tính tiền qua nhà cung cấp hóa đơn điện tử | P1, đợt 1 (yêu cầu, số hóa đơn) đã làm, chờ người review; phát hành chưa làm ([EIN-1](specs/EIN-1-quan-ly-hoa-don.md)) |
| EIN-2 | Khách tự điền thông tin lấy hóa đơn qua QR trên bill | P1, đã làm, chờ người review ([EIN-1](specs/EIN-1-quan-ly-hoa-don.md)) |
| EIN-3 | Hóa đơn thay thế khi sai; theo dõi hóa đơn gửi lỗi | P1 |
| EIN-4 | Sổ doanh thu theo kênh, tách phần sàn đã khấu trừ thuế | P4 |
| EIN-5 | Cộng doanh thu mọi kênh, nhắc khi đạt 80% mức chủ quán đặt | P2, đã có ([đặc tả](specs/EIN-5-doanh-thu-ca-nam.md)); con số ngưỡng của luật chờ L5 |
| **PRN: in ấn** | | |
| PRN-1 | Chín loại phiếu in, mẫu in theo cửa hàng, sổ phiếu đã in, in lại có đánh dấu | P1, đã làm, chờ người review ([PRN-1](specs/PRN-1-quan-ly-phieu-in.md)) |
| PRN-2 | In thẳng ra máy in nhiệt, tự in phiếu bếp | P1, chờ máy thật (P0-12) |
| PRN-3 | Tùy chỉnh bố cục phiếu đưa khách, chèn biến, xem trước | P1, đã làm, chờ người review ([PRN-3](specs/PRN-3-tuy-chinh-mau-in.md)) |
| **CRM: khách hàng** | | |
| CRM-1 | Hồ sơ khách theo từng tenant, đồng ý xử lý dữ liệu, quyền xem/xóa | P2, đã có ([đặc tả](specs/PAY-5-khach-no.md)); câu chữ xin đồng ý chờ luật sư |
| CRM-2 | Tích điểm, hạng, voucher có chống lạm dụng | P2, đã có ([đặc tả](specs/CRM-2-diem-hang-voucher.md)); khách tự xem điểm bằng điện thoại chờ Zalo |
| CRM-3 | Banner, bài viết của quán trên Mini App | P2 |
| CRM-4 | Voucher theo cửa hàng, khung giờ, thứ trong tuần | P2, đã có ([đặc tả](specs/CRM-4-voucher-co-dieu-kien.md)) |
| CRM-5 | Voucher chỉ giảm một số món, chỉ cho một số kênh | P2, đã có ([đặc tả](specs/CRM-5-voucher-theo-mon-va-kenh.md)) |
| CRM-6 | Quản lý công thức tích điểm: mức riêng theo món, đợt nhân điểm, giới hạn, thử trước khi lưu | P2, đã làm, chờ người review ([đặc tả](specs/CRM-6-cong-thuc-tich-diem.md)) |
| **PAR: partner** | | |
| PAR-1 | Cổng partner: tạo tenant, theo dõi trạng thái (**xong**: [PAR-1](specs/PAR-1-cong-dai-ly.md)); hỗ trợ trong quán là PAR-2 | P2 |
| PAR-2 | Truy cập hỗ trợ do tenant cấp, có hạn giờ, chỉ xem, có nhật ký | P2, đã có ([đặc tả](specs/PAR-2-dai-ly-ho-tro.md)) |
| PAR-3 | Hoa hồng tính từ tiền thuê bao **đã thu**, có thời gian giữ và thu hồi | P5, đã có ([đặc tả](specs/PAR-3-hoa-hong-dai-ly.md)); thuế khi trả chờ kế toán |
| PAR-4 | Đại lý triển khai: mẫu quán dùng lúc mở, việc mở quán, ghi chú chăm sóc và ngày hẹn | P2, đã có ([đặc tả](specs/PAR-4-trien-khai-quan.md)) |
| **RSK, RPT: rủi ro và báo cáo** | | |
| RSK-1 | Nhật ký không sửa được cho mọi thao tác nhạy cảm; sửa lén thì phát hiện được | P0, đã có |
| RSK-2 | Cảnh báo bất thường, hàng chờ xử lý, tạm giữ | P1, mở rộng dần |
| RSK-3 | Kênh báo tin: nhân viên báo thẳng chủ quán (P1); khách báo "bill này sai" (P2) | P1, P2, đã có cả hai ([đặc tả](specs/RSK-3-khach-bao-bill-sai.md)) |
| RSK-4 | Chủ quán xem nhật ký: ai làm gì, lúc nào, trước và sau | P1, đã làm, chờ người review ([RSK-4](specs/RSK-4-xem-nhat-ky.md)) |
| RPT-1 | Doanh thu, món bán chạy, ca, nhân viên, kênh | P1, đã có; kênh theo đơn ghi tay |
| RPT-2 | Lãi gộp ước tính theo món (từ CAT-5) | P2, đã có |

## 3. Yêu cầu phi chức năng

Các con số quy mô là **giả định để thiết kế**, cần thay bằng kế hoạch kinh doanh thật (Q4).

| Nhóm | Mục tiêu |
|---|---|
| Quy mô năm đầu | 1.000 cửa hàng, 300 đơn/cửa hàng/ngày. Dồn 30% vào 2 giờ trưa thì trung bình khoảng 12 đơn/giây; thiết kế và thử tải ở 100 đơn/giây |
| Tốc độ | API bán hàng p95 < 300 ms; món từ QR tới bếp < 2 giây; quét mã vạch trên POS < 100 ms (đọc dữ liệu tại máy) |
| Sẵn sàng | 99,9%/tháng cho luồng bán hàng; mất mạng vẫn bán được tối thiểu 24 giờ |
| Mất dữ liệu | RPO ≤ 5 phút, RTO ≤ 1 giờ; diễn tập khôi phục hằng tháng |
| Đúng tiền | Số nguyên VND, không dùng số thực; lệch đối soát phải giải thích được 100% |
| Cách ly | Không có truy vấn nào trả dữ liệu tenant khác, có kiểm thử tự động chặn merge |
| Dễ dùng | Thu ngân mới tạo được đơn sau 15 phút hướng dẫn; khách quét QR không phải cài app hay đăng nhập |
| Dữ liệu | Lưu tại Việt Nam; tenant xuất được toàn bộ dữ liệu của mình |

## 4. Luồng chính

Trạng thái đơn, cách tính tiền, hủy/hoàn, ca, kho và phân quyền theo [08 Nghiệp vụ chuẩn](08-nghiep-vu-chuan.md).

**Gọi món tại bàn.** Khách quét QR → hệ thống kiểm tra bàn đang mở → khách chọn món → lượt gọi đầu tiên chờ nhân viên xác nhận, các lượt sau vào thẳng bếp → bếp báo xong → khách xin thanh toán → QR động đúng số tiền → ngân hàng báo có → đóng bàn → phát hành hóa đơn.

**Đơn sàn.** Sàn gửi webhook → lưu nguyên bản, trả lời ngay → worker gọi API sàn lấy chi tiết → tạo đơn nội bộ, giữ hàng → đẩy tồn mới sang các kênh còn lại → đóng gói → sàn báo giao xong → đối soát tiền.

## 5. Ngoài phạm vi ban đầu

- Sàn/ứng dụng chung gom nhiều cửa hàng của nhiều chủ: kéo theo nghĩa vụ của nền tảng trung gian, xem [04](04-phap-ly-tuan-thu.md#2-omnistock-là-ai-theo-luật-thương-mại-điện-tử).
- Giữ tiền hộ cửa hàng (ví, chia tiền): cần giấy phép trung gian thanh toán.
- Kế toán đầy đủ, tính lương; chỉ xuất dữ liệu.
- GrabFood, ShopeeFood, BeFood: chỉ làm khi có thỏa thuận API đối tác. Không cào dữ liệu hay giả lập ứng dụng.

## 6. Câu hỏi cần bạn quyết

| # | Câu hỏi | Đang giả định |
|---|---|---|
| Q1 | "Partner" là ai? | ✅ **Đã chốt:** đại lý/đơn vị triển khai |
| Q2 | Có làm app/trang chung liệt kê nhiều quán không? | Không, cho tới khi luật sư trả lời L1 |
| Q3 | Có kế thừa hệ thống cũ không? | ✅ **Đã chốt:** không, xây mới hoàn toàn |
| Q4 | Số cửa hàng mục tiêu, ngân sách, số người cụ thể? | Đội nhỏ, mạnh Java (đã chốt). Quy mô như mục 3 |
| Q5 | Nhà cung cấp hóa đơn điện tử và cổng thanh toán đã có quan hệ? | Chưa có |
| Q6 | Mẫu POS và máy in cần hỗ trợ đầu tiên? | Android POS, máy in nhiệt ESC/POS 80 mm |

# 06. Lộ trình và việc đầu tiên

Không ghi ngày vì chưa biết số người cụ thể và ngân sách (Q4). Mỗi giai đoạn kết thúc khi **đạt điều kiện**, không phải khi hết thời gian.

## 1. Vì sao theo thứ tự này

Quán ăn trước vì không phụ thuộc bên nào duyệt và tạo ra lõi đơn, tiền, ca mà mọi phần sau cần. Tiếp theo là đặt online, khách thân thiết và cổng partner, vì partner là người mang quán tới. Bán lẻ và kho đi trước sàn, vì đồng bộ sàn mà tồn kho chưa đúng chỉ làm lan sai số nhanh hơn. Hồ sơ xin API sàn vẫn nộp từ P0.

## 2. Giai đoạn

| GĐ | Nội dung | Điều kiện hoàn thành |
|---|---|---|
| **P0 Nền móng** | Khung dự án, CI, đăng nhập, tenant, RLS, nhật ký, staging; nộp hồ sơ sàn; hỏi luật sư, kế toán | Bộ test RLS/nhật ký đạt; test hai tenant chạy trong CI; khôi phục được từ bản sao lưu; spike có kết luận |
| **P1 Lõi quán ăn** | Thực đơn, POS, bàn, QR, bếp, ca, VietQR tự xác nhận, hóa đơn, **chốt ngày ba chiều**, cảnh báo R1–R8, kênh báo tin của nhân viên | 3 quán thật chạy 4 tuần; 100% chênh lệch tiền giải thích được; bán khi mất mạng không mất và không trùng đơn; L3–L6 và L8 đã trả lời |
| **P2 Online, khách hàng, partner** | Giá vốn ước tính (**xong**: [INV-5](specs/INV-5-nhap-hang-cong-no-gia-von.md)), web đặt hàng, giao hàng, tài xế thu hộ (**xong**: [ORD-3](specs/ORD-3-web-dat-hang-va-giao.md)), Zalo Mini App, ZBS, đối soát bên giao hàng ngoài (**xong**, ghi tay: [PAY-7](specs/PAY-7-don-vi-giao-hang.md)), khách nợ (**xong**: [PAY-5](specs/PAY-5-khach-no.md)), điểm, voucher (**xong**: [CRM-2](specs/CRM-2-diem-hang-voucher.md)), gói cước (**xong**: [TEN-4](specs/TEN-4-goi-cuoc.md)), cổng partner (**xong**: [PAR-1](specs/PAR-1-cong-dai-ly.md), [PAR-2](specs/PAR-2-dai-ly-ho-tro.md)) | 10 quán, ít nhất 2 partner; COD và công nợ khớp 100%; kiểm thử xâm nhập xong; L1, L2, L9 đã trả lời |
| **P3 Bán lẻ và kho** | Hàng hóa, biến thể, mã vạch, bán ở quầy (**xong, làm trước**: [CAT-1](specs/CAT-1-hang-hoa-bien-the-ma-vach.md)), sổ kho và định lượng (**xong, làm trước**: [INV-1](specs/INV-1-xuat-nhap-ton.md)), mua hàng và giá vốn (**xong**: [INV-5](specs/INV-5-nhap-hang-cong-no-gia-von.md)), đổi, trả hàng (**xong**: [ORD-6](specs/ORD-6-doi-tra-hang.md)), hạn dùng (**xong**: [INV-4](specs/INV-4-han-dung.md)), đặt bàn trước | 5 cửa hàng bán lẻ; tồn sổ so với kiểm kê lệch < 1% |
| **P4 Sàn** | TikTok Shop, Shopee, đối soát tiền sàn | 10 shop; không sót đơn khi so với sàn trong 30 ngày; tồn mới lên sàn < 1 phút (p95) |
| **P5 Facebook và hoa hồng** | Hội thoại Facebook; tự tính hoa hồng partner (**xong, làm trước**: [PAR-3](specs/PAR-3-hoa-hong-dai-ly.md)) | Hoa hồng khớp với tiền thuê bao đã thu trong 2 kỳ. Trước đó tính tay từ báo cáo |
| **P6 Mở rộng** | AI, dự báo nhập hàng; cân nhắc app chung nhiều quán | Quyết định riêng, có luật sư |

Đội nhỏ thì chỉ mở **một** giai đoạn tại một thời điểm. Đã dời combo và thực đơn theo giờ sang P2. Có thể cắt tiếp khỏi P1: tách/gộp bàn phức tạp, tự in lại QR. **Không cắt:** RLS, nhật ký, đếm mù, chống trùng, hóa đơn.

## 3. Rủi ro lớn nhất

| Rủi ro | Dấu hiệu | Cách giảm |
|---|---|---|
| Mũi nhọn không ai cần | Chủ quán không muốn nhận bản chốt ngày | Kiểm chứng bằng bảng tính trước khi code phần chốt ngày và giá vốn |
| Làm quá rộng, không phần nào dùng được | P1 kéo dài, chưa có quán thật | Giữ phạm vi P1; quán thật dùng sớm |
| Sàn không duyệt app | Bị từ chối, không phản hồi | Nộp sớm; phương án tạm là nhập đơn từ file sàn xuất ra |
| Luật đổi | Nghị định mới | Thuế suất, ngưỡng là dữ liệu; rà soát mỗi quý |
| Lộ dữ liệu giữa tenant | Test hai tenant đỏ | Bốn lớp cách ly, kiểm thử xâm nhập |
| Phần cứng POS đa dạng | Lỗi in, treo máy | Chỉ hỗ trợ danh sách máy đã thử |
| Code AI viết nhiều hơn khả năng đọc | PR lớn, duyệt cho qua | PR nhỏ, phân mức rủi ro, quy ước do máy kiểm |

## 4. Backlog P0

Làm theo thứ tự; việc cùng nhóm có thể song song.

**Nhóm A: khởi tạo**
- [ ] P0-01 Trả lời Q2, Q4, Q5, Q6 (Q1, Q3 đã chốt) trong [01](01-yeu-cau.md#6-câu-hỏi-cần-bạn-quyết)
- [ ] P0-02 `git init`, repo riêng tư, bảo vệ nhánh chính, mẫu PR
- [ ] P0-03 Khung monorepo:
  ```
  apps/api        Spring Boot (API và worker)
  apps/admin      React: quản trị, partner
  apps/landing    Astro: trang giới thiệu, HTML tĩnh
  apps/storefront React: đặt hàng, QR bàn
  apps/pos        Flutter: POS, KDS
  apps/zalo       Mini App (P2)
  packages/shared giỏ món, định dạng tiền, gọi API, bảng màu dùng chung
  infra/          docker compose local, Ansible role
  ```
- [x] P0-04 Môi trường local: PostgreSQL 18, Keycloak, hộp thư thử, Grafana ([10](10-devops.md)). Valkey, kho S3 thêm cùng tính năng đầu tiên cần tới
- [ ] P0-05 CI: đã viết build, test, độ phủ, quét khóa, quét lỗ hổng, đẩy image. Còn: chạy lần đầu trên GitHub, SAST, kiểm OpenAPI không phá client cũ

**Nhóm B: lõi**
- [x] P0-06 Migration V1 và `TenantIsolationIT` (8 test) đạt trên PostgreSQL 18
- [x] P0-07 Module `tenancy`: mở quán, cửa hàng, nhân viên, lời mời, vai trò. Danh sách quán, tạm khóa: [TEN-5](specs/TEN-5-tam-khoa-quan.md), chưa có người review. Logo, địa chỉ, số điện thoại: [TEN-6](specs/TEN-6-logo-thong-tin-quan.md), chưa có người review
- [x] P0-08 Keycloak: đăng nhập, realm, xác thực hai lớp bắt buộc cho chủ quán và người vận hành ([TEN-1](specs/TEN-1-dang-ky-va-dang-nhap.md), D4). Còn chờ một người đọc từng dòng
- [x] P0-09 Module `audit`: ghi nhật ký, chuỗi băm, neo mỗi giờ ra kho Object Lock và chương trình đối chiếu ([RSK-1](specs/RSK-1-neo-nhat-ky.md)). Chưa có người review; kho thật chờ chọn nhà cung cấp
- [ ] P0-10 Đã thử Event Publication Registry của Modulith: không chạy đúng với RLS ([ADR-0010](adr/0010-hang-doi-viec-sau-commit.md)). Còn: bảng việc chờ tự viết, làm cùng việc đầu tiên gọi ra ngoài (P1-04)
- [x] P0-20 OpenAPI đủ để sinh client TypeScript; CI chặn khi client web lệch API ([ADR-0007](adr/0007-nen-tang-frontend.md))
- [x] P0-22 Khung web: `apps/landing`; `apps/admin` có đăng nhập, chọn quán, Thực đơn, Nhân viên, Cửa hàng, nhận lời mời, mở quán; CI web. Trang giới thiệu có hướng dẫn sử dụng từng việc, lưu được đăng ký chạy thí điểm ([LND-1](specs/LND-1-luu-dang-ky-chay-thi-diem.md), mức Đỏ, chưa có người review), còn chờ tên miền và kênh liên hệ để công khai
- [x] P0-23 Bảo mật: giới hạn tần suất theo người dùng, theo quán ([TEN-1](specs/TEN-1-dang-ky-va-dang-nhap.md)); chặn mật khẩu phổ biến; CSP và header cho web, địa chỉ quay về đúng từng đường dẫn, mật khẩu không trùng email, chặn đọc `.env` và khóa trong `.claude/settings.json`
- [ ] P0-21 Thử tải: `make load`, 100 yêu cầu/giây. Trên máy dev ngày 22/12/2026: thực đơn p95 13 ms, gửi lượt gọi p95 21 ms, không lỗi. Còn: đo lại ở staging
- [ ] P0-11 Staging: đã có compose, Ansible, sao lưu và đã khôi phục thử trên máy dev. Còn: máy chủ thật, cảnh báo, sao lưu ra ngoài máy ([10, mục 7](10-devops.md#7-còn-thiếu-để-lên-production))

**Nhóm C: spike, mỗi việc kết thúc bằng một trang kết luận**
- [ ] P0-12 In ESC/POS và bán khi mất mạng trên một máy POS thật
- [ ] P0-13 (**tạm gác 23/12/2026**, trước mắt chỉ tiền mặt) Xác nhận chuyển khoản tự động: so ít nhất 2 nhà cung cấp về phí, độ trễ, cách tiền vào thẳng tài khoản quán, **có báo mọi khoản tiền vào hay chỉ khoản từ QR của họ**
- [ ] P0-14 Hóa đơn điện tử: so ít nhất 2 nhà cung cấp, phát hành thử một hóa đơn máy tính tiền
- [ ] P0-15 Đọc tài liệu chính thức Shopee và TikTok Shop, cập nhật [07](07-tich-hop-kenh.md)

**Nhóm D: ngoài code**
- [ ] P0-16 Nộp hồ sơ Shopee, TikTok Shop, Zalo, Meta
- [ ] P0-17 Gửi L1–L9 cho luật sư, kế toán
- [ ] P0-18 Quan sát 2 ca tại 3 quán; ghi lại cách họ hủy món, giảm giá, chốt ca. Làm cùng 4 bước kiểm chứng ở [09, mục 6](09-giai-phap-nghiep-vu.md#6-kiểm-chứng-trước-khi-viết-code)
- [ ] P0-19 Kiểm tra tên và nhãn hiệu "Omnistock", tên miền

## 5. Backlog P1

Mỗi việc có đặc tả riêng. Việc có dấu ◆ chỉ code sau khi qua bước kiểm chứng ở P0-18.

- [x] P1-01 Thực đơn, giá, báo hết ([CAT-2](specs/CAT-2-thuc-don.md)), ảnh món ([CAT-4](specs/CAT-4-anh-mon-nguyen-lieu.md)): API và giao diện. Chưa có người review
- [x] Combo, thực đơn theo giờ, kéo lên từ P2 ([CAT-6](specs/CAT-6-combo-thuc-don-theo-gio.md)). **Chưa có người review**; thuế của combo chờ kế toán
- [x] Nhập thực đơn từ Excel, CSV ([CAT-7](specs/CAT-7-nhap-thuc-don-tu-file.md)). **Chưa có người review**
- [x] Nhập nguyên liệu, tồn, giá vốn, hạn dùng, nợ nhà cung cấp đầu kỳ từ Excel, CSV ([INV-8](specs/INV-8-ton-dau-ky-tu-file.md)). **Chưa có người review**
- [x] P1-02 Bàn, đơn, hủy món ([DIN-1](specs/DIN-1-ban-don-huy-mon.md)): API và giao diện, gồm bếp hoàn tác "Nấu xong". Giảm giá, món tặng: [ORD-7](specs/ORD-7-giam-gia-mon-tang.md). Gộp bàn, tách bill, đóng riêng từng bill: [phần 2](specs/DIN-1-gop-ban-tach-bill.md). **Chưa có người review**
- [x] Phí dịch vụ tại bàn ([DIN-5](specs/DIN-5-phi-dich-vu.md)). **Chưa có người review**; phụ thu bàn cũng xong ([đặc tả](specs/DIN-5-phu-thu-ban.md)), tính phòng, bàn theo giờ cũng xong ([đặc tả](specs/DIN-5-tinh-gio.md)); giá theo khung giờ cũng xong, **mức Đỏ, chưa có người review** ([DIN-6](specs/DIN-6-gia-gio-theo-lich.md)); thuế suất của phí chờ kế toán
- [x] Chia món về bếp, bar ([DIN-3](specs/DIN-3-khu-che-bien.md)). **Chưa có người review**; in phiếu từng khu chờ máy in thật (P0-12)
- [x] Đơn mang đi, số đơn trong ngày, màn Đơn hàng ([ORD-1](specs/ORD-1-don-mang-di-va-so-don.md)). **Chưa có người review**
- [x] Báo cáo bán hàng: tổng quan, món, nhân viên, ca, so kỳ trước, tải CSV ([RPT-1](specs/RPT-1-bao-cao-ban-hang.md)). **Chưa có người review**
- [x] Nhà cung cấp, đặt và nhận hàng, công nợ, giá vốn, lãi gộp ([INV-5](specs/INV-5-nhap-hang-cong-no-gia-von.md)). **Chưa có người review**; bình quân gia quyền chờ kế toán xác nhận
- [x] So hao hụt kho theo người ([INV-6](specs/INV-6-hao-hut-theo-nguoi.md)). **Chưa có người review**; ngưỡng chờ số liệu quán thật rồi mới xét cảnh báo tự động
- [x] Chuyển kho giữa các cửa hàng ([INV-7](specs/INV-7-chuyen-kho.md)). **Chưa có người review**; chứng từ đi đường chờ kế toán xác nhận
- [x] Hạn dùng theo đợt hàng ([INV-4](specs/INV-4-han-dung.md)). **Chưa có người review**; số còn từng đợt là ước tính
- [x] Hàng hóa, biến thể, mã vạch, in tem, bán ở quầy ([CAT-1](specs/CAT-1-hang-hoa-bien-the-ma-vach.md)). **Chưa có người review**; chưa thử máy quét, máy in tem thật
- [x] Đổi, trả hàng, cảnh báo R4 ([ORD-6](specs/ORD-6-doi-tra-hang.md)). **Chưa có người review**; hóa đơn khi trả hàng chờ L4
- [x] Tìm đơn theo món, mã vạch ([ORD-8](specs/ORD-8-tim-don-theo-mon.md)). **Chưa có người review**
- [ ] P1-03 Ca, thu tiền, hoàn tiền: phần **tiền mặt** xong ([PAY-1](specs/PAY-1-thu-tien-mat-va-ca.md)), **chưa có người review**. Còn: VietQR, chờ P0-13
- [x] Làm tròn tiền mặt ([PAY-8](specs/PAY-8-lam-tron-tien-mat.md)). **Mức Đỏ, chưa có người review**; cách ghi sổ chờ kế toán
- [x] Hồ sơ khách, khách nợ, kéo lên từ P2 ([PAY-5](specs/PAY-5-khach-no.md)). **Mức Đỏ, chưa có người review**; câu chữ xin đồng ý và thời hạn lưu số điện thoại chờ luật sư
- [x] Tích điểm, hạng khách, voucher, kéo lên từ P2 ([CRM-2](specs/CRM-2-diem-hang-voucher.md)). **Mức Đỏ, chưa có người review**; thủ tục khuyến mại, cách ghi hóa đơn chờ luật sư, kế toán
- [x] Voucher theo cửa hàng, khung giờ, thứ ([CRM-4](specs/CRM-4-voucher-co-dieu-kien.md)); theo món, kênh ([CRM-5](specs/CRM-5-voucher-theo-mon-va-kenh.md)). **Mức Đỏ, chưa có người review**
- [x] Bán qua sàn và mạng xã hội ghi tay, chọn hàng bán và giá theo kênh, đối soát, kéo lên từ P2 ([CHN-0](specs/CHN-0-ban-qua-kenh.md)). **Mức Đỏ, chưa có người review**; mốc 15 ngày chưa xác minh, thuế sàn khấu trừ chờ kế toán
- [x] Nhập đơn từ file sàn, đợt 1: ghép hàng, ghi đơn, trừ kho, sàn thu hộ, cảnh báo R16, chỉ ở máy chủ ([CHN-7](specs/CHN-7-nhap-don-tu-file-san.md)). **Mức Đỏ, chưa có người review**
- [x] Nhập đơn từ file sàn, đợt 2: đọc file Shopee, TikTok Shop và màn hình nhập. Cấu trúc file lấy từ [nguồn công khai](specs/CHN-7-nhap-don-tu-file-san.md#cấu-trúc-file-tìm-ngày-30122026), **chưa thử với file thật**
- [ ] Trước khi phát hành CHN-7: một quán nhập file thật của từng sàn, so số đơn và tổng tiền với trang bán hàng của sàn; người review từng dòng
- [x] Đặt bàn trước, kéo lên từ P3 ([DIN-4](specs/DIN-4-dat-ban-truoc.md)). **Mức Đỏ, chưa có người review**
- [x] Khách tự đặt bàn qua web ([đặc tả](specs/DIN-4-khach-tu-dat-ban.md)). **Mức Đỏ, chưa có người review**
- [x] Tiền cọc bằng tiền mặt ([PAY-7](specs/PAY-7-tien-coc.md)). **Mức Đỏ, chưa có người review**; hạch toán cọc bị giữ, hóa đơn lúc nhận cọc chờ kế toán
- [x] Phí giao theo km, chọn địa chỉ có gợi ý ([ORD-5](specs/ORD-5-phi-giao-theo-km.md)), bản đồ TrackAsia. **Mức Đỏ, chờ người đọc từng dòng.** Muốn bật phải có khóa TrackAsia và ý kiến luật sư ([kiểm thử 76](kiem-thu/76-phi-giao-theo-km.md))
- [x] Đơn vị giao hàng ngoài, đối soát tiền thu hộ ([PAY-7](specs/PAY-7-don-vi-giao-hang.md)). **Mức Đỏ, chưa có người review**; mốc 15 ngày là giả định, chia sẻ thông tin người nhận chờ luật sư
- [x] Khách báo "bill này sai", kéo lên từ P2 ([RSK-3](specs/RSK-3-khach-bao-bill-sai.md)). Mức Vàng, chưa có người review; 2 giờ sau khi đóng bàn là giả định
- [x] Chế độ tập huấn: quán riêng chép từ quán thật ([TEN-5](specs/TEN-5-tap-huan.md), [ADR-0012](adr/0012-tap-huan-la-quan-rieng.md)). Mức Đỏ, chưa có người review; 30 ngày là giả định
- [x] Thiết lập theo quán, theo cửa hàng: 83 mức, phần đang dùng, giờ chốt ngày, hủy trước duyệt sau, quyền nhân viên ([TEN-9](specs/TEN-9-cau-hinh.md)). **Mức Đỏ, chưa có người review**
- [x] Vai trò riêng của quán: gộp việc, bớt quyền ([TEN-11](specs/TEN-11-vai-tro-rieng.md)). **Mức Đỏ, chưa có người review**
- [x] Vai trò riêng, đợt 2: bật tắt từng việc trong 47 việc ([TEN-11](specs/TEN-11-vai-tro-rieng.md#đợt-2-bật-tắt-từng-việc)). **Mức Đỏ, chưa có người review**
- [x] Nhịp làm việc khi đông: phiếu bếp theo lượt, thu đủ tự đóng bàn, ba mẫu thiết lập ([TEN-12](specs/TEN-12-nhip-lam-viec.md)); rà soát chung ở [tài liệu 12](12-ra-soat-van-hanh.md)
- [x] Hồ sơ đầy đủ của khách, nhà cung cấp, nhân viên, quán ([TEN-13](specs/TEN-13-ho-so-day-du.md)). **Mức Đỏ, chưa có người review**; thời hạn lưu chờ luật sư
- [x] Giá theo lịch (phần trăm, số tiền, đồng giá): giờ vàng, cuối tuần, phụ thu ngày lễ ([CAT-8](specs/CAT-8-gia-theo-lich.md)). **Mức Đỏ, chưa có người review**; quy định khuyến mại, niêm yết phụ thu chờ luật sư
- [x] Lý do riêng của quán khi hủy, giảm giá, trả hàng, xuất kho, chi tiền ([TEN-10](specs/TEN-10-ly-do-rieng.md)). Mức Vàng, chưa có người review
- [x] Đa ngành: dịch vụ không tồn ([CAT-9](specs/CAT-9-dich-vu.md)), giá sỉ theo số lượng ([CAT-10](specs/CAT-10-gia-si-theo-so-luong.md)), 11 ngành cụ thể ([TEN-8](specs/TEN-8-nganh-hang.md)), serial và bảo hành ([INV-11](specs/INV-11-serial-bao-hanh.md)). **Mức Đỏ, chưa có người review**; việc còn thiếu theo ngành và thứ tự làm: [11](11-nghiep-vu-da-nganh.md)
- [x] Số lô, tra lô khi thu hồi; nhập và xem tồn theo hộp, vỉ ([INV-12](specs/INV-12-so-lo-va-don-vi-nhieu-bac.md)). **Mức Đỏ, chưa có người review**
- [x] Khách không gọi được món đã hết theo kho, mặc định tắt ([INV-9](specs/INV-9-tu-bao-het-theo-kho.md)). Mức Vàng, chưa có người review
- [x] Bán theo kg, mét, lít; tem cân ([CAT-12](specs/CAT-12-ban-theo-can.md)). **Mức Đỏ, chưa có người review**; chưa thử với cân thật
- [x] Giá theo nhóm khách ở Quầy ([CAT-11](specs/CAT-11-gia-theo-nhom-khach.md)). **Mức Đỏ, chưa có người review**
- [x] Lịch hẹn theo người làm ([SVC-1](specs/SVC-1-lich-hen.md)). **Mức Đỏ, chưa có người review**
- [x] Báo giá, giao nhiều chuyến theo giá đã hứa ([ORD-9](specs/ORD-9-bao-gia-giao-nhieu-lan.md)). **Mức Đỏ, chưa có người review**
- [x] Mức hoa hồng theo dịch vụ, chốt hoa hồng, ngày nghỉ của thợ ([SVC-4](specs/SVC-4-tra-hoa-hong-ngay-nghi.md)). **Mức Đỏ, chưa có người review**
- [x] Số khách mỗi bàn, tiền bình quân mỗi khách ([DIN-7](specs/DIN-7-so-khach-moi-ban.md)). Mức Vàng, chưa có người review
- [x] Vé buffet, đợt 1 ([DIN-9](specs/DIN-9-ve-buffet.md)). **Mức Đỏ, chưa có người review**; mức giờ và ngưỡng cảnh báo là giả định, chưa hỏi quán buffet thật
- [x] Ai làm dịch vụ, hoa hồng theo người ([SVC-2](specs/SVC-2-nguoi-lam-hoa-hong.md)). **Mức Đỏ, chưa có người review**
- [x] Hạn trả riêng từng nhà cung cấp, nhắc khi tới hạn ([INV-10](specs/INV-10-han-tra-nha-cung-cap.md)). Mức Vàng, chưa có người review; mức nhắc trước 3 ngày là giả định
- [x] Doanh thu cả năm, mức cần nhắc do chủ quán đặt ([EIN-5](specs/EIN-5-doanh-thu-ca-nam.md)). **Chưa có người review**; mức của luật chờ kế toán (L5)
- [x] Đại lý vào xem để hỗ trợ ([PAR-2](specs/PAR-2-dai-ly-ho-tro.md)). **Mức Đỏ, chưa có người review**; điều khoản bảo mật chờ luật sư
- [x] Gói cước, hạn mức, khóa mềm ([TEN-4](specs/TEN-4-goi-cuoc.md)). **Mức Đỏ, chưa có người review**; 7 ngày chờ là giả định
- [x] Hoa hồng đại lý, kéo lên từ P5 ([PAR-3](specs/PAR-3-hoa-hong-dai-ly.md)). **Mức Đỏ, chưa có người review**; 45 ngày giữ là giả định, thuế chờ kế toán
- [x] Đại lý triển khai quán: mẫu quán, việc mở quán, ghi chú và ngày hẹn ([PAR-4](specs/PAR-4-trien-khai-quan.md)). **Mức Đỏ, chưa có người review**
- [x] Nhập khách và nợ cũ từ file ([CRM-1](specs/CRM-1-nhap-khach-tu-file.md)), chưa có người review
- [x] P1-04, đợt 1: yêu cầu xuất hóa đơn, khách tự điền qua QR, ghi số, đơn chưa có hóa đơn ([EIN-1](specs/EIN-1-quan-ly-hoa-don.md)). **Mức Đỏ, chưa có người review**
- [ ] P1-04, đợt 2: phát hành hóa đơn thẳng từ Omnistock (chờ P0-14, L3–L6)
- [x] Quản lý phiếu in ([PRN-1](specs/PRN-1-quan-ly-phieu-in.md)). **Mức Đỏ, chưa có người review**; in thẳng ra máy nhiệt chờ P0-12
- [x] Tự sắp bố cục phiếu đưa khách, chèn biến, xem trước ([PRN-3](specs/PRN-3-tuy-chinh-mau-in.md)). **Mức Đỏ, chưa có người review**
- [x] Chủ quán xem nhật ký ([RSK-4](specs/RSK-4-xem-nhat-ky.md)). **Mức Đỏ, chưa có người review**
- [x] Lời mời đang chờ: xem, tạo lại, hủy ([TEN-14](specs/TEN-14-loi-moi-dang-cho.md)). **Mức Đỏ, chưa có người review**
- [x] Quản lý công thức tích điểm ([CRM-6](specs/CRM-6-cong-thuc-tich-diem.md)). **Mức Đỏ, chưa có người review**
- [x] Trung tâm cấu hình: tìm mọi thứ chỉnh được từ một ô, lọc mức đã đổi ([TEN-15](specs/TEN-15-trung-tam-cau-hinh.md)). Mức Xanh
- [x] Trợ lý dựng quán: vài câu hỏi điền sẵn bản nháp, danh sách việc cần làm ([TEN-16](specs/TEN-16-tro-ly-dung-quan.md)). Mức Vàng, chưa có người review; sáu câu hỏi chưa thử với chủ quán thật
- [x] Lịch sử cấu hình, trả về bản trước ([TEN-18](specs/TEN-18-lich-su-cau-hinh.md)). **Mức Đỏ, chưa có người review**
- [x] Chép cấu hình giữa cửa hàng ([TEN-17](specs/TEN-17-chep-cau-hinh.md)). **Mức Đỏ, chưa có người review**
- [ ] P1-05 ◆ Chốt ngày ba chiều
- [x] P1-06 Màn hình bếp; khách quét QR gọi món ([DIN-2](specs/DIN-2-khach-quet-qr-goi-mon.md)): API, `apps/storefront`, in và đổi mã. **Chưa có người review**. Phải chốt tên miền trang khách trước khi in QR cho quán thật
- [ ] P1-07 POS và bán khi mất mạng (chờ P0-12)
- [ ] P1-08 R1–R4, R9–R15 và kênh báo tin xong ([RSK-2](specs/RSK-2-canh-bao-va-bao-tin.md)), chưa có người review. Còn: R5–R8, chờ dữ liệu nguồn

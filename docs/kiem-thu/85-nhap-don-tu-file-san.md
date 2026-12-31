# 85. Nhập đơn từ file sàn

**Ngày thử:** 30/12/2026, máy dev, PostgreSQL thật bằng role ứng dụng · **Đặc tả:** [CHN-7](../specs/CHN-7-nhap-don-tu-file-san.md) · **Kết luận: đạt với file tự dựng; CHƯA thử với file thật của Shopee, TikTok Shop; chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Chọn file → trình duyệt đọc, bỏ thông tin người mua → gửi mã đơn, mã hàng → máy chủ cho biết đơn nào đã có, hàng nào chưa ghép → ghép hàng một lần, lần sau tự nhận → ghi từng lô 50 đơn → mỗi đơn: tạo đơn theo giá trong file, trừ kho, sàn thu hộ, đóng đơn → đơn không ghi được có lý do riêng → đối soát như đơn gõ tay.

## Đợt 1: máy chủ

| Việc | Kết quả |
|---|---|
| 42 đơn, có một đơn "Combo 3" bán 2 (AC4, AC9) | 42 đơn đã xong; kho trừ 47 cái, trong đó combo trừ 6; sàn nợ thêm đúng tổng; két bằng 0 |
| Gửi lại, nhập lại, mã đã gõ tay (AC5) | Không đơn, kho, tiền nào tăng thêm |
| Hai người cùng lúc, cùng cửa hàng và khác cửa hàng, ép chồng nhau (AC5) | Một đơn; bên kia nhận "đã có" |
| Đơn lỗi nằm giữa lô; lỗi ở bước cuối cùng của đơn (AC6) | Đơn lỗi không để lại đơn, kho, tiền; đơn khác vẫn ghi |
| Chưa ghép, ghép rồi gửi lại, trùng mã vạch, trùng tên (AC7, AC8) | Đúng quy tắc 10; tên giống không tự ghép |
| Chia tiền dòng, 10.000 bộ số ngẫu nhiên (AC10) | Tổng luôn đúng bằng số trong file |
| Giá file 200.000, giá kênh 250.000, voucher shop 20.000; đổi giá kênh sau đó (AC11) | Đơn 180.000; giá kênh lúc nhập giữ 250.000 |
| Thấp hơn 29%, đúng 30%, voucher kéo cả đơn xuống 40% (AC12) | Không báo; báo; báo. Một cảnh báo cho cả lần nhập |
| Đơn đặt 6 và 8 ngày trước (AC14) | Chỉ đơn 8 ngày bị đánh dấu cũ |
| Chưa mở ca; thu ngân, phục vụ, bếp, kho; cửa hàng, quán khác (AC15) | 409; 403; 404 |
| Đối soát hai đơn vừa nhập (AC16) | Sàn còn nợ 0 |
| Lô 50 đơn, mỗi đơn 3 dòng (AC17) | Dưới 6 giây; số câu lệnh mỗi đơn không tăng |

## Đợt 2: đọc file và màn hình
File trong test do [`market-files.ts`](../../apps/admin/e2e/market-files.ts) dựng theo tên cột tìm được ở [đặc tả](../specs/CHN-7-nhap-don-tu-file-san.md#cấu-trúc-file-tìm-ngày-30122026), giá trị bịa.

| Việc | Kết quả |
|---|---|
| Shopee, TikTok Shop; `.xlsx`, `.csv`, bảng dán; đảo cột; TikTok mỗi ô một thẻ hàng (AC1) | Cùng số đơn, dòng, tiền |
| Mã `E+17`, số cuối `000`, thiếu cột, hỏng, trống, 2.001 dòng, 501 đơn, phình quá 50 MB, có khai báo DTD (AC2) | Báo cách sửa, không gửi gì |
| Tên, tài khoản, số điện thoại, địa chỉ người mua: soi mọi yêu cầu trình duyệt gửi đi khi nhập Shopee (AC3) | Không có |
| Cột tiền không khớp nhau, voucher khác nhau giữa các dòng, dòng thiếu mã đơn | Đơn đó không ghi, có lý do |
| Ghép "Combo 3 áo", ghi, nhập lại cùng file (AC5, AC7) | Sàn nợ 750.000 ở cả hai lần |
| Trạng thái lạ; đã hủy mà đã ghi; 6 và 8 ngày (AC13, AC14) | Cần xem; Cần trả hàng; chỉ đơn 6 ngày chọn sẵn |
| Lạ tên cột: chỉ cột, lần sau máy nhớ | Đạt; danh sách không mời các tên cột người mua đã biết (17 tên trong test). Tên cột lạ thì không chặn hết được |
| 60 đơn, mất mạng ở lô thứ hai, bấm lại | Đủ 60 đơn, không trùng |
| Bấm đúp nút ghi | Không trùng |
| Trang đơn có giá kênh, ngày đặt trên sàn; đối soát dán ba mã (AC11, AC16) | Đạt |
| 500 đơn, 1.500 dòng từ màn hình (AC17), đo một lần | Đọc và xem trước 0,2 giây; ghi 17,7 giây; tổng đúng |

Kết quả: 359 unit test của trang quản trị; chụp thử 726 màn, không lỗi axe, không kéo ngang; test trình duyệt trên máy tính và điện thoại: cả bộ 416 bài đạt, 12 bài bỏ qua. Máy chủ không đổi từ đợt 1: `ChannelImportIT` 16/16, 128 test nhanh và 1.067 test trên PostgreSQL thật.

## Lỗi tìm ra khi thử, đã sửa
- Đơn thấp hơn giá kênh từ 30% không ghi được, vì cảnh báo R16 vi phạm ràng buộc của bảng cảnh báo. Đặc tả nói phải ghi được.
- Tên hàng cần ghép bị cắt ở hai dòng, mất đúng phần phân loại. Nay hiện đủ.

## Chưa thử, chưa làm
- **Tự rà soát 30/12/2026** (không thay người review) tìm ra sáu lỗi ở phần đọc file, đã sửa, mỗi lỗi có test:
  1. Đơn TikTok Shop "Completed" mà trạng thái phụ là đã trả, hoàn tiền hay chữ lạ vẫn bị ghi là đã bán.
  2. Đơn đã ghi, nay file ghi chữ lạ, bị giấu ở Bỏ qua. Nay vào Cần xem.
  3. Cột tiền đã chỉ tay đè lên cột đúng ở file sau. Nay chỉ dùng cho chỗ máy không nhận ra, và màn xem trước nói đang dùng cột nào.
  4. Số lượng "1.000" bị đọc thành 1. Nay báo số lượng không đúng.
  5. Bảng dán thiếu hàng tiêu đề thì mất đơn đầu tiên. Nay dừng và nói cách sửa.
  6. Danh sách chỉ cột còn mời "Tên khách hàng", "SĐT", "Email"…
- **Còn lệch đặc tả, chờ quyết:** đặc tả ghi chỉ chủ quán xem R16, code cho cả quản lý khác của cửa hàng xem (trừ người nhập).
- **Chưa có file thật.** Quán đầu tiên phải so số đơn, tổng tiền với trang bán hàng của sàn. Dễ sai nhất: giảm giá combo ở Shopee, voucher shop ở TikTok Shop, chữ trạng thái chưa gặp (vào Cần xem).
- Chưa thử trên Safari, Firefox và điện thoại thật.
- `make web-check` còn đỏ vì hai lỗi thứ tự `import` có sẵn ở `apps/landing`, không thuộc phần này.
- Mức 30% và mốc 7 ngày là giả định. Doanh thu khi sàn trợ giá: chưa xác minh, chờ kế toán.

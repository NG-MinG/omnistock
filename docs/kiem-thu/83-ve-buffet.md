# 83. Vé buffet, đợt 1

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [DIN-9](../specs/DIN-9-ve-buffet.md) · **Cách dùng:** [bài 31](../huong-dan/31-ve-buffet.md) · **Kết luận: đạt 21 tiêu chí, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Khai loại vé → bán vé kèm số khách → gọi món trong vé giá 0 ₫, món ngoài vé tính tiền → máy đếm giờ, ngừng nhận món trước khi hết giờ → quản lý thêm giờ nếu cần → thu tiền → thiếu vé thì phải ghi lý do mới đóng bàn, chủ quán nhận cảnh báo.

## Đã thử

| Việc | Kết quả |
|---|---|
| 4 vé 299.000, 2 vé 149.000, 2 bia 30.000, 10 phần thịt trong vé | Khách trả 1.554.000; phí dịch vụ 5% là 77.700 |
| Gọi món trong nhóm khi chưa có vé, hoặc sai loại vé | Tính giá thường; nhóm chỉ bán kèm vé thì từ chối, cả nhân viên lẫn QR |
| Gửi giá giả, cờ "theo vé" giả từ máy khách | Không có tác dụng |
| Gửi trùng lượt bán vé; hai máy cùng bán hai loại vé cho một bàn | Một lần vé, một đồng hồ; một bên thắng, bên kia nhận lỗi rõ |
| Hết giờ gọi món, rồi thêm giờ; vượt 120 phút; phục vụ tự thêm giờ | Từ chối món theo vé, món khác vẫn nhận; thêm giờ thì gọi lại được; 409; 403 |
| Đóng bàn 6 khách, 4 vé; hạ số khách xuống 4 rồi đóng | Phải có lý do; vẫn có cảnh báo R15 |
| Hủy vé, đổi vé lên và xuống | Chỉ quản lý duyệt; vé cuối không hủy được khi đã gọi món; đổi xuống bị từ chối |
| Chuyển, gộp, tách bill, tách bàn, thử với dữ liệu ngẫu nhiên | Tổng tiền trước và sau tách bằng nhau; vé và giờ đi theo khách |
| Sửa loại vé khi bàn đang ăn; giá theo lịch | Bàn đang ăn không đổi; vé tính giá lúc bán |
| Kho, báo cáo, cảnh báo lãi món | Kho trừ đủ; món theo vé gộp một dòng, không bị báo lỗ |
| Quán khác, cửa hàng khác, role ứng dụng xóa hay sửa giá vé đã bán | Từ chối |
| Tắt Vé buffet; sơ đồ nhiều bàn có vé | Quán không thấy gì mới; số câu lệnh SQL không tăng theo số bàn |

Kết quả: `BuffetIT` 23/23; toàn bộ test máy chủ 124 test nhanh và 1.050 test trên PostgreSQL thật, không lỗi; web 344 unit test. `e2e/buffet.spec.ts` 4 luồng ở hai cỡ màn, `e2e/rights.spec.ts` so quyền Thêm giờ ăn với máy chủ bằng cả bảy vai trò. Toàn bộ test trình duyệt: 410 đạt, 12 bỏ qua có chủ ý trên điện thoại, 2 đỏ vì nhóm Bán hàng thêm một quyền (16 thành 17 việc); sửa con số rồi chạy lại bài đó thì đạt. Chụp thử 718 màn, trang giới thiệu 37/37, ảnh hướng dẫn 56/56.

## Lỗi tìm ra khi thử, đã sửa
- Phiếu loại vé mới điền sẵn giá 0 ₫: quên nhập giá là bán vé miễn phí. Giờ ô để trống và bắt buộc nhập.
- Vé lẫn vào thực đơn chung như món thường. Giờ thực đơn không trả các nhóm vé.
- Báo cáo có vé bị kéo ngang trên điện thoại.

## Chưa thử, chưa làm
- **Chưa thử ở quán buffet thật.** Mức 15 phút, 120 phút và 100.000 ₫ là giả định.
- Ghi sai số khách ngay từ đầu thì phần mềm không biết.
- Chưa giới hạn số phần theo đầu người, chưa có phụ thu đồ thừa, giá vốn mỗi khách (DIN-10).
- Món theo vé có phải ghi trên hóa đơn điện tử không: chưa xác minh, chờ kế toán.

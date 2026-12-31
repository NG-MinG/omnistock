# Phần 23: Phí dịch vụ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [DIN-5](../specs/DIN-5-phi-dich-vu.md) · **Cách dùng:** [hướng dẫn 5, mục 8](../huong-dan/5-thu-tien-ca.md#8-phí-dịch-vụ) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Bàn mở lúc chưa có phí → chủ quán đặt 5% → khách quét QR thấy mức → gọi món, giảm giá → đổi lên 10% → tách, gộp bill khác mức → thu thiếu rồi thu đủ → xem báo cáo.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/21-phi-dich-vu.ts`. Số mong đợi tính tay. Giá: phở 60.000, bia 30.000. Bộ ba số là: mức phí, tiền phí, khách phải trả.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Quán chưa đặt phí: 1 phở | [0,0,60000] | [0,0,60000] | Đạt |
| 2 | Quản lý đặt phí | 403 | 403 | Đạt |
| 3 | Phí 31% | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 4 | Phí âm | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 5 | Chủ quán đặt 5% | 5 | 5 | Đạt |
| 6 | Bàn 1 mở từ trước, gọi thêm bia: vẫn không phí | [0,0,90000] | [0,0,90000] | Đạt |
| 7 | Khách quét Bàn 2, chưa gọi gì: đã thấy mức phí | [false,5] | [false,5] | Đạt |
| 8 | 2 phở + 1 bia: 150.000 + 7.500 | [5,7500,157500] | [5,7500,157500] | Đạt |
| 9 | Giảm 10%: 135.000 + 6.750 | [5,6750,141750] | [5,6750,141750] | Đạt |
| 10 | Đổi lên 10%: Bàn 2 giữ 5% | [5,6750,141750] | [5,6750,141750] | Đạt |
| 11 | Bàn 3 mở sau: 120.000 + 12.000 | [10,12000,132000] | [10,12000,132000] | Đạt |
| 12 | Tách 1 bia ra bill riêng: 99.000 + 33.000, tổng không đổi | [[10,9000,99000],[10,3000,33000]] | [[10,9000,99000],[10,3000,33000]] | Đạt |
| 13 | Trả bia về bill cũ | [10,12000,132000] | [10,12000,132000] | Đạt |
| 14 | Gộp Bàn 3 (10%) vào bill Bàn 1 (0%): dùng mức thấp, 90.000 + 120.000 | [0,0,210000] | [0,0,210000] | Đạt |
| 15 | Mang đi không phí | [0,0,60000] | [0,0,60000] | Đạt |
| 16 | Trả đủ tiền món, thiếu phí: chưa đóng được | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 17 | Trả nốt 6.750 | 200 | 200 | Đạt |
| 18 | Trong ngày: bán 141.750, gồm phí 6.750, giảm 15.000 | [141750,6750,15000] | [141750,6750,15000] | Đạt |
| 19 | Báo cáo cùng số | [141750,6750] | [141750,6750] | Đạt |
| 20 | Quán khác xem mức phí của quán này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |

20/20 đạt.

## Đối chiếu tiêu chí
Test API ở `ServiceChargeIT` (9 test), trừ chỗ ghi khác.

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Ví dụ 141.750 | `theDocumentedExample…`, bước 9 | Đạt |
| AC2 Dữ liệu ngẫu nhiên khớp số tính tay | `DiscountIT`, chạy với phí 0% và 7% | Đạt |
| AC3 Đổi mức khi bàn đang mở | `anOpenBillKeepsTheRate…`, bước 6, 10, 11 | Đạt |
| AC4 Mang đi, bán quầy không phí | `ordersWithoutATable…`, bước 15 | Đạt |
| AC5 Tách, gộp bill | `splittingAndPouringBack…`, `itemsFromACheaperBill…`, `joiningAnEmptyOlderTable…`, bước 12–14 | Đạt |
| AC6 Thiếu đúng phần phí thì chưa đóng được | `theDocumentedExample…`, bước 16, 17 | Đạt |
| AC7 Quyền, tenant khác, mức sai | `onlyTheOwnerOfThisStore…`, bước 2–4, 20 | Đạt |
| AC8 Khách thấy mức phí | `GuestOrderingIT`, test trình duyệt, bước 7 | Đạt |
| AC9 Báo cáo tách riêng phí | `reportsShowTheFeeApart…`, bước 18, 19 | Đạt |
| AC10 Quán không bật phí như cũ | Mọi kịch bản và test cũ chạy lại | Đạt |

## Phát hiện khi thử
- **Lưu 5% rồi mở lại hộp vẫn hiện 0%**, bấm lưu lần nữa là mất phí. Hộp lấy số còn trong bộ nhớ đệm. Hộp **Mức giảm giá** có cùng lỗi từ trước. Đã sửa cả hai, có test trình duyệt cho hộp phí.
- Bảng trong bài hướng dẫn có tiêu đề cột trống, trình đọc màn hình không đọc được. Đã sửa.

## Chưa kiểm
- Thuế suất của phí dịch vụ và cách ghi trên hóa đơn: **chưa xác minh**, chờ kế toán.
- Phiếu tạm tính có dòng phí in trên máy in nhiệt thật.
- Phụ thu theo bàn, phòng: đã có, xem [phần 28](28-phu-thu-ban.md).

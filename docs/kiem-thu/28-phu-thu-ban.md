# Phần 28: Phụ thu bàn

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [DIN-5, phụ thu bàn](../specs/DIN-5-phu-thu-ban.md) · **Cách dùng:** [hướng dẫn 5, mục 9](../huong-dan/5-thu-tien-ca.md#9-phụ-thu-bàn-phòng) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Đặt phụ thu cho phòng → khách quét mã thấy trước → mở phòng, gọi món, bill tự cộng → giảm giá chỉ tính trên món → thu thiếu thì không đóng được → chuyển, gộp bàn cộng thêm → quản lý bỏ phụ thu có lý do → báo cáo.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/26-phu-thu-ban.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Phục vụ đặt phụ thu | 403 | 403 | Đạt |
| 2 | Số âm | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 3 | Trên 10 triệu | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 4 | Phòng 50.000, VIP 80.000 hiện trên sơ đồ | [50000,80000] | [50000,80000] | Đạt |
| 5 | Khách quét phòng, chưa gọi gì: đã thấy phụ thu | [false,50000] | [false,50000] | Đạt |
| 6 | Mở phòng, chưa gọi món: chưa thu | [0,0] | [0,0] | Đạt |
| 7 | 2 phở + 1 bia + phòng | [50000,200000] | [50000,200000] | Đạt |
| 8 | Giảm 10% chỉ tính trên món: 135.000 + 50.000 | [50000,185000] | [50000,185000] | Đạt |
| 9 | Đổi phụ thu lên 60.000: bill đang mở giữ 50.000 | [50000,185000] | [50000,185000] | Đạt |
| 10 | Trả đủ tiền món, thiếu phụ thu | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 11 | Trả nốt 50.000 | 200 | 200 | Đạt |
| 12 | Quản lý bỏ phụ thu của bill đã đóng | 409 ORDER_CLOSED | 409 ORDER_CLOSED | Đạt |
| 13 | Bàn thường: không phụ thu | [0,60000] | [0,60000] | Đạt |
| 14 | Chuyển sang phòng 60.000 | [60000,120000] | [60000,120000] | Đạt |
| 15 | Chuyển tiếp sang VIP 80.000: thêm 20.000, bấm lại không thêm | [80000,140000] | [80000,140000] | Đạt |
| 16 | Về bàn thường trước khi thu: không bớt | [80000,140000] | [80000,140000] | Đạt |
| 17 | Gộp thêm phòng 60.000 | [140000,200000] | [140000,200000] | Đạt |
| 18 | Thu ngân bỏ phụ thu | 403 | 403 | Đạt |
| 19 | Bỏ mà không ghi lý do | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 20 | Quản lý bỏ có lý do | [0,60000] | [0,60000] | Đạt |
| 21 | Trong ngày: bán 185.000, gồm phụ thu 50.000 | [185000,50000] | [185000,50000] | Đạt |
| 22 | Báo cáo cùng số | [185000,50000] | [185000,50000] | Đạt |
| 23 | Quán khác bỏ phụ thu của quán này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
23/23 đạt.

## Đối chiếu tiêu chí
Test API ở `TableSurchargeIT` (10 test) và `GuestOrderingIT`; trình duyệt ở `surcharge.spec.ts` (2 kịch bản, mỗi kịch bản trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Cách tính, thu thiếu không đóng được | `surchargeIsAddedAfter…`, bước 7, 8, 10, 11 | Đạt |
| AC2 Bill đang mở giữ số cũ | `anOpenBillKeeps…`, bước 9 | Đạt |
| AC3 Không dùng thì không thu | `nobodyPaysForATable…`, bước 6 | Đạt |
| AC4 Tách, dồn bill; hủy hết món một bill | `splittingAndPouringBack…`, `emptyingOnlyTheFirst…`, `emptyingEveryBill…` | Đạt |
| AC5 Chuyển bàn | `movingOnlyEverAdds…`, bước 14–16 | Đạt |
| AC6 Gộp bàn | `joiningTables…`, bước 17 | Đạt |
| AC7 Bỏ phụ thu | `onlyAManagerWaives…`, bước 12, 18–20, 23, trình duyệt | Đạt |
| AC8 Khách thấy trước | `guestSeesTheTableSurcharge…`, bước 5 | Đạt |
| AC9 Báo cáo | `surchargeIsAddedAfter…`, bước 21, 22 | Đạt |
| AC10 Số sai, máy bản cũ | `anOlderClient…`, bước 2, 3, trình duyệt | Đạt |

## Còn thiếu
- Thuế suất và cách ghi phụ thu trên hóa đơn: **chưa xác minh**, chờ kế toán.
- Tính phòng theo giờ: chưa làm, hỏi quán thí điểm trước.
- Bill gốc bị hủy hết món **trước** khi bill khác của bàn có món thì phụ thu không tự hiện lại. Rất hiếm; việc hủy món vẫn có nhật ký.
- Ô thêm nhiều bàn một lần chưa có phụ thu, phải sửa từng bàn.

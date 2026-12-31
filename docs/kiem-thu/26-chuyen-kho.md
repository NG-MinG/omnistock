# Phần 26: Chuyển kho giữa các cửa hàng

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [INV-7](../specs/INV-7-chuyen-kho.md) · **Cách dùng:** [hướng dẫn 7, mục 9](../huong-dan/7-kho.md) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Thủ kho cửa hàng 1 gửi bò và bia → kho 1 trừ ngay → thủ kho cửa hàng 2 đếm mà không thấy số gửi → kho 2 nhận số thực, phần thiếu ghi riêng, giá vốn đi theo → hủy phiếu chưa nhận thì hàng về lại.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/24-chuyen-kho.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Bếp lập phiếu chuyển | 403 | 403 | Đạt |
| 2 | Thủ kho 2 chuyển hàng của cửa hàng 1 | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 3 | Chuyển cho chính cửa hàng mình | 409 SAME_STORE | 409 SAME_STORE | Đạt |
| 4 | Gửi lại do mạng: một lần | 204 | 204 | Đạt |
| 5 | Bò: cửa hàng 1 trừ ngay, cửa hàng 2 chưa có | [7000,1000] | [7000,1000] | Đạt |
| 6 | Thủ kho 2 thấy tên hàng, không thấy số gửi | ["Thịt bò",null] | ["Thịt bò",null] | Đạt |
| 7 | Quản lý 2 thấy số gửi | 3000 | 3000 | Đạt |
| 8 | Nhận mà bỏ sót bia | 409 LINES_MISMATCH | 409 LINES_MISMATCH | Đạt |
| 9 | Đếm được 2.900 g bò, đủ 24 bia | 204 | 204 | Đạt |
| 10 | Bò ở hai cửa hàng | [7000,3900] | [7000,3900] | Đạt |
| 11 | Bia ở hai cửa hàng | [24,24] | [24,24] | Đạt |
| 12 | Giá vốn bò ở cửa hàng 2, phần nghìn đồng | 125641 | 125641 | Đạt |
| 13 | Giá vốn bia theo sang | 10000000 | 10000000 | Đạt |
| 14 | Bảng cửa hàng 1: chuyển đi, lệch, tiền hao | [-3000,0,null] | [-3000,0,null] | Đạt |
| 15 | Bảng cửa hàng 2: thiếu 100 g × 100 đ | [3000,-100,10000] | [3000,-100,10000] | Đạt |
| 16 | Nhận lần nữa với số khác | 409 TRANSFER_CLOSED | 409 TRANSFER_CLOSED | Đạt |
| 17 | Người gửi tự nhận hàng mình gửi | 409 OWN_REQUEST | 409 OWN_REQUEST | Đạt |
| 18 | Thủ kho hủy phiếu | 403 | 403 | Đạt |
| 19 | Quản lý nơi nhận hủy phiếu | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 20 | Quản lý nơi gửi hủy | 204 | 204 | Đạt |
| 21 | Bia về lại đủ | [24,24] | [24,24] | Đạt |
| 22 | Nhận phiếu đã hủy | 409 TRANSFER_CLOSED | 409 TRANSFER_CLOSED | Đạt |
| 23 | Nhận và hủy cùng lúc: một bên được | ["204","409 TRANSFER_CLOSED"] | ["204","409 TRANSFER_CLOSED"] | Đạt |
| 24 | Tổng bia hai nơi vẫn 48 | 48 | 48 | Đạt |
| 25 | Database: tổng sổ kho bằng tồn ở mọi nơi | 0 | 0 | Đạt |

25/25 đạt.

## Đối chiếu tiêu chí
Test API ở `TransferIT` (13 test); trình duyệt ở `transfer.spec.ts` (2 kịch bản, mỗi kịch bản trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Gửi trừ ngay, nhận mới cộng, gửi lại không đổi thêm | `goodsLeaveAtOnce…`, bước 4, 5, 10, trình duyệt | Đạt |
| AC2 Phần lệch ghi riêng | `whatWentMissingOnTheWay…`, bước 9, 10, 15 | Đạt |
| AC3 Người gửi không tự nhận | `theSenderDoesNotConfirm…`, bước 17 | Đạt |
| AC4 Đếm mù | `theReceivingKeeperCounts…`, bước 6, 7 | Đạt |
| AC5 Hủy, nhận và hủy cùng lúc | `aCancelledTransferGoesBack`, `receivingAndCancellingAtOnce…`, bước 18–23 | Đạt |
| AC6 Giá vốn đi theo hàng | `theCostTravels…`, `goodsOfUnknownCost…`, bước 12, 13 | Đạt |
| AC7 Quyền, cửa hàng khác, quán khác | `onlyThePeopleOfTheTwoStores…`, bước 1–3 | Đạt |
| AC8 Nhận đủ đúng các thứ đã gửi | `theReceiptNamesExactly…`, bước 8 | Đạt |
| AC9 Hai chiều cùng lúc không khóa chết | `trafficBothWaysAtOnce…` | Đạt |
| AC10 Sổ bằng tồn, không sửa được | `everyStepIsAudited…`, bước 24, 25 | Đạt |
| AC11 Số câu lệnh, thẻ kho ghi cửa hàng kia | `theCardNamesTheOtherStore…` | Đạt |

## Phát hiện khi thử
- **Test máy quét tự thành người gõ chậm khi máy bận.** Lần chạy cả bộ đầu tiên hỏng 2 ca quét mã. Playwright chờ trang trả lời từng phím; đo được khe 209 ms giữa hai phím, quá ngưỡng 60 ms mà app dùng để nhận ra máy quét. Đã sửa hàm `scan` để mỗi phím mang giờ bấm riêng như thiết bị thật. Code sản phẩm và các kỳ vọng không đổi.
- **Một ca combo trên điện thoại hỏng một lần, chưa rõ vì sao:** Phở bò vẫn nằm trong danh sách chọn sau khi đã chọn. Không lặp lại sau 10 lần chạy thường (trên cả hai cỡ), 16 lần ép CPU chậm 8 lần, và cả bộ chạy lại. Nếu gặp nữa, giữ lại thư mục `apps/admin/test-results` để xem.

## Chưa kiểm
- Chứng từ khi chở hàng giữa hai địa điểm: **chưa xác minh**, hỏi kế toán cùng L5.
- Máy quét thật và chuyển hàng ở quán thật.

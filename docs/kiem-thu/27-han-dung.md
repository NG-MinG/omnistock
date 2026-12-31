# Phần 27: Hạn dùng

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [INV-4](../specs/INV-4-han-dung.md) · **Cách dùng:** [hướng dẫn 7, mục 10](../huong-dan/7-kho.md#10-theo-dõi-hạn-dùng) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Bật theo dõi hạn → nhập hai đợt khác ngày → dùng bớt, đợt gần hết hạn giảm trước → ghi hạn hàng có sẵn → xuất hủy hàng quá hạn, quản lý duyệt → bỏ đợt ghi nhầm → chuyển sang cửa hàng khác kèm hạn.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/25-han-dung.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Gửi lại phiếu nhập do mạng | 200 | 200 | Đạt |
| 2 | Cùng phiếu, khác ngày hết hạn | 409 DOCUMENT_REUSED | 409 DOCUMENT_REUSED | Đạt |
| 3 | Hai đợt, gần hết hạn đứng trước | [["2027-06-01",10],["2027-07-01",20]] | [["2027-06-01",10],["2027-07-01",20]] | Đạt |
| 4 | Thủ kho thấy tên, ngày; không thấy số | ["Sữa tươi","2027-06-01",null] | ["Sữa tươi","2027-06-01",null] | Đạt |
| 5 | Bếp cũng vậy | null | null | Đạt |
| 6 | Dùng 12: đợt đầu hết, đợt sau còn 18 | [["2027-07-01",18]] | [["2027-07-01",18]] | Đạt |
| 7 | Nhập 2 không ghi hạn: các đợt không đổi | [["2027-07-01",18]] | [["2027-07-01",18]] | Đạt |
| 8 | Ghi hạn trên phiếu xuất | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 9 | Gõ nhầm năm 0202 | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 10 | Bếp ghi hạn | 403 | 403 | Đạt |
| 11 | Thủ kho ghi hạn hàng có sẵn, gửi hai lần | 204 | 204 | Đạt |
| 12 | Hàng đã quá hạn đứng đầu | [["2026-01-01",5],["2027-07-01",18]] | [["2026-01-01",5],["2027-07-01",18]] | Đạt |
| 13 | Khai hết hạn, chưa ai duyệt: chưa đổi gì | [25,[["2026-01-01",5],["2027-07-01",18]]] | [25,[["2026-01-01",5],["2027-07-01",18]]] | Đạt |
| 14 | Thủ kho tự duyệt | 403 | 403 | Đạt |
| 15 | Quản lý duyệt: trừ kho, đợt quá hạn hết | [20,[["2027-07-01",18]]] | [20,[["2027-07-01",18]]] | Đạt |
| 16 | Ghi 3 vừa thấy, 2 không rõ hạn: bớt 1 ở đợt sau | [["2027-06-01",3],["2027-07-01",17]] | [["2027-06-01",3],["2027-07-01",17]] | Đạt |
| 17 | Thủ kho bỏ đợt | 403 | 403 | Đạt |
| 18 | Bỏ đợt qua cửa hàng khác | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 19 | Quản lý bỏ đợt ghi nhầm, bấm hai lần | 204 | 204 | Đạt |
| 20 | Tồn không đổi | 20 | 20 | Đạt |
| 21 | Chuyển 8, nhận 7 có ghi hạn | [[["2027-07-01",12]],[["2027-07-01",7]]] | [[["2027-07-01",12]],[["2027-07-01",7]]] | Đạt |
| 22 | Sửa mức nhắc bằng app cũ: vẫn theo dõi hạn | [["2027-07-01",12]] | [["2027-07-01",12]] | Đạt |
| 23 | Tắt theo dõi: danh sách trống | [] | [] | Đạt |
| 24 | Nhân viên quán khác xem hạn dùng | 403 | 403 | Đạt |
| 25 | Database: ghi và bỏ đợt đều có trong nhật ký, mỗi việc một dòng | ["STOCK_BATCH_NOTED:2","STOCK_BATCH_REMOVED:1"] | ["STOCK_BATCH_NOTED:2","STOCK_BATCH_REMOVED:1"] | Đạt |

25/25 đạt.

## Đối chiếu tiêu chí
Test API ở `BatchIT` (17 test); đọc, gõ ngày ở `expiry.test.ts` (12 test); trình duyệt ở `expiry.spec.ts` (2 kịch bản, mỗi kịch bản trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Đợt gần hết hạn ra trước, hủy món thì hiện lại | `whatLeftTheShelf…`, `aDishCancelled…`, bước 6 | Đạt |
| AC1b Đợt đã hết không sống lại, đợt mới còn đủ | `aBatchThatRanOut…`, `whatWasSoldBefore…`, bước 7 | Đạt |
| AC1c Xuất lý do hết hạn trừ đúng đợt | `writingOffExpired…`, bước 13–15, trình duyệt | Đạt |
| AC2 Hàng không ghi hạn, tồn âm | `stockWithoutADate…` | Đạt |
| AC3 Gửi lại | `sendingAReceiptTwice…`, `stockAlreadyOnTheShelf…`, bước 1, 2, 11 | Đạt |
| AC3b Ghi hạn hàng có sẵn | `aBatchSeenOnTheShelf…`, bước 16 | Đạt |
| AC4 Ngày sai, sai loại phiếu | `onlyReceiptsCarryADate…`, bước 8, 9, trình duyệt | Đạt |
| AC5 Nhận hàng chuyển | `movedStockIsDated…`, bước 21 | Đạt |
| AC6 Đếm mù, quyền | `thosePeopleWhoCount…`, bước 4, 5, 10, 17, trình duyệt | Đạt |
| AC7 Bỏ đợt | `removingABatch…`, `aDeliveryAndARemoval…`, bước 18–20, 25 | Đạt |
| AC8 Cửa hàng khác, quán khác, không xóa được | `theDatabaseKeeps…`, bước 18, 24 | Đạt |
| AC9 Tắt, bật theo dõi | `onlyTrackedItems…`, bước 22, 23 | Đạt |
| AC10 Số câu lệnh | `theListCostsTheSame…` | Đạt |

## Phát hiện khi thử, đã sửa
- **Đợt đã hết sống lại khi có hàng mới.** Bản đầu chỉ chia tồn hiện tại cho mọi đợt từng ghi. Giờ chốt số còn trước mỗi lần hàng vào kho.
- **Xuất hủy đủ số mà vẫn báo còn hàng hết hạn**, vì máy trừ vào phần không ghi hạn trước. Giờ lý do **Hết hạn** trừ thẳng vào đợt gần hết hạn nhất.
- **Bỏ đợt ghi nhầm làm đợt khác mất lời nhắc.** Giờ số của đợt bị bỏ trả về các đợt còn mở.
- **Migration V28 hỏng khi bảng đã có dữ liệu**, do RLS ép cả chủ bảng. Test không bắt được vì database của test luôn trống; chỉ lộ ra khi chạy trên database dev. Đã sửa. Việc nên làm: một test chạy migration mới trên database có sẵn dữ liệu.

## Chưa kiểm
- Số ước tính lệch bao nhiêu so với kệ thật khi nhân viên không bán hàng cũ trước: cần quán thật.
- Quy định về bán hàng hết hạn: **chưa xác minh**.

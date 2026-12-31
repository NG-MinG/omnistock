# Phần 9: Gộp bàn, tách bill

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [DIN-1 phần 2](../specs/DIN-1-gop-ban-tach-bill.md) · **Kết luận: đạt đủ 15 tiêu chí**

## Quy trình đã thử
Hai bàn có khách gộp chung một bill → tách bia sang bill 2 → giảm giá, tặng món theo từng bill → thu bill 2 → gộp thêm bàn trống rồi tách ra mang theo một món → in tạm tính, tách sang bill mới để né duyệt hủy → đóng bàn khi còn bill chưa trả → trả đủ, đóng, xem "Trong ngày".

## Số tính tay

| Việc | Bill 1 | Bill khác | Cả bàn 1 |
|---|---:|---:|---:|
| Bàn 1: 2 phở × 60.000; Bàn 2: 1 phở + 3 bia × 30.000 | 120.000 | 150.000 | |
| Gộp chung một bill | 270.000 | | 270.000 |
| Tách 2 bia sang bill 2 | 210.000 | 60.000 | 270.000 |
| Tặng 1 bia ở bill 2 | 210.000 | 30.000 | 240.000 |
| 1 phở theo Bàn 3 ra riêng | 150.000 | 30.000 | **180.000** |

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/8-gop-ban-tach-bill.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Bàn 1: 2 phở; Bàn 2: 1 phở + 3 bia | [120000,150000] | [120000,150000] | Đạt |
| 2 | Bếp gộp bàn | 403 | 403 | Đạt |
| 3 | Gộp Bàn 2 mà màn hình cũ còn tưởng bàn trống | 409 TABLE_CHANGED | 409 TABLE_CHANGED | Đạt |
| 4 | Gộp chung một bill: 120.000 + 150.000 | 270000 | 270000 | Đạt |
| 5 | Mất mạng, gửi lại lệnh gộp | 270000 | 270000 | Đạt |
| 6 | Sơ đồ: Bàn 2 đi theo Bàn 1, tiền không đếm hai lần | ["Bàn 1","e862c06e-65e8-4a70-81a2-396e4702e5d2",0,270000] | ["Bàn 1","e862c06e-65e8-4a70-81a2-396e4702e5d2",0,270000] | Đạt |
| 7 | Đơn cũ của Bàn 2 | ["MERGED","fce24a2d-adae-4b56-966c-f467bbb0d666",0] | ["MERGED","fce24a2d-adae-4b56-966c-f467bbb0d666",0] | Đạt |
| 8 | Bia vẫn ghi gọi ở Bàn 2 | Bàn 2 | Bàn 2 | Đạt |
| 9 | Bếp thấy mọi món ở Bàn 1 | ["Bàn 1","Bàn 1","Bàn 1"] | ["Bàn 1","Bàn 1","Bàn 1"] | Đạt |
| 10 | Tách 2 trong 3 bia sang bill 2 | [210000,60000] | [210000,60000] | Đạt |
| 11 | Gửi lại đúng lệnh tách đó | 60000 | 60000 | Đạt |
| 12 | Cùng mã nhưng đổi số phần | 409 MOVE_REUSED | 409 MOVE_REUSED | Đạt |
| 13 | Tổng cả bàn vẫn là | [270000,2] | [270000,2] | Đạt |
| 14 | Giảm 10% riêng bill 2 | [54000,210000] | [54000,210000] | Đạt |
| 15 | Chuyển món vào bill đang giảm giá | 409 DISCOUNT_EXISTS | 409 DISCOUNT_EXISTS | Đạt |
| 16 | Quản lý tặng 1 bia ở bill 2 (11% cả nhóm) | APPROVED | APPROVED | Đạt |
| 17 | Giảm tiếp 25.000 ở bill 1: riêng bill thì trong mức, cả nhóm thì vượt | PENDING | PENDING | Đạt |
| 18 | Thu quá số của bill 2 | 409 OVERPAID | 409 OVERPAID | Đạt |
| 19 | Khách trả bill 2 rồi mới rút bia ra khỏi bill | 409 REFUND_FIRST | 409 REFUND_FIRST | Đạt |
| 20 | Còn thiếu của cả bàn | 210000 | 210000 | Đạt |
| 21 | Gộp thêm Bàn 3 đang trống: không sinh bill | 2 | 2 | Đạt |
| 22 | Bàn 3 đang gộp thì không tự đóng được | 409 TABLE_JOINED | 409 TABLE_JOINED | Đạt |
| 23 | Tách Bàn 3 ra, mang theo 1 phở | [null,60000] | [null,60000] | Đạt |
| 24 | Bàn 1 còn lại | 150000 | 150000 | Đạt |
| 25 | In tạm tính, tách sang bill mới rồi nhờ bếp hủy | 409 NEEDS_MANAGER | 409 NEEDS_MANAGER | Đạt |
| 26 | Quản lý duyệt hủy 120.000: chủ quán có cảnh báo | ["CANCEL_AFTER_BILL",120000] | ["CANCEL_AFTER_BILL",120000] | Đạt |
| 27 | Đóng Bàn 1 khi bill 1 chưa trả | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 28 | Trả đủ cả hai bill | 200 | 200 | Đạt |
| 29 | Hai bill hoàn tất, Bàn 2 trống theo | ["COMPLETED","COMPLETED",null] | ["COMPLETED","COMPLETED",null] | Đạt |
| 30 | Trong ngày: bán 150.000 + 30.000, giảm 30.000 | [180000,30000] | [180000,30000] | Đạt |
| 31 | Quán khác chuyển món của quán này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |

31/31 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`TableBillsIT`) | Kết quả |
|---|---|---|
| AC1 Tổng không đổi, 45 bước ngẫu nhiên | `movingItemsNeverChanges…` | Đạt. Tổng trên trang khách so ở test AC12 |
| AC2 Gửi lại, hai người cùng chuyển | `resendingAMove…`, `itemMovedWhile…` | Đạt |
| AC3 Giảm giá, món đang chờ duyệt, món tặng | `discountsAndPending…` | Đạt |
| AC4 Không rút món đã trả tiền | `paidMoneyKeeps…` | Đạt |
| AC5 Dấu đã in và cảnh báo R1 | `printedMarkFollows…` | Đạt |
| AC6 Hạn mức giảm giá | `splittingDoesNotStretch…` | Đạt |
| AC7, AC8 Gộp bàn có khách, bàn trống | `joiningAnOccupied…`, `aTableThatHasPaid…`, `emptyTableJoins…` | Đạt |
| AC9 Hai bàn gộp vào nhau cùng lúc | `twoTablesJoiningEachOther…` | Đạt |
| AC10, AC11 Tách bàn, đóng bàn | `aTableThatHasPaid…`, `tableClosesOnlyWhen…` | Đạt |
| AC12 Khách quét QR ở bàn gộp | `guestsAtAJoinedTable…` | Đạt |
| AC13 Nhật ký hai đầu, không sửa được | `everyMovedItemIsWritten…` | Đạt |
| AC14 Quyền, cách ly | `othersCannotTouchTheBills` | Đạt |
| AC15 Số câu lệnh sơ đồ bàn | `floorCostsTheSame…` | Đạt |

Thêm một kịch bản trình duyệt ở `e2e/selling.spec.ts`, máy tính và điện thoại: đạt.

## Tìm thấy trong lúc làm
Luật cảnh báo R1 (hủy từ 100.000đ sau tạm tính) vốn đếm theo từng đơn. Có tách bill thì nhân viên chia món ra nhiều bill, hủy mỗi bill một ít là không bị báo. Đã đổi sang cộng mọi bill của bàn.

## Chưa có, chưa thử
- Báo bếp khi bàn được gộp: chỉ tên bàn trên món đổi theo.
- Gộp bàn lớn để nới hạn mức giảm giá rồi tách ra: chưa chặn, chỉ có nhật ký.
- Cách lập hóa đơn cho bill tách ⚖️, hỏi cùng L5.
- Giờ đông thật, nhiều người cùng tách một bàn.

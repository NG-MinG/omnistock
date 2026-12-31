# Phần 3: Bán tại bàn, bếp, hủy món

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [DIN-1](../specs/DIN-1-ban-don-huy-mon.md) · **Kết luận: ĐẠT. Gộp bàn, tách bill ở [phần 9](9-gop-ban-tach-bill.md)**

## Quy trình đã thử
Hai người cùng mở bàn → gọi ba lượt, xen giữa đổi giá và hết món → bếp nấu → xin hủy và duyệt ở từng thời điểm → in tạm tính → chuyển bàn → thu tiền → đóng bàn.

## Tiền của bàn thử, tính tay

| Việc | Cộng, trừ | Tổng |
|---|---:|---:|
| 2 phở × 60.000 + 1 trà sữa (35.000 + cỡ lớn 10.000) | +165.000 | 165.000 |
| 3 bia × 30.000 | +90.000 | 255.000 |
| 1 phở theo giá mới 70.000; hai phở cũ vẫn 60.000 | +70.000 | 325.000 |
| Hủy 1 bia chưa làm, bếp xác nhận | −30.000 | 295.000 |
| Hủy 1 phở đã bưng ra, quản lý duyệt, ghi hao hụt | −60.000 | 235.000 |
| Hủy 1 bia sau khi in tạm tính, quản lý duyệt | −30.000 | **205.000** |

Hệ thống ra đúng từng con số.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/3-ban-tai-ban.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Phục vụ và thu ngân cùng mở Bàn 1 một lúc | [200,200,true] | [200,200,true] | Đạt |
| 2 | Gọi 2 phở 60.000 + 1 trà sữa cỡ lớn 45.000, máy khách tự gửi giá 1đ | 200 | 200 | Đạt |
| 3 | Tổng = 2×60.000 + 45.000 | 165000 | 165000 | Đạt |
| 4 | Mạng chập chờn, gửi lại đúng lượt đó | 165000 | 165000 | Đạt |
| 5 | Dùng lại mã lượt với món khác | 409 | 409 | Đạt |
| 6 | Gọi thêm 3 bia: 165.000 + 90.000 | 255000 | 255000 | Đạt |
| 7 | Quán tăng giá phở lên 70.000: bill cũ | 255000 | 255000 | Đạt |
| 8 | Gọi thêm 1 phở theo giá mới | 325000 | 325000 | Đạt |
| 9 | Lượt có món đã hết: từ chối cả lượt | [409,true,325000] | [409,true,325000] | Đạt |
| 10 | Trà sữa không chọn cỡ | [true,325000] | [true,325000] | Đạt |
| 11 | Bếp gửi món | 403 | 403 | Đạt |
| 12 | Bếp thấy đủ 4 dòng món | 4 | 4 | Đạt |
| 13 | Phục vụ bấm "đang nấu" thay bếp | 403 | 403 | Đạt |
| 14 | Bếp: đang nấu → xong | ["204","204"] | ["204","204"] | Đạt |
| 15 | Phục vụ hoàn tác "Nấu xong" | 403 | 403 | Đạt |
| 16 | Bếp bấm nhầm, hoàn tác (gửi hai lần): món về đang nấu | ["204","204","PREPARING"] | ["204","204","PREPARING"] | Đạt |
| 17 | Nấu xong lại rồi mới tới lệnh hoàn tác cũ: không lùi | ["409 LINE_CHANGED","READY"] | ["409 LINE_CHANGED","READY"] | Đạt |
| 18 | Phục vụ bưng ra | 204 | 204 | Đạt |
| 19 | Hoàn tác món đã bưng ra | 409 LINE_CHANGED | 409 LINE_CHANGED | Đạt |
| 20 | Bếp lùi món đã bưng về đang nấu | 409 | 409 | Đạt |
| 21 | Xin hủy lý do "khác" mà không ghi rõ | 400 | 400 | Đạt |
| 22 | Phục vụ xin bớt 1 trong 3 bia | 204 | 204 | Đạt |
| 23 | Chưa ai duyệt: tổng giữ nguyên | 325000 | 325000 | Đạt |
| 24 | Phục vụ tự duyệt | 403 | 403 | Đạt |
| 25 | Thu ngân duyệt | 403 | 403 | Đạt |
| 26 | Bếp xác nhận chưa nấu | 204 | 204 | Đạt |
| 27 | Trừ đúng 1 bia, không tính hao hụt | [295000,false] | [295000,false] | Đạt |
| 28 | Bấm duyệt lần hai | [204,295000] | [204,295000] | Đạt |
| 29 | Xin bớt 1 phở đã bưng ra: bếp duyệt | 409 NEEDS_MANAGER | 409 NEEDS_MANAGER | Đạt |
| 30 | Quản lý duyệt | 204 | 204 | Đạt |
| 31 | Trừ 60.000 (giá lúc gọi, không phải 70.000), ghi hao hụt | [235000,true] | [235000,true] | Đạt |
| 32 | Quản lý từ chối hủy trà sữa: bill giữ nguyên | 235000 | 235000 | Đạt |
| 33 | Từ chối rồi đổi ý duyệt | 409 | 409 | Đạt |
| 34 | In tạm tính | 200 | 200 | Đạt |
| 35 | Sau khi in, bếp hết quyền duyệt bia chưa làm | 409 NEEDS_MANAGER | 409 NEEDS_MANAGER | Đạt |
| 36 | Quản lý duyệt: còn | 205000 | 205000 | Đạt |
| 37 | Quản lý tự xin tự duyệt | 409 | 409 | Đạt |
| 38 | 20 lần bếp vừa bấm hủy vừa bấm nấu cùng lúc: cả hai cùng thắng / cùng thua | [0,0] | [0,0] | Đạt |
| 39 | Chuyển sang bàn đang có khách | 409 | 409 | Đạt |
| 40 | Bàn mở nhầm, không gọi gì: đóng được, đơn thành đã hủy | [200,"CANCELLED"] | [200,"CANCELLED"] | Đạt |
| 41 | Chuyển sang Bàn 2 vừa trống | 200 | 200 | Đạt |
| 42 | Món và tiền sau khi chuyển | [7,205000] | [7,205000] | Đạt |
| 43 | Đóng bàn khi còn món chưa bưng | 409 | 409 | Đạt |
| 44 | Bưng hết nhưng chưa trả tiền | 409 | 409 | Đạt |
| 45 | Thu đủ 205.000: đóng được, đơn hoàn tất | [200,"COMPLETED"] | [200,"COMPLETED"] | Đạt |
| 46 | Gọi thêm vào đơn đã đóng | 409 | 409 | Đạt |
| 47 | Quán khác đọc đơn này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 48 | Tổng đơn = cộng tay các dòng chưa hủy | 205000 | 205000 | Đạt |
| 49 | Dòng nhật ký sai chuỗi băm | 0 | 0 | Đạt |

49/49 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`DiningIT`) | Kết quả |
|---|---|---|
| AC1 Hai người mở một bàn | `twoPeopleOpeningATableShareOneSession` | Đạt |
| AC2 Gửi lại một lượt | `resendingARound…`, `twoCopiesOfOneRound…` | Đạt |
| AC3 Giá do server, giữ giá lúc gọi | `priceComesFromTheMenuAndIsFrozenInTheLine` | Đạt |
| AC4 Từ chối cả lượt, nêu tên món | `oneUnavailableItemRefusesTheWholeRound…` | Đạt |
| AC5 Tổng đơn với dữ liệu ngẫu nhiên | `totalIsAlwaysTheSumOfLinesNotCancelled` | Đạt |
| AC6 Hủy và nấu cùng lúc | `eitherTheCancelOrTheCookWinsNeverBoth` | Đạt |
| AC7, AC8 Ai duyệt, duyệt hai lần | `whoMayApprove…`, `decidingTwice…`, `requesterCannotApprove…` | Đạt |
| AC9 Chuyển bàn | `movingKeepsEveryItemAndIsLogged` | Đạt |
| AC10 Điều kiện đóng bàn | `sessionClosesOnlyWhenNothingIsLeft` | Đạt |
| AC11 Quán khác, cửa hàng khác | `otherStoresAndTenantsSeeNothing` | Đạt |
| AC13–AC18 Hoàn tác "Nấu xong" (thêm 23/12) | `kitchenUndoesReady…`, `readyCannotBeUndone…`, `undoAndServeAtTheSameTime…` | Đạt, thử thêm 4 bước ở bảng và ở `selling.spec.ts` |
| AC12 Hủy khi đã thu tiền | `PaymentIT.paidItemsAreRefundedBeforeTheyCanBeCancelled` | Đạt, thử tiếp ở phần 5 |

`DiningIT` 20 test và `e2e/selling.spec.ts` 8 kịch bản, không test nào hỏng.

## Ghi chú
Lần chạy đầu ra 43/45. Hai bước bếp duyệt món không thuộc quyền mình: tôi đoán hệ thống trả 403, thực tế là `409 NEEDS_MANAGER`. Đặc tả chỉ đòi bếp không duyệt được, nên tôi sửa kỳ vọng trong kịch bản, không sửa sản phẩm.

## Nghiệp vụ chuẩn có, sản phẩm chưa có
Theo [08, mục 2](../08-nghiep-vu-chuan.md#2-bán-tại-bàn):
1. ~~Gộp bàn, tách bill.~~ Đã có, xem [phần 9](9-gop-ban-tach-bill.md).
2. ~~Phí dịch vụ.~~ Đã có, xem [phần 23](23-phi-dich-vu.md). ~~Phụ thu theo bàn, phòng.~~ Đã có, xem [phần 28](28-phu-thu-ban.md).
3. **In phiếu bếp ra máy in nhiệt, bán khi mất mạng.** Chờ máy POS thật (P0-12). *Mức: cao.*
4. **Duyệt sau khi quá 2 phút không ai trả lời.** Quản lý vắng thì yêu cầu hủy món đã nấu phải chờ. *Mức: vừa, mặc định vốn tắt.*

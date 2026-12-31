# Phần 6: Cảnh báo bất thường, báo tin cho chủ quán

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md) · **Kết luận: đạt đủ 10 tiêu chí; lỗi hiện trùng tên nhân viên đã sửa cùng ngày, chạy lại 23/23**

## Quy trình đã thử
Hủy món nhiều lần nhỏ trước và sau khi in tạm tính → quản lý liên quan và không liên quan cùng mở danh sách → chủ quán kết luận → thu ngân đóng 5 ca, trong đó 3 ca lệch → nhân viên báo tin giấu tên và ký tên.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/6-canh-bao.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Hủy 90.000đ trước khi in tạm tính: không cảnh báo | 0 | 0 | Đạt |
| 2 | In tạm tính rồi hủy 60.000đ: dưới ngưỡng 100.000đ | 0 | 0 | Đạt |
| 3 | In lại rồi hủy thêm 30.000đ: tổng 90.000đ, vẫn dưới | 0 | 0 | Đạt |
| 4 | Hủy thêm 30.000đ: chia nhỏ vẫn bị cộng dồn, một cảnh báo | [1,120000] | [1,120000] | Đạt |
| 5 | Quản lý 1, người đã duyệt các lần hủy: thấy mấy cảnh báo | 0 | 0 | Đạt |
| 6 | Quản lý 1 kết luận "không có vấn đề" cho việc của mình | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 7 | Quản lý 2 không liên quan: thấy mấy cảnh báo | 1 | 1 | Đạt |
| 8 | Thu ngân / phục vụ / bếp xem cảnh báo | [403,403,403] | [403,403,403] | Đạt |
| 9 | Chủ quán kết luận | 204 | 204 | Đạt |
| 10 | Bấm lại y hệt | 204 | 204 | Đạt |
| 11 | Sửa kết luận thành "không có vấn đề" | 409 | 409 | Đạt |
| 12 | Đã kết luận mà lại hủy tiếp: cảnh báo mới | 1 | 1 | Đạt |
| 13 | Ca lệch lần lượt −60.000, −49.000, 0, +50.000, −80.000: số cảnh báo sau từng ca | [0,0,0,0,1] | [0,0,0,0,1] | Đạt |
| 14 | Cảnh báo ghi 3 lần lệch trong 5 ca | [3,5] | [3,5] | Đạt |
| 15 | Phục vụ báo tin giấu tên | 204 | 204 | Đạt |
| 16 | Dùng lại mã tin với nội dung khác | 409 | 409 | Đạt |
| 17 | Chủ quán nhận 2 tin; tin giấu tên không ghi ai gửi | [2,[]] | [2,[]] | Đạt |
| 18 | Cả gói dữ liệu của tin giấu tên có lộ email người gửi không | false | false | Đạt |
| 19 | Tin ký tên thì hiện người gửi (phần trước chữ @) | ["bep-1f7dd2ea"] | ["bep-1f7dd2ea"] | Đạt |
| 20 | Quản lý đọc được mấy tin | [0,0] | [0,0] | Đạt |
| 21 | Phục vụ gửi thêm 10 tin (đã gửi 1): tin thứ 11 trong ngày | [204,409] | [204,409] | Đạt |
| 22 | Hai nhân viên lan@a… và lan@b…: chủ quán thấy mấy tên khác nhau | 2 | 2 (lần đầu: 1) | Đạt sau khi sửa |
| 23 | Chủ quán khác xem / kết luận cảnh báo của quán này | [404,404] | [404,404] | Đạt |

Lần đầu 22/23, sau khi sửa 23/23.

## Lỗi tìm thấy, đã sửa
**Hai nhân viên có thể hiện cùng một tên.** Hệ thống hiện nhân viên bằng phần trước chữ @ của email (`Membership.displayName`). `lan@gmail.com` và `lan@yahoo.com` đều hiện là "lan", không có gì để phân biệt. Cách hiện này dùng ở cảnh báo, ca, phiếu duyệt hủy và hoàn tiền, tức là đúng những chỗ có thể quy trách nhiệm cho một người.
- *Mức: cao.* Chủ quán có thể nghi nhầm người.
- *Dữ liệu bên dưới không sai:* sổ và nhật ký lưu mã người dùng.
- *Hướng sửa:* cho nhập tên nhân viên khi mời; trong lúc chờ, trùng tên thì hiện đủ email. **Đã làm cả hai** (xem [phần 1](1-mo-quan-nhan-su.md)), có test `DiningIT.staffWithTheSameNameAreShownWithTheirFullEmail`, `PeopleIT.peopleWithTheSameNameAreToldApartByEmail`.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`RiskIT`) | Kết quả |
|---|---|---|
| AC1–AC3 Hủy sau tạm tính, chia nhỏ, tái diễn | `cancellingInSmallSteps…` | Đạt |
| AC4 Ba ca lệch trong năm | `theThirdBadShiftInFive…` | Đạt |
| AC5 Người hủy nhiều gấp ba người khác | `onlySomeoneCancellingThreeTimes…` | Đạt, chỉ thử bằng test tự động vì cần trên 60 đơn |
| AC6 Quản lý không tự xử việc của mình | `managersNeitherSeeNorConclude…` | Đạt |
| AC7 Kết luận không sửa được | cùng test trên, bước ở bảng | Đạt |
| AC8, AC9 Báo tin | `tipsReachOnlyTheOwner…` | Đạt |
| AC10 Quyền và cách ly | `staffOtherStoresAndOtherShops…` | Đạt |

`RiskIT` 6 test và một kịch bản ở `e2e/selling.spec.ts`, không test nào hỏng.

## Chưa có, chưa thử
- Luật R4 (hoàn tiền không có hàng về) thử ở [phần 17](17-doi-tra-hang.md).
- Luật R5–R8 (thiết bị POS, tài khoản nhận tiền, hồ sơ khách, hóa đơn): chưa có dữ liệu nguồn.
- Ngưỡng 50.000đ, 100.000đ, 3 lần trung vị là đề xuất, chưa kiểm bằng số liệu quán thật.
- Cảnh báo chỉ thấy khi mở web; chưa gửi qua Zalo hay email.

## Bổ sung: giảm giá sau tạm tính, hao hụt kho (23/12/2026)

Luật R9, R10 trong [RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md). Thêm 6 bước, tổng 29/29 đạt.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 23 | Quản lý duyệt giảm 99.000đ sau khi in: dưới ngưỡng | [] | [] | Đạt |
| 24 | Bỏ khoản đó, duyệt giảm 150.000đ: tính ròng | [150000] | [150000] | Đạt |
| 25 | Quản lý đã duyệt không thấy, quản lý kia thấy | [[],[150000]] | [[],[150000]] | Đạt |
| 26 | Bán 5.000 g, xuất hỏng 500 g (9,1%): chưa cảnh báo | [] | [] | Đạt |
| 27 | Xuất hỏng thêm 125 g: 625 / 5.625 = 11,1% | [["Thịt bò",625,111]] | [["Thịt bò",625,111]] | Đạt |
| 28 | Quản lý duyệt phiếu không thấy cảnh báo đó | 0 | 0 | Đạt |

AC11–AC14 có ba test mới trong `RiskIT` (nay 9 test). Ngưỡng 10% và 50 phần là đề xuất, chưa kiểm bằng số liệu quán thật.

Còn hở: giảm giá trong hạn mức **trước** khi in tạm tính thì R9 không thấy. Hạn mức mặc định của thu ngân là 0%.

## Bổ sung: dừng giờ sớm, trừ cọc nhầm bill (24/12/2026)

Từ 25/12/2026 số tiền ước tính tính theo giá từng khung giờ, xem [phần 55](55-gia-phong-theo-khung-gio.md).

Luật R12, R13 trong [RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md). Thử bằng test tự động trên PostgreSQL thật, chưa có bước trong kịch bản nghiệm thu. R14 (28/12/2026) cũng vậy: `PriceGroupIT`.

| Tiêu chí | Test | Kết quả |
|---|---|---|
| AC15 Đủ 3 lượt từ 30 phút, đúng số tiền ước tính, kết luận xong không nhắc | `TableClockIT.stoppingTheClockLongBefore…` | Đạt |
| AC15 Người dừng nhiều lượt: 3 trên 31 không báo, 4 trên 32 báo | `TableClockIT.aBusyPersonIsJudgedByShare…` | Đạt |
| AC16 Chủ quán, quản lý bị nêu, khách sang bàn không tính giờ | `TableClockIT.ownersAreNotReported…`, `movingToAnUntimedTable…` | Đạt |
| AC17 Chia cọc ra hai bill, gửi lại | `DepositIT.aBookedDepositSpent…` | Đạt |
| AC18 Bill của chính khách đó, kể cả sau khi gộp bàn; cọc không gắn lần đặt | `DepositIT.theBookedGuestsOwnBill…`, `ownersAndDepositsWithout…` | Đạt |

Còn hở:
- Mức 30 phút, 3 lượt, 10% là giả định, chưa kiểm bằng số liệu quán thật.
- Nhân viên mở thẳng bàn mà không chọn khách đặt, rồi cũng không gắn lần đặt vào bàn, thì R13 báo nhầm.
- Đóng bàn trên máy trong khi khách vẫn ngồi thì R12 không thấy. Cọc không gắn lần đặt bàn thì R13 không thấy.

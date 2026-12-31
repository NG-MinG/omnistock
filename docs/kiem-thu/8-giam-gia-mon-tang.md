# Phần 8: Giảm giá, món tặng

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [ORD-7](../specs/ORD-7-giam-gia-mon-tang.md) · **Kết luận: đạt đủ 12 tiêu chí**

## Quy trình đã thử
Thu ngân xin giảm → quản lý duyệt → khách gọi thêm → quản lý tặng món tới đúng hạn mức rồi vượt → chủ quán duyệt → bỏ khoản giảm → in tạm tính rồi giảm tiếp → thu đủ tiền rồi thử giảm khống → đóng bàn, xem "Trong ngày".

## Số tính tay

| Việc | Cách tính | Khách trả |
|---|---|---:|
| 2 phở × 60.000 + 3 bia × 30.000 | | 210.000 |
| Giảm 10% | 210.000 − 21.000 | 189.000 |
| Gọi thêm 1 phở | 270.000 − 27.000 | 243.000 |
| Tặng 1 bia | (270.000 − 30.000) × 90% | 216.000 |
| Tặng thêm 1 bia | (270.000 − 60.000) × 90% | 189.000 |
| Bỏ món tặng thứ hai, rồi bỏ giảm 10% | 270.000 − 30.000 | **240.000** |

Hệ thống ra đúng từng con số.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/7-giam-gia.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Gọi 2 phở 60.000 + 3 bia 30.000 | 210000 | 210000 | Đạt |
| 2 | Phục vụ giảm giá | 403 | 403 | Đạt |
| 3 | Thu ngân xin giảm 10%: chờ duyệt, bill chưa đổi | ["PENDING",210000] | ["PENDING",210000] | Đạt |
| 4 | Thu ngân tự duyệt | 403 | 403 | Đạt |
| 5 | Quản lý duyệt: 210.000 − 21.000 | [204,189000] | [204,189000] | Đạt |
| 6 | Gọi thêm 1 phở, 10% tính lại: 270.000 − 27.000 | 243000 | 243000 | Đạt |
| 7 | Giảm chồng khoản thứ hai | 409 DISCOUNT_EXISTS | 409 DISCOUNT_EXISTS | Đạt |
| 8 | Quản lý tặng 1 trong 3 bia: tổng giảm 54.000/270.000 = đúng 20% | ["APPROVED",216000] | ["APPROVED",216000] | Đạt |
| 9 | Mất mạng, gửi lại đúng lệnh tặng đó | 216000 | 216000 | Đạt |
| 10 | Tặng thêm 1 bia, vượt 20%: phải chờ | PENDING | PENDING | Đạt |
| 11 | Quản lý tự duyệt khoản mình xin | 409 OWN_REQUEST | 409 OWN_REQUEST | Đạt |
| 12 | Còn khoản chờ thì chưa đóng được bàn | 409 DISCOUNT_PENDING | 409 DISCOUNT_PENDING | Đạt |
| 13 | Chủ quán duyệt: (270.000 − 60.000) × 90% | [204,189000] | [204,189000] | Đạt |
| 14 | Bỏ khoản tặng đó: bill tăng lại | 216000 | 216000 | Đạt |
| 15 | Bỏ giảm 10%: 270.000 − 30.000 | 240000 | 240000 | Đạt |
| 16 | Đã in tạm tính: quản lý giảm 1% cũng phải chờ | PENDING | PENDING | Đạt |
| 17 | Chủ quán từ chối: bill giữ nguyên | 240000 | 240000 | Đạt |
| 18 | Khách trả đủ rồi mới giảm khống 40.000 | 409 REFUND_FIRST | 409 REFUND_FIRST | Đạt |
| 19 | Đóng bàn | 200 | 200 | Đạt |
| 20 | Trong ngày: bán được / giảm giá | [240000,30000] | [240000,30000] | Đạt |
| 21 | Giảm giá đơn đã đóng | 409 ORDER_CLOSED | 409 ORDER_CLOSED | Đạt |
| 22 | Quản lý đổi hạn mức | 403 | 403 | Đạt |

22/22 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`DiscountIT`) | Kết quả |
|---|---|---|
| AC1 Tổng đúng công thức ở đơn, sơ đồ bàn, danh sách đơn | `totalAlwaysMatches…`, 40 bước ngẫu nhiên, giá lẻ | Đạt. Trang khách chỉ xem bằng ảnh, chưa có test so số |
| AC2, AC3 Hạn mức, chia nhỏ để né | `withinTheLimit…`, `splittingIntoSmallGifts…` | Đạt |
| AC4, AC5 Sau tạm tính, người duyệt | `afterTheBillIsPrinted…`, `managersApprove…` | Đạt |
| AC6, AC7 Gửi lại, hai người cùng lúc | `resendingGivesOnce…`, `twoPeopleDiscounting…` | Đạt |
| AC8 Không giảm dưới số đã thu | `discountNeverDrops…` | Đạt |
| AC9, AC10 Đơn tặng hết, khoản chờ, đơn đã đóng | `aFullyGiftedOrder…`, `aGiftWaitingForCancel…` | Đạt |
| AC11 Không sửa, xóa bản ghi | `theRecordCannotBeRewritten` | Đạt |
| AC12 Quyền và cách ly | `onlyTheOwnerSetsLimits…` | Đạt |

Thêm một kịch bản trình duyệt ở `e2e/selling.spec.ts`, chạy ở máy tính và điện thoại: đạt.

## Ghi chú
- Lần chạy trình duyệt đầu hỏng cả hai cỡ: quán mẫu tên "Quán Giảm Giá" nên test bấm nhầm nút đổi quán. Đã đổi tên quán mẫu, không sửa sản phẩm.
- Sửa kèm: ô "khoản chờ duyệt" ở "Trong ngày" trước đây chỉ đếm khoản tiền, lệch với số trên menu. Nay hai chỗ dùng chung một số.

## Chưa có, chưa thử
- Phân bổ phần giảm về từng món, cần cho hóa đơn và trả hàng ⚖️.
- So mức giảm giá giữa các nhân viên với nhau. Giảm giá sau khi in tạm tính đã có cảnh báo ([phần 6](6-canh-bao-bao-tin.md)).
- Mức mặc định 0% và 20% chưa hỏi quán thật.

**Đã sửa 23/12/2026:** bàn được tặng hết từng hiện "Chưa có món" trên sơ đồ; nay hiện 0 ₫ và dấu không phải thu (`DiscountIT.aFullyGiftedTableIsNotShownAsEmpty`).

# Phần 5: Thu tiền, ca, hoàn tiền

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [PAY-1](../specs/PAY-1-thu-tien-mat-va-ca.md) · **Kết luận: ĐẠT với tiền mặt; chưa có chuyển khoản và hóa đơn điện tử**

## Quy trình đã thử
Mở ca → thu làm nhiều lần → hai thu ngân cùng thu một đơn → món hỏng, hoàn tiền rồi hủy → thu khác, chi khác, nộp két → đếm mù, đóng ca thiếu 30.000đ → thử sửa số sau khi đóng.

## Két của ca thử, tính tay
Ví dụ khi thu ngân 1 là người thu được khoản 140.000đ (hai người bấm cùng lúc, mỗi lần chạy có thể khác):

| Khoản | Số tiền |
|---|---:|
| Đầu ca | 500.000 |
| Bán: 100.000 + 140.000 + 105.000 | +345.000 |
| Thu khác | +50.000 |
| Chi khác được duyệt (phiếu 20.000 bị từ chối, không tính) | −80.000 |
| Hoàn: 60.000 + 40.000 | −100.000 |
| Nộp két | −300.000 |
| **Phải có** | **415.000** |
| Đếm được | 385.000 |
| **Chênh** | **−30.000** |

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/5-thu-tien-ca.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Thu tiền khi chưa mở ca | 409 | 409 | Đạt |
| 2 | Thu ngân 1 mở ca, đầu ca 500.000 | 200 | 200 | Đạt |
| 3 | Thu ngân 2 mở ca chung ngăn tiền đó | 409 | 409 | Đạt |
| 4 | Phục vụ mở ca | 403 | 403 | Đạt |
| 5 | Phục vụ thu tiền | 403 | 403 | Đạt |
| 6 | Khách trả trước 100.000, đưa tờ 200.000: thối | [200,100000] | [200,100000] | Đạt |
| 7 | Gửi lại do mạng: đã thu | 100000 | 100000 | Đạt |
| 8 | Cùng mã lần thu, khác số tiền | 409 | 409 | Đạt |
| 9 | Thu quá số còn thiếu (còn 140.000) | 409 | 409 | Đạt |
| 10 | Khách đưa thiếu | true | true | Đạt |
| 11 | Hai thu ngân cùng thu 140.000 một lúc | [200,409] | [200,409] | Đạt |
| 12 | Đơn A: đã thu / còn thiếu | [240000,0] | [240000,0] | Đạt |
| 13 | Phở của đơn B hỏng, đơn đã trả đủ: hủy món trước khi hoàn tiền | 409 | 409 | Đạt |
| 14 | Xin hoàn 200.000 trên lần thu 105.000 | 409 | 409 | Đạt |
| 15 | Thu ngân xin hoàn 60.000 | 204 | 204 | Đạt |
| 16 | Thu ngân tự duyệt | 403 | 403 | Đạt |
| 17 | Quản lý duyệt | 204 | 204 | Đạt |
| 18 | Hủy phở được rồi. Đơn B: tổng / đã thu / đã hoàn / còn thiếu | [45000,105000,60000,0] | [45000,105000,60000,0] | Đạt |
| 19 | Xin hoàn 40.000 hai lần khi chỉ còn hoàn được 45.000: lần hai bị từ chối ngay | ["204","409 REFUND_TOO_LARGE"] | ["204","409 REFUND_TOO_LARGE"] | Đạt |
| 20 | Tổng đã hoàn của đơn B: 60.000 + 40.000 | 100000 | 100000 | Đạt |
| 21 | Thu ngân tự duyệt phiếu chi | 403 | 403 | Đạt |
| 22 | Quản lý duyệt 3 phiếu, từ chối phiếu chi 20.000 | 204 | 204 | Đạt |
| 23 | Ca đang mở: máy không để lộ số phải có | [false,false] | [false,false] | Đạt |
| 24 | "Trong ngày" của quản lý cũng không lộ tiền của ca đang mở | false | false | Đạt |
| 25 | Thu ngân 2 đóng ca của thu ngân 1 | true | true | Đạt |
| 26 | Đếm két thiếu 30.000: phải có / đếm được / chênh | [415000,385000,-30000] | [415000,385000,-30000] | Đạt |
| 27 | Bán / thu khác / chi khác / hoàn / nộp két | [345000,50000,80000,100000,300000] | [345000,50000,80000,100000,300000] | Đạt |
| 28 | Bấm đóng ca lần nữa cùng số đếm | -30000 | -30000 | Đạt |
| 29 | Sửa số đếm cho khớp | 409 | 409 | Đạt |
| 30 | Thu tiền sau khi đóng ca | 409 | 409 | Đạt |
| 31 | Quản lý tự duyệt phiếu chi của mình | 409 | 409 | Đạt |
| 32 | Chủ quán duyệt giúp | 204 | 204 | Đạt |
| 33 | Quán chỉ có một chủ: tự duyệt được | 204 | 204 | Đạt |
| 34 | Quán khác thu tiền vào đơn này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 35 | Đóng bàn A: còn thiếu 0đ | 200 | 200 | Đạt |
| 36 | Đóng bàn B: còn thiếu 40000đ | 409 | 409 | Đạt |
| 37 | Sửa số tiền đã thu thẳng trong database bằng tài khoản ứng dụng: bị chặn | true | true | Đạt |
| 38 | Xóa lần thu thẳng trong database bằng tài khoản ứng dụng: bị chặn | true | true | Đạt |
| 39 | Quán khác xem ngày bán | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |

39/39 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`PaymentIT`) | Kết quả |
|---|---|---|
| AC1 Gửi lại thì thu một lần | `resendingAPaymentTakesMoneyOnce` | Đạt |
| AC2 Hai người cùng thu | `twoPeopleCannotBothCollect…` | Đạt |
| AC3 Phải có ca của chính mình | `collectingNeedsYourOwnOpenShift…` | Đạt |
| AC4 Công thức số phải có | `expectedCashFollowsTheFormula…` | Đạt |
| AC5 Đếm mù | cùng test trên | Đạt |
| AC6 Đóng ca hai lần | cùng test trên, bước ở bảng | Đạt |
| AC7 Không tự duyệt | `requesterNeedsSomeoneElse…` | Đạt |
| AC8 Hoàn không quá số đã thu | `refundsNeverExceedWhatWasPaid` | Đạt |
| AC9 Đóng bàn khi đủ tiền | `tableClosesOncePaidInFull` | Đạt |
| AC10 Không sửa, xóa giao dịch | `ledgerCannotBeRewritten` | Đạt |
| AC11 Quyền và cách ly | `rolesStoresAndTenantsAreEnforced` | Đạt |

`PaymentIT` 13 test và phần thu tiền trong `e2e/selling.spec.ts`, không test nào hỏng.

## Nghiệp vụ chuẩn có, sản phẩm chưa có
Theo [08, mục 3 và 4](../08-nghiep-vu-chuan.md#3-tính-tiền):
1. **Chuyển khoản, QR ngân hàng.** Chưa ghi nhận được, và cố ý không có nút "đã nhận" vì đó là lối gian lận. Quán nhận chuyển khoản thì hiện **không đóng được bill bằng khoản đó**. Chờ chọn nhà cung cấp (P0-13). *Mức: rất cao, chặn việc dùng thật.*
2. **Hóa đơn điện tử, thuế, voucher.** Giảm giá ([phần 8](8-giam-gia-mon-tang.md)) và phí dịch vụ ([phần 23](23-phi-dich-vu.md)) đã có; ví dụ 141.750đ trong tài liệu chuẩn tính đúng. *Mức: rất cao với hóa đơn (P0-14).*
3. **Khách nợ, tiền cọc, làm tròn tiền mặt, chốt ngày.** *Mức: vừa.*

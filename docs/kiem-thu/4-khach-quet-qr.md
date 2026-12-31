# Phần 4: Khách quét QR gọi món

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [DIN-2](../specs/DIN-2-khach-quet-qr-goi-mon.md) · **Kết luận: ĐẠT trên máy dev, chưa thử ở quán thật**

## Quy trình đã thử
Hai khách An và Bình ngồi Bàn 1, mỗi người một điện thoại. An gọi món, nhân viên xác nhận, An gọi tiếp thẳng xuống bếp, xin tính tiền, chuyển bàn, trả tiền rồi về. Xen giữa là khách tự sửa giá, gọi bất thường, dùng mã giả và gửi dồn dập.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/4-khach-quet-qr.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | An quét mã Bàn 1, không cần đăng nhập | [200,"Bàn 1",false] | [200,"Bàn 1",false] | Đạt |
| 2 | An thấy thực đơn, không thấy giá chung nội bộ | [3,false] | [3,false] | Đạt |
| 3 | An gọi 2 phở, tự gửi giá 1đ: lượt chờ | [200,"WAITING",120000] | [200,"WAITING",120000] | Đạt |
| 4 | Bếp chưa thấy gì, bàn chưa mở | [0,null] | [0,null] | Đạt |
| 5 | Gửi lại do mạng: vẫn một lượt chờ | 1 | 1 | Đạt |
| 6 | Cùng mã lượt, khác món | 409 | 409 | Đạt |
| 7 | An gửi thêm lượt khi lượt đầu còn chờ | 409 | 409 | Đạt |
| 8 | Bếp xác nhận lượt của khách | 403 | 403 | Đạt |
| 9 | Phục vụ và quản lý cùng bấm xác nhận | [[204,204],1] | [[204,204],1] | Đạt |
| 10 | Bàn tự mở, tổng | 120000 | 120000 | Đạt |
| 11 | Đã xác nhận rồi mới từ chối | 409 | 409 | Đạt |
| 12 | An gọi tiếp 2 bia: thẳng xuống bếp | ["ACCEPTED",2,180000] | ["ACCEPTED",2,180000] | Đạt |
| 13 | Bình cùng bàn gọi lần đầu: vẫn phải chờ | WAITING | WAITING | Đạt |
| 14 | Bình chưa được xác nhận thì không thấy món, tiền của bàn | false | false | Đạt |
| 15 | Nhân viên từ chối: Bình thấy | REJECTED | REJECTED | Đạt |
| 16 | An gọi 11 bia một lần (quá 10): chờ, không bị từ chối | WAITING | WAITING | Đạt |
| 17 | Lượt 1.050.000đ (quá 1 triệu): chờ | ["WAITING",1050000] | ["WAITING",1050000] | Đạt |
| 18 | Khách bấm xin tính tiền | 200 | 200 | Đạt |
| 19 | Bấm hai lần: nhân viên thấy một lời gọi | 1 | 1 | Đạt |
| 20 | Sau khi in tạm tính, An gọi thêm: phải chờ | WAITING | WAITING | Đạt |
| 21 | Bia hết trong lúc chờ: xác nhận bị từ chối, nêu tên món | [409,true] | [409,true] | Đạt |
| 22 | Chuyển sang Bàn 3: điện thoại An vẫn theo đúng đơn | ["Bàn 3",true,180000] | ["Bàn 3",true,180000] | Đạt |
| 23 | Gọi nhân viên ở bàn chưa mở | 409 | 409 | Đạt |
| 24 | Quản lý đổi mã Bàn 2: mã cũ / mã mới | [404,200] | [404,200] | Đạt |
| 25 | Mã giả và mã đã đổi trả lời giống hệt nhau | true | true | Đạt |
| 26 | Dùng mã bàn để đọc danh sách đơn của nhân viên | 401 | 401 | Đạt |
| 27 | Phục vụ đổi mã QR | 403 | 403 | Đạt |
| 28 | Đóng bàn: điện thoại An mất quyền, không thấy đơn cũ | [false,false] | [false,false] | Đạt |
| 29 | An gọi tiếp sau khi về: lại phải chờ như khách mới | WAITING | WAITING | Đạt |

29/29 đạt.

**Gửi dồn dập**, chạy riêng với mức giới hạn thật (`4b-gui-don-dap.ts`):

| Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|
| Gửi 400 lần trong một phút vào Bàn 1, mỗi lần một khóa máy khác: qua / bị chặn 429 | 300 / 100 | 300 / 100 | Đạt |
| Ngay lúc đó, khách ở Bàn 2 và nhân viên | 200, 200 | 200, 200 | Đạt |

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`GuestOrderingIT`) | Kết quả |
|---|---|---|
| AC1 Lượt đầu chờ, xác nhận mới xuống bếp | `firstRoundWaitsForStaff…` | Đạt |
| AC2 Máy đã xác nhận gọi thẳng, máy khác chờ | `confirmedPhoneOrdersDirectly…` | Đạt |
| AC3 Gọi bất thường thì chờ | `unusualRoundsWait…`, `afterTheBillIsPrinted…` | Đạt |
| AC4 Gửi lại không trùng | `resendingIsHarmless…`, `twoCopiesArrivingTogether…` | Đạt |
| AC5 Hai nhân viên cùng xác nhận | `twoStaffApprovingTogether…` | Đạt |
| AC6 Máy chưa xác nhận không thấy bill | `confirmedPhoneOrdersDirectly…` | Đạt |
| AC7 Đóng bàn thì mất quyền | `closingTheTableEndsEveryPhone…` | Đạt |
| AC8 Chuyển bàn | `confirmedPhoneFollowsItsGroup…` | Đạt |
| AC9 Đổi mã, mã sai trả lời như nhau | `replacingACode…`, `everyBadCode…` | Đạt |
| AC10 Hết món trong lúc chờ | `itemSoldOutWhileWaiting…` | Đạt |
| AC11 Mã bàn không mở thêm gì | `theCodeOpensNothingBeyondItsTable` | Đạt |
| AC12 Gửi dồn thì bị chặn, quán vẫn chạy | `RequestLimitIT.guestsAreHeld…` | Đạt |
| AC13 Đúng người mới được xác nhận | `onlyTheRightStaffOfThisStoreDecide` | Đạt |

`GuestOrderingIT` 19 test và `e2e/guest.spec.ts` 4 kịch bản, không test nào hỏng. Mức "5 lượt trong 10 phút" ở AC3 chỉ được thử trong `GuestOrderingIT`, không nằm trong bảng trên.

## Ghi chú
Hai lần đầu, bước gửi dồn dập báo hỏng: 150 rồi 700 lần đều không bị chặn. Nguyên nhân là cấu hình ở máy dev (`application-local.yml`) nới mọi mức lên 100.000 để test trình duyệt chạy được. Tôi chạy thêm một bản API với mức thật và thử lại ở đó. Máy chủ không dùng cấu hình local nên giữ mức thật; khi dựng staging cần chạy lại bước này để xác nhận.

## Cần thử ở quán thật trước khi in QR hàng loạt
1. **Các mức giới hạn** (10 phần một món, 1.000.000đ một lượt, 5 lượt trong 10 phút) là số đề xuất, chưa kiểm với quán nào. Bàn tiệc dễ vượt mức và bắt nhân viên xác nhận liên tục.
2. **Tên miền trang gọi món phải chốt trước**, vì QR đã in thì không đổi được địa chỉ.
3. **Quét bằng điện thoại thật**, nhiều đời máy, wifi quán yếu. Mới thử trên trình duyệt giả lập.
4. Khách chưa tự trả tiền được từ điện thoại; phải chờ chuyển khoản (PAY-2).

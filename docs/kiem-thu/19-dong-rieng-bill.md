# Phần 19: Đóng riêng từng bill

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [DIN-1 phần 2, quy tắc 13–19](../specs/DIN-1-gop-ban-tach-bill.md) · **Kết luận: đạt, mức Đỏ, chưa có người review mã nguồn**

## Quy trình đã thử
Bàn có ba bill → khách bill 2 trả và về trước → khách bill chính về tiếp → người ở lại gọi thêm, chuyển bàn, gộp với bàn khác → bill cuối của bàn chính đóng, bàn kia tách ra và ở lại → hai người cùng đóng hai bill cuối → đối chiếu số trong ngày với số tính tay.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/17-dong-rieng-bill.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Ba bill: 180.000, 60.000, 90.000 | [180000,60000,90000] | [180000,60000,90000] | Đạt |
| 2 | Đóng bill 2 khi món chưa ra | 409 NOT_ALL_SERVED | 409 NOT_ALL_SERVED | Đạt |
| 3 | Món ra rồi, chưa trả tiền | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 4 | Bếp đóng bill | 403 | 403 | Đạt |
| 5 | Thu đủ thì đóng được (bấm hai lần): bàn vẫn mở, còn 270.000 | ["COMPLETED",null,270000,2] | ["COMPLETED",null,270000,2] | Đạt |
| 6 | Gọi thêm vào bill đã đóng | 409 ORDER_CLOSED | 409 ORDER_CLOSED | Đạt |
| 7 | Đóng bill chính trước: bàn chuyển sang bill 3 | [true,["Bàn 1","Bàn 1, bill 2"]] | [true,["Bàn 1","Bàn 1, bill 2"]] | Đạt |
| 8 | Bill 3 giảm thêm 9.000: cộng bill đã đóng là 69.000, vượt | PENDING | PENDING | Đạt |
| 9 | Gọi thêm 1 phở rồi sang Bàn 3: bill mở đi theo, bill đã đóng giữ tên cũ | ["Bàn 3, bill 3",150000,"Bàn 1"] | ["Bàn 3, bill 3",150000,"Bàn 1"] | Đạt |
| 10 | Khách Bàn 3 trả hết, Bàn 2 còn | [null,60000] | [null,60000] | Đạt |
| 11 | Tách Bàn 2 ra: Bàn 3 trống luôn, Bàn 2 giữ bill | [null,60000] | [null,60000] | Đạt |
| 12 | Hai người cùng đóng hai bill cuối: bàn đóng theo | ["200","200",null] | ["200","200",null] | Đạt |
| 13 | Trong ngày: 120 + 60 + 150 + 30 + 30 = 390.000, giảm 60.000, 5 đơn | [390000,60000,5,0] | [390000,60000,5,0] | Đạt |
| 14 | Quán khác đóng bill của quán này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |

14/14 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`TableBillsIT`) | Kết quả |
|---|---|---|
| AC16 Đóng một bill, gửi lại, các lý do từ chối | `oneBillCloses…` | Đạt |
| AC17 Đóng bill chính trước, bàn vẫn chạy | `theTableWorksOn…`, `aTableWithAClosedMainBill…` | Đạt |
| AC18 Đóng cùng lúc, gọi món đúng lúc đóng | `twoPeopleClosing…`, `anItemSentWhile…` | Đạt |
| AC19, AC20 Hạn mức giảm giá, cảnh báo R1 | `closingABillRenews…` | Đạt |
| AC21 Bàn chính trả xong, bàn gộp ở lại | `aTableThatPaidIsFreed…` | Đạt |
| AC22 Khách đã về gọi món qua QR | `guestsWhoLeft…`, `anItemAtAJoinedTable…` | Đạt |
| AC23 Quyền, cách ly | `othersCannotTouch…`, `oneBillCloses…` | Đạt |

Trình duyệt: `e2e/selling.spec.ts`, thêm một kịch bản trên máy tính và điện thoại, đạt.

## Rủi ro tìm ra khi thiết kế, đã chặn
- Hạn mức giảm giá trước đây chỉ tính bill đang mở. Có đóng riêng thì dồn giảm giá vào một bill, đóng nó, là được hạn mức mới. Nay tính cả bill đã đóng.
- Điện thoại của khách đã về vẫn gọi thẳng món vào bill của người ở lại. Nay bàn có bill đã đóng thì mọi lượt khách gọi phải chờ nhân viên.
- Bàn chính trả xong mà bàn gộp còn ngồi thì bàn chính không trả được. Nay tách bàn kia ra là bàn chính trống.

## Giới hạn cần biết
- Bill đã đóng không mở lại. Khách quay lại gọi thêm thì món vào bill còn mở, muốn riêng thì tách bill.
- Bàn có bill đã đóng rồi gộp vào bàn khác: bill đã đóng không còn tính vào hạn mức và cảnh báo của nhóm mới. Chưa chặn, có nhật ký gộp bàn.
- Đổi tên bàn trong phần sắp xếp khi khách đang ngồi và bill chính đã đóng, rồi mới chuyển bàn: các bill còn mở giữ tên cũ.
- Hóa đơn cho từng bill ⚖️: **chưa xác minh**, hỏi cùng L5.

# Phần 17: Đổi, trả hàng

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [ORD-6](../specs/ORD-6-doi-tra-hang.md) · **Kết luận: đạt, chưa có người review mã nguồn, chưa hỏi kế toán về hóa đơn khi trả hàng (L4)**

## Quy trình đã thử
Bán đơn có giảm giá → trả từng lon với ba tình trạng → đổi áo M lấy L, khách bù → đổi lấy hàng rẻ hơn, trả lại khách → đổi rồi bị từ chối → hoàn tay không có hàng tới ngưỡng cảnh báo → đóng ca, đối chiếu két với số tính tay.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/15-doi-tra.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Giảm 7.000 chia về từng món, cộng lại đủ 188.000 | [144615,43385] | [144615,43385] | Đạt |
| 2 | Sau khi bán: kho âm 3 lon, 1 áo M | [-3,-1,0] | [-3,-1,0] | Đạt |
| 3 | Trả đơn chưa đóng | 409 NOT_RETURNABLE | 409 NOT_RETURNABLE | Đạt |
| 4 | Phục vụ, thủ kho lập phiếu | ["403","403"] | ["403","403"] | Đạt |
| 5 | Máy bán gửi số hoàn sai 1 đồng | 409 RETURN_CHANGED | 409 RETURN_CHANGED | Đạt |
| 6 | Trả 1/3 lon (gửi đúp): một phiếu, kho chưa đổi, đơn chưa hoàn | [1,[-3,-1,0],0] | [1,[-3,-1,0],0] | Đạt |
| 7 | Cùng mã phiếu, khác nội dung | 409 RETURN_REUSED | 409 RETURN_REUSED | Đạt |
| 8 | Thu ngân tự duyệt | 403 | 403 | Đạt |
| 9 | Quản lý duyệt (gửi đúp): hoàn 14.461 một lần, 1 lon về kho | [14461,[-2,-1,0]] | [14461,[-2,-1,0]] | Đạt |
| 10 | Quản lý chưa mở ca lập phiếu: không có tiền để hoàn | 409 NO_OPEN_SHIFT | 409 NO_OPEN_SHIFT | Đạt |
| 11 | Lon thứ hai bị hỏng: hoàn 14.462, tồn không tăng | [-2,-1,0] | [-2,-1,0] | Đạt |
| 12 | Hai máy cùng trả lon cuối: một phiếu được | ["204","409"] | ["204","409"] | Đạt |
| 13 | Trả hết 3 lon: tổng hoàn đúng 43.385, không nhận lại thì kho không đổi | [43385,[-2,-1,0]] | [43385,[-2,-1,0]] | Đạt |
| 14 | Trả lon thứ tư | 409 RETURN_TOO_MANY | 409 RETURN_TOO_MANY | Đạt |
| 15 | Đổi M lấy L, chờ duyệt: chưa thu, chưa giao được đơn mới | [true,"409 RETURN_PENDING","409 RETURN_PENDING"] | [true,"409 RETURN_PENDING","409 RETURN_PENDING"] | Đạt |
| 16 | Duyệt: khách bù đúng 15.385 | 15385 | 15385 | Đạt |
| 17 | Chưa bù đủ thì chưa giao | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 18 | Bù đủ, giao: đơn mới xong, áo M về kho, áo L ra kho | ["COMPLETED",[-2,0,-1]] | ["COMPLETED",[-2,0,-1]] | Đạt |
| 19 | Đổi lấy hàng rẻ hơn: trả khách 130.000, đơn mới không còn nợ | [130000,0] | [130000,0] | Đạt |
| 20 | Kho sau khi đổi | [-4,0,-1] | [-4,0,-1] | Đạt |
| 21 | Đổi sang món phải nấu | 409 NEEDS_KITCHEN | 409 NEEDS_KITCHEN | Đạt |
| 22 | Từ chối: đơn đổi tự hủy, kho và tiền như cũ | ["CANCELLED",[-29,0,-1],0] | ["CANCELLED",[-29,0,-1],0] | Đạt |
| 23 | Bị từ chối vẫn lập lại được; trả thùng thì về 24 lon | [-5,0,-1] | [-5,0,-1] | Đạt |
| 24 | Hoàn 99.999 không có hàng: chưa báo | [] | [] | Đạt |
| 25 | Cộng dồn đủ 100.000: chủ quán nhận cảnh báo | [100000] | [100000] | Đạt |
| 26 | Trả thùng sau khi đã hoàn 100.000: đòi hoàn đủ 330.000 | 409 RETURN_CHANGED | 409 RETURN_CHANGED | Đạt |
| 27 | Chỉ hoàn phần còn giữ 230.000 | [330000,0] | [330000,0] | Đạt |
| 28 | Trả hàng có hàng về thì không báo thêm | [100000] | [100000] | Đạt |
| 29 | Báo cáo hôm nay: bán 1.213.000, hoàn 1.008.000 | [1213000,1008000] | [1213000,1008000] | Đạt |
| 30 | Đóng ca đếm được 705.000: khớp | [705000,0] | [705000,0] | Đạt |
| 31 | Quán khác xem đơn, duyệt phiếu | ["404","404"] | ["404","404"] | Đạt |

31/31 đạt.

## Trình duyệt
`e2e/returns.spec.ts`, 3 kịch bản trên máy tính và điện thoại, đạt: quét hàng trả, sửa số lượng quá mức, bấm gửi hai lần liền, chủ tự duyệt; thu ngân lập phiếu đổi, chủ quán duyệt ở máy khác, thu tiền bù, giao hàng, mở lại đơn gốc; từ chối thì đơn đổi hủy và lập lại được.

Test tự động: `ReturnIT` 20 test, `PaidSharesTest` 3 test với nhiều bộ giá lẻ ngẫu nhiên, 3 test cho phần tính tiền ở web.

Lỗi tìm ra khi thử, đã sửa:
- Báo cáo cũ trừ tiền hoàn vào **ngày bán**, và trừ cả khoản thu nhầm đã hoàn trước khi đóng đơn. Nay trừ vào ngày duyệt hoàn. Vì vậy số "Hoàn tiền" của các ngày trước có thể đổi **một lần** khi nâng cấp.
- Hai người duyệt cùng một phiếu cùng lúc có thể đọc phải bản cũ. Nay khóa đơn trước rồi mới đọc.
- Bấm giao đơn đổi khi phiếu còn chờ duyệt thì báo "chưa thu đủ tiền", dễ hiểu nhầm. Nay báo đang chờ duyệt.
- Thẻ duyệt tràn ngang trên điện thoại khi tên hàng dài.

## Giới hạn cần biết
- Thu ngân và người duyệt cùng nhau ghi "bán lại được" mà không có hàng: phần mềm không thấy ngay, kiểm kê mới lộ.
- Người lập phiếu đóng ca trước khi được duyệt thì phải từ chối rồi lập lại.
- Hàng hỏng ghi hao hụt ngay, chưa có kho hỏng riêng để trả nhà cung cấp.

## Chưa có, chưa thử
- Trả hàng không có đơn gốc; hoàn bằng chuyển khoản; hóa đơn khi trả hàng ⚖️; trả hàng của sàn.
- Máy quét thật, quán thật.

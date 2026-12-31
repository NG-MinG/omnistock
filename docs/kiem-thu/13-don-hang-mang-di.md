# Phần 13: Đơn hàng, số đơn, bán mang đi

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [ORD-1](../specs/ORD-1-don-mang-di-va-so-don.md) · **Kết luận: đạt, chưa có người review mã nguồn**

## Quy trình đã thử
Phục vụ bán mang đi → gửi lại do mạng → hai người bán cùng lúc → thu một phần rồi thu đủ → bếp nấu → hai người cùng bấm giao → một đơn bị hủy → chủ quán xem số trong ngày.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/11-mang-di.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Phục vụ bán mang đi 2 phở + 1 bia cho Lan | ["200","Mang đi 1 – Lan",150000] | ["200","Mang đi 1 – Lan",150000] | Đạt |
| 2 | Mạng chập chờn, gửi lại: vẫn một đơn, vẫn 150.000 | [1,150000] | [1,150000] | Đạt |
| 3 | Dùng lại mã đơn với tên khách khác | 409 ORDER_REUSED | 409 ORDER_REUSED | Đạt |
| 4 | Bàn 1 lấy số 2, hai người bán cùng lúc lấy số 3 và 4 | [1,2,3,4] | [1,2,3,4] | Đạt |
| 5 | Bán món đã hết | 409 | 409 | Đạt |
| 6 | Đơn bị từ chối không làm mất số | 5 | 5 | Đạt |
| 7 | Giao khi chưa thu tiền | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 8 | Lách bằng cách giao từng món | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 9 | Mới thu 100.000 / 150.000 | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 10 | Bếp xong 2 phở: đơn hiện 2 phần chờ giao | 2 | 2 | Đạt |
| 11 | Hai người cùng bấm giao | [200,200,"COMPLETED"] | [200,200,"COMPLETED"] | Đạt |
| 12 | Bếp giao hàng | 403 | 403 | Đạt |
| 13 | Giao đơn tại bàn bằng đường này | 409 AT_TABLE | 409 AT_TABLE | Đạt |
| 14 | Khách bỏ đơn, quản lý duyệt hủy: thành đơn hủy, giữ số 5 | ["CANCELLED",5] | ["CANCELLED",5] | Đạt |
| 15 | Phục vụ xem đơn theo ngày | 403 | 403 | Đạt |
| 16 | Trong ngày: 1 đơn xong, bán 150.000 | [1,150000] | [1,150000] | Đạt |
| 17 | Database: dãy số không lỗ, không trùng | 5/5/1 | 5/5/1 | Đạt |

17/17 đạt.

## Trình duyệt
`e2e/orders.spec.ts`, máy tính và điện thoại, đạt: bấm đúp nút gửi không tạo hai đơn; chưa thu thì không có nút giao; giao xong đơn rời danh sách; tìm theo số, lọc theo loại; phục vụ không thấy nút thu tiền và mục "Theo ngày".

Test tự động: `TakeawayIT` (9 test), gồm quán khác, thiếu quyền, gửi lại, tranh nhau lấy số và số câu lệnh khi danh sách dài.

## Chưa có, chưa thử
- Phiếu có số đơn đưa cho khách, màn gọi số: chưa có.
- Khách tự đặt mang đi từ xa, giao hàng: chưa có.
- Thử ở quán lúc đông.

# 50. Tính tiền phòng, bàn theo giờ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [DIN-5](../specs/DIN-5-tinh-gio.md) · **Cách dùng:** [hướng dẫn 5, mục 11](../huong-dan/5-thu-tien-ca.md#11-tính-tiền-phòng-bàn-theo-giờ) · **Kết luận: đạt 12 tiêu chí, chờ người review và kế toán**

## Quy trình
Đặt giá giờ → mở bàn, đồng hồ tự chạy → dừng giờ, tiền vào bill → thu tiền → đóng bàn.

## Đã thử

| Việc | Kết quả |
|---|---|
| 120.000đ/giờ, làm tròn 15 phút, ngồi 95 phút | Tính 105 phút, 210.000đ |
| Thêm món 100.000đ, phí dịch vụ 5% | Khách trả 315.000đ, phí không tính trên tiền giờ |
| Đóng bàn khi đồng hồ còn chạy | Bị từ chối |
| Dừng ở phút thứ 4 · phút thứ 6, làm tròn 60 phút | Không thu · tính 60 phút |
| Sửa giá bàn lúc đang có khách | Lượt đó giữ giá cũ |
| Chuyển bàn khác giá, cùng giá, sang bàn không tính giờ | Chốt đoạn cũ theo đúng số phút, chạy tiếp, chỉ còn tiền đoạn cũ |
| Gộp bàn rồi tách ra | Mỗi bàn một đồng hồ, tiền ở lại đúng bill |
| Hai người cùng bấm dừng | Tính một lần |
| Chạy tiếp khi chưa thu, khi đã thu | Tính liền từ đầu, tính lượt mới |
| Sửa số phút | Thu ngân, phục vụ bị từ chối; quản lý phải ghi lý do, có nhật ký; đã thu thì phải hoàn trước |
| Chơi bida không gọi món | Thu được, đơn hoàn tất, có trong báo cáo |
| Quán khác, cửa hàng khác | Không thấy |
| Hết hạn gói cước | Vẫn dừng giờ, thu tiền, đóng bàn |
| Khách quét QR | Thấy giá giờ trước khi gọi món |

Kết quả: `TableClockIT` 12/12, thêm 1 ca ở `GuestOrderingIT`, `e2e/table-clock.spec.ts` 4/4 ở hai cỡ màn.

**Lỗi thấy khi thử, đã sửa:** bàn chỉ có tiền giờ, không gọi món thì không hiện bill nên không thu được; nút "Trả bàn trống" hiện dù đồng hồ đã chạy hai giờ; tên phòng dài bị ép trên điện thoại.

## Chưa làm
- Giá theo số người; gói giờ trả trước. Giá theo khung giờ, ngày lễ làm ở [phần 55](55-gia-phong-theo-khung-gio.md).
- 5 phút đầu không thu và cách tính khi chuyển bàn là giả định, chưa hỏi quán thật.
- Thuế suất của tiền thuê phòng, bida: chờ kế toán (L5).

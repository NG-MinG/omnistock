# 51. Thiết lập theo quán, theo cửa hàng

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-9](../specs/TEN-9-cau-hinh.md), [DIN-1](../specs/DIN-1-ban-don-huy-mon.md) · **Cách dùng:** [hướng dẫn 23](../huong-dan/23-thiet-lap.md) · **Kết luận: đạt 12 tiêu chí, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Chủ quán đặt mức chung → đặt riêng cho cửa hàng nếu khác → máy áp cho việc xảy ra từ lúc lưu → nhật ký ghi ai đổi, từ bao nhiêu thành bao nhiêu.

## Đã thử

| Việc | Kết quả |
|---|---|
| Mức chung, mức riêng, bỏ mức riêng, bỏ cả hai | Theo đúng thứ tự riêng, chung, mặc định |
| Mặc định của 83 mức | Đều nằm trong giới hạn của nó |
| Gửi lại cùng phiếu | Không ghi thêm |
| Một mức ngoài giới hạn trong phiếu nhiều mức | Từ chối cả phiếu |
| Quản lý, thu ngân đổi mức | Bị từ chối; quản lý không thấy ngưỡng cảnh báo |
| Quán khác | Không đọc, không ghi được |
| Đổi giờ chốt 04:00 thành 06:00, việc lúc 05:00 | Việc sau đó thuộc hôm trước, dòng cũ giữ ngày cũ |
| Tắt "phải ghi đã mang ra" | Đóng bàn tự ghi, vẫn phải thu đủ |
| Tắt khách gọi món qua QR | Khách chỉ xem được thực đơn và bill |
| Nâng ngưỡng, tắt một loại cảnh báo | Không báo dưới ngưỡng, không báo loại đã tắt |
| Hủy trước khi chưa bật, chưa hết giờ chờ, quá tiền, quá số lần, đã in tạm tính | Đều bị từ chối, bill không đổi |
| Hủy trước rồi quản lý không đồng ý | Món vẫn ngoài bill, tiền hiện ở Trong ngày |
| Chi 50.000đ trong mức · quá mức mỗi khoản · quá tổng của ca · trả nhà cung cấp | Có hiệu lực ngay · ba trường hợp sau chờ duyệt |
| Tắt quyền duyệt hủy của bếp | Bếp bị từ chối, quản lý duyệt được |
| Tắt quyền đổi giá của quản lý | Bị từ chối ở giá món, món mới, giá cửa hàng, giá kênh, giá tùy chọn, biến thể; sửa tên vẫn được |
| Tập huấn | Chép cả thiết lập |

Kết quả: `SettingIT` 8/8; ca mới ở `DiningIT`, `PaymentIT`, `MenuIT`, `GoodsIT`, `RiskIT`, `GuestOrderingIT`, `TrainingIT` đều đạt; `e2e/settings.spec.ts` 6 ca ở hai cỡ màn.

**Lỗi thấy khi thử, đã sửa:**
- Hết giờ chờ mà nút "Hủy trước, duyệt sau" không hiện tới khi tải lại trang.
- Cùng nguyên nhân: khi không có món mới, số phút chờ ở **Bếp**, giờ ngồi ở **Bàn**, đồng hồ tính giờ và "Đã chờ" của đơn web đứng yên. Giờ chạy tiếp mỗi 10 giây.

## Chưa làm
- Quyền theo vai trò tự định nghĩa: đã làm ở [phần 67](67-vai-tro-rieng.md).
- Mức mặc định của cảnh báo và khoản chi nhỏ là giả định, chưa hỏi quán thật.

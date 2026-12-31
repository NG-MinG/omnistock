# 87. Tách thành phần mềm chỉ bán lẻ, bán đa kênh

31/12/2026, máy dev, database mới. Quyết định: [ADR-0015](../adr/0015-chi-ban-le-da-kenh.md).

**Kết luận:** các phần còn lại chạy đúng trên máy dev sau khi bỏ bàn, bếp, buffet, gọi món bằng QR, đặt bàn, lịch hẹn, hoa hồng người làm và GrabFood, ShopeeFood. Chưa có người trong đội đọc lại thay đổi mức Đỏ, chưa thử ở cửa hàng thật.

| Việc | Kết quả |
|---|---|
| `make verify`: test đơn vị, test trên PostgreSQL thật bằng role ứng dụng | 121/121 và 833/833 |
| Kịch bản nghiệm thu | 22/22 kịch bản đã chạy đạt; **chưa chạy** `20-neo-nhat-ky` (cần lịch neo 5 giây) |
| `make smoke` | 19/19 |
| Trình duyệt, máy tính và điện thoại 360 px | Đạt; đơn web trên điện thoại chạy lại riêng 7/7 |
| `make preview` ba cỡ, axe, kéo ngang | 624 đạt, 10 bỏ qua; **chưa chạy lại** sau lần sửa nhãn và đổi ảnh mẫu cuối |
| `make web-check` | Đạt; **chưa chạy lại** sau khi đổi ảnh mẫu và bỏ hai logo không dùng |
| Chụp lại ảnh hướng dẫn | 50/50 bài; ảnh có hình mẫu mới chưa ai xem lại |
| Trang giới thiệu | 46/46; giao diện giữ nguyên |

## Cần biết
- V96 **từ chối chạy** nếu database đã có bàn, lịch hẹn, vé buffet hoặc đơn sàn đồ ăn. Cửa hàng mới dùng database mới; chưa có đường chuyển dữ liệu từ bản cũ.
- Đã bỏ cùng tính năng: phiếu kiểm thử 3, 4, 9, 19, 23, 28, 30, 37, 40, 50, 55, 72, 83 và các kịch bản nghiệm thu đi kèm. Số ở các phiếu cũ là số tại ngày ghi trong từng phiếu.
- Trang giới thiệu và phim vẫn nói về quán ăn, salon, buffet. Phải sửa trước khi đưa ra công khai.

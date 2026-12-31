# Omnistock

Hệ thống quản lý cửa hàng bán lẻ và shop bán đa kênh: bán tại quầy, kho, đặt hàng online, đơn Shopee, TikTok Shop, Lazada, Zalo, Facebook. Nhiều tenant, nhiều partner.

**Trạng thái:** chạy được trên máy dev, chưa có cửa hàng thật dùng. Đã có: hàng hóa, bán ở quầy, đơn giao, kho, nhập hàng, web đặt hàng, đổi trả, thu tiền mặt, ca, cảnh báo; đơn sàn ghi tay hoặc nhập từ file. Chưa có: chuyển khoản, phát hành hóa đơn điện tử, bán khi mất mạng, nối thẳng API sàn. Chi tiết: [lộ trình](docs/06-lo-trinh.md).

| Tài liệu | Trả lời câu hỏi |
|---|---|
| [01 Yêu cầu](docs/01-yeu-cau.md) | Làm gì, cho ai, câu hỏi cần quyết |
| [02 Giải pháp kỹ thuật](docs/02-giai-phap-ky-thuat.md) | Kiến trúc, tech stack, cách ly tenant |
| [03 Chống gian lận, phá hoại](docs/03-chong-gian-lan-pha-hoai.md) | Ai có thể làm sai, chặn và phát hiện thế nào |
| [04 Pháp lý](docs/04-phap-ly-tuan-thu.md) | Luật nào ảnh hưởng, phải hỏi ai |
| [05 AI SDLC](docs/05-ai-sdlc.md) | Quy trình, cổng chất lượng, kiến thức và skill |
| [06 Lộ trình](docs/06-lo-trinh.md) | Thứ tự làm, backlog P0 |
| [07 Tích hợp kênh](docs/07-tich-hop-kenh.md) | API từng sàn, cách đồng bộ |
| [08 Nghiệp vụ chuẩn](docs/08-nghiep-vu-chuan.md) | Đơn, tính tiền, ca, kho, trả hàng, phân quyền phải chạy thế nào |
| [09 Giải pháp nghiệp vụ](docs/09-giai-phap-nghiep-vu.md) | Khác gì thị trường, kiểm chứng thế nào |
| [10 Môi trường và phát hành](docs/10-devops.md) | Chạy local, staging, CI, sao lưu |
| [ADR](docs/adr/) · [Mẫu đặc tả](docs/specs/_MAU.md) | |

## Chạy thử

Cần Docker và JDK 25.

```bash
make up       # PostgreSQL, Keycloak, hộp thư thử
make run      # API ở localhost:8080, tài liệu ở /swagger-ui.html
make smoke    # bán thử một đơn qua API thật
make load     # thử tải 35 giây
make web      # web quản trị ở localhost:5173
make web-guest # trang khách đặt hàng ở localhost:5174
make verify   # mọi kiểm tra như CI
```

Gõ `make` để xem mọi lệnh. Tài khoản thử và phần còn lại: [docs/10](docs/10-devops.md).

---

Người mới đọc 01 → 08 → 02 → 06. AI agent bắt đầu từ [CLAUDE.md](CLAUDE.md).

---
name: channel-connector
description: Cách xây và sửa kết nối Shopee, TikTok Shop, Zalo (OA, ZBS/ZNS, Mini App), Facebook/Messenger cho Omnistock. Dùng khi làm OAuth ủy quyền shop, làm mới token, webhook, đồng bộ đơn, tồn, giá, ghép SKU, đối soát tiền sàn, hoặc gỡ lỗi sót đơn, bán lố, mất kết nối.
---

# Kết nối kênh

Đọc `docs/07-tich-hop-kenh.md` trước. Thông số ghi "chưa xác minh" phải tra tài liệu chính thức của sàn rồi cập nhật file đó; không viết theo trí nhớ.

## Webhook
1. Đọc **byte gốc** của body, kiểm chữ ký trước khi parse. So sánh thời gian hằng định.
2. Lưu `webhook_inbox` với khóa duy nhất, trả 200 ngay (TikTok chờ tối đa 3 giây).
3. Worker gọi API lấy đơn thật. Không tin số tiền hay trạng thái trong webhook.
4. Bỏ qua bản cũ hơn bản đang có, so theo thời điểm cập nhật của sàn.

Webhook và quét định kỳ đi chung một hàm `upsert` đơn.

## Token
- Mã hóa khi lưu, không ghi log, không trả về frontend.
- Làm mới sớm, có khóa theo kết nối; lưu token mới trong cùng bước trước khi dùng.
- Lỗi ủy quyền: chuyển trạng thái `NEEDS_REAUTH`, dừng đồng bộ kênh đó, báo chủ shop. Không thử lại mãi.

## Tồn kho
- Gửi số tuyệt đối hiện tại, gộp theo SKU; không gửi phần tăng giảm.
- Bán được = tồn thực − đang giữ − đệm, không nhỏ hơn 0.
- SKU chưa ghép: vẫn nhận đơn, gắn cờ, báo người xử lý.

## Lỗi
429/5xx/timeout: chờ tăng dần có ngẫu nhiên, theo từng shop. 4xx khác: không thử lại, đưa vào hàng lỗi có ngữ cảnh. Sau khi đẩy, đọc lại mẫu ngẫu nhiên để phát hiện lệch.

## Test
Dùng máy chủ giả với nội dung ghi từ sàn thật đã xóa thông tin cá nhân: chữ ký sai, trùng, đảo thứ tự, mất webhook rồi quét bù, 429, token hết hạn giữa lô, hai worker cùng làm mới token.

## Cấm
Cào web, dùng mật khẩu/cookie của khách, API không chính thức. Đăng ký, công bố hay đổi cấu hình app thật trên sàn phải do người làm.

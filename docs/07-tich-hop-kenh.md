# 07. Tích hợp Shopee, TikTok Shop, Zalo, Facebook

> Các thông số dưới đây lấy từ nguồn thứ cấp, trừ phần Messenger lấy từ tài liệu Meta. Tài liệu chính thức của Shopee và TikTok Shop **chưa đọc được trực tiếp**. Xác minh lại từng dòng trong spike của P0 và ghi kết quả vào đây.

Trong lúc chờ khóa đối tác, quán ghi tay đơn của sàn và đối soát trong Omnistock ([CHN-0](specs/CHN-0-ban-qua-kenh.md)); nhập từ file sàn xuất ra ([CHN-7](specs/CHN-7-nhap-don-tu-file-san.md)) đã làm xong nhưng chưa thử với file thật. Bộ kết nối sau này đổ đơn vào đúng các bảng đó.

## 1. Mỗi kênh làm được gì

| Kênh | Sản phẩm, tồn | Đơn hàng | Tin nhắn | Cách kết nối |
|---|---|---|---|---|
| Shopee | Đẩy tồn, giá | Kéo đơn, cập nhật giao | Tùy quyền được cấp | Chủ shop ủy quyền cho app của Omnistock |
| TikTok Shop | Đẩy tồn, giá | Kéo đơn, cập nhật giao | Tùy quyền | App loại **ISV**, không phải app người bán riêng |
| Zalo | Trong Mini App của mình | Trong Mini App của mình | OA và ZBS Template Message | Ủy quyền OA; Mini App cần duyệt |
| Facebook | Danh mục (tùy chọn) | **Không có đơn sẵn**: nhân viên tạo đơn từ hội thoại | Messenger, bình luận | Ủy quyền Page; app cần Meta duyệt quyền |

Trong lúc chưa nối API, cửa hàng bán bằng đường dẫn và nhập đơn tay: [CHN-9](specs/CHN-9-ban-qua-chat.md).

Điểm dễ hiểu nhầm: Zalo và Facebook là kênh **hội thoại**, không phải sàn. Luồng đúng là chat → nhân viên tạo đơn → gửi link xác nhận và thanh toán trên trang của cửa hàng.

## 2. Thông số đã biết

| | Shopee | TikTok Shop |
|---|---|---|
| Ký request | HMAC-SHA256 bằng partner key trên `partner_id + path + timestamp + access_token + shop_id` | Xem tài liệu chính thức |
| Token | Truy cập 4 giờ; làm mới khoảng 30 ngày | Chưa xác minh |
| Giới hạn | Khoảng 10 request/giây/shop (một nguồn) | Chưa xác minh |
| Webhook | Ký HMAC trên URL + nội dung gốc (một nguồn không chính thức) | Header `authorization`, HMAC-SHA256 trên app key + nội dung gốc |
| Trả lời webhook | Chưa xác minh | Trong **3 giây** |
| Gửi lại | Chưa xác minh | 4 lần: 2 phút, 30 phút, 3 giờ, 12 giờ, rồi **dừng hẳn** |
| Chống trùng | Mã đơn + trạng thái + thời điểm | `tts_notification_id` (có một topic không có trường này) |
| Môi trường thử | Hạn chế, nhiều tính năng chỉ chạy thật | Chưa xác minh |

**Zalo.** Từ 1/1/2026, ZNS và tin UID gộp thành *ZBS Template Message*. Gửi qua API cần OA đã xác thực và gói Tăng trưởng hoặc Toàn diện. Giá khoảng 200–400đ/tin, các nguồn không thống nhất. Chi phí này do tenant chịu, nên phải hiện dự toán trước khi bật.

**Facebook.** Nhắn tự do trong 24 giờ kể từ tin cuối của khách. Các thẻ `CONFIRMED_EVENT_UPDATE`, `ACCOUNT_UPDATE`, `POST_PURCHASE_UPDATE` đã ngừng trong năm 2026 (lỗi 100). Hệ quả: **không dùng Messenger làm kênh chính báo trạng thái đơn**; dùng ZBS, SMS hoặc trang theo dõi đơn.

## 3. Thiết kế bộ kết nối

```
webhook → kiểm chữ ký → lưu webhook_inbox → trả 200
                                 ↓
                       worker → gọi API lấy đơn thật → tạo/cập nhật đơn nội bộ
quét định kỳ ───────────────────┘      (cùng một đường xử lý)
```

1. **Webhook chỉ là tín hiệu.** Số liệu luôn lấy lại qua API, nên webhook trùng, sai thứ tự hay giả đều vô hại.
2. **Luôn có quét bù.** TikTok bỏ hẳn sau khoảng 15,5 giờ. Quét đơn cập nhật mỗi 10–15 phút, khoảng thời gian chồng lấn nhau; mỗi đêm quét lại 3 ngày.
3. **Đẩy tồn theo trạng thái cuối,** không theo từng thay đổi. Gộp các thay đổi của một SKU trong vài giây rồi gửi số hiện tại.
4. **Tồn bán được của kênh** = tồn thực − đang giữ − phần đệm của kênh. Phần đệm mặc định 1–2 cho hàng ít, vì luôn có độ trễ. Không hệ thống nào xóa hết được khả năng bán lố giữa các sàn; phải có luồng xử lý khi xảy ra.
5. **Giới hạn tần suất theo từng shop.** Shop lỗi không làm nghẽn shop khác. Lỗi 429 và 5xx thì chờ tăng dần; lỗi ủy quyền thì dừng và báo chủ shop.
6. **Làm mới token có khóa,** chỉ một worker làm một lúc, lưu token mới trước khi dùng. Hai worker cùng làm mới có thể khiến kết nối hỏng.
7. **SKU chưa ghép** thì đơn vẫn vào hệ thống với cờ "cần ghép". Không được bỏ rơi đơn.
8. **Mỗi kênh là một adapter** cài cùng một giao diện: `verifyWebhook`, `fetchOrder`, `listUpdatedOrders`, `pushStock`, `pushPrice`, `arrangeShipment`, `fetchSettlement`, `refreshToken`. Kênh nào không hỗ trợ thì khai báo rõ, không ném lỗi lúc chạy.

## 4. Việc phải làm sớm

Duyệt app nằm ngoài tầm kiểm soát và có thể kéo dài nhiều tuần (một nguồn ghi hơn 3 tuần với TikTok Shop ở Mỹ và Anh; ở Việt Nam chưa rõ). **Nộp hồ sơ từ P0**, dù tới P4 mới viết code phần sàn (riêng Zalo cần ở P2):

- [ ] Shopee Open Platform: tài khoản đối tác, loại app, điều kiện tại Việt Nam
- [ ] TikTok Shop Partner Center: đăng ký ISV thị trường Việt Nam
- [ ] Zalo: OA đã xác thực, tài khoản ZBS, Mini App; hỏi rõ một Mini App cho mỗi tenant hay dùng chung; đăng ký App ID mới
- [ ] Meta: xác minh doanh nghiệp, duyệt quyền Page và Messenger, video minh họa
- [ ] Chính sách quyền riêng tư và địa chỉ yêu cầu xóa dữ liệu công khai (các bên duyệt đều hỏi)

**Không làm:** cào dữ liệu, dùng cookie hoặc mật khẩu sàn của khách, API không chính thức của Zalo cá nhân. Hậu quả là khách bị khóa shop.

## 5. Nguồn

[TikTok Shop webhooks, Hookdeck](https://hookdeck.com/webhooks/tiktok-shop.md) · [Shopee, InlinexDev](https://developer.inlinex.com.sg/blog/shopee-api-integration-guide-sellers) · [Shopee token, shoapi](https://github.com/mu-hanz/shoapi) · [Shopee webhook, integration-shopee](https://github.com/progmatios23/integration-shopee) · [Messenger changelog](https://developers.facebook.com/documentation/business-messaging/messenger-platform/changelog) · [Messenger policy](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy) · [ZBS, Vihat](https://vihatsolutions.com/tin-cong-nghe/zns-zalo-la-gi/) · [ZBS, điều kiện gói OA](https://tech5s.com.vn/chi-phi-zns-zbs-template-message-cach-uoc-tinh) · [ZBS, giá](https://adtek.agency/glossary/zns-zalo-notification-service/)

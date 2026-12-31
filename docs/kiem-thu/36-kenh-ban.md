# Phần 36: Bán qua sàn, đối soát, giá theo kênh

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [CHN-0](../specs/CHN-0-ban-qua-kenh.md) · **Cách dùng:** [hướng dẫn 17](../huong-dan/17-kenh-ban.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Ở quầy chọn Shopee → giá đổi sang giá sàn → quét mã trên phiếu giao → sàn thu hộ, két không đổi → ghi lại cùng mã thì bị từ chối → đối soát 2 trong 3 đơn, thấy phần sàn giữ 10% → hủy lần đối soát, đủ 3 đơn quay lại → đặt giá theo kênh từng món và cả loạt → thu ngân không vào được trang đối soát.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC11 | `ChannelIT`, 13 ca, gồm hai người ghi cùng mã, hai quản lý đối soát cùng đơn | Đạt, 13/13 |
| Luồng trên trình duyệt | `e2e/channels.spec.ts`, 4 ca, máy tính và điện thoại | Đạt, 8/8 |
| Chọn đơn, tính phần sàn giữ | `owed-orders.test.ts` | Đạt |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: kênh, đối soát, giá, phiếu, trống, bán lẻ | Đạt |

## Bổ sung 25/12/2026: giá kênh riêng từng cửa hàng
Chủ quán chọn Shopee → **Cửa hàng này** → đặt 135.000 → chi nhánh 2 bán 135.000, cửa hàng chính vẫn 120.000 → bỏ giá riêng thì về 120.000. AC12: 1 ca ở `ChannelIT` (14/14), 1 ca ở `e2e/channels.spec.ts` hai cỡ màn. Quản lý một chi nhánh trước đây chỉ thấy câu báo không có quyền, nay đặt được giá của chi nhánh mình.

## Bổ sung 25/12/2026: chọn hàng bán theo kênh
Người dùng báo: có hàng trên hệ thống nhưng không chọn được món nào bán, món nào không bán ở từng kênh. Đúng là thiếu; trước đó kênh chỉ đổi được giá. Nay tắt bật được từng món, cả nhóm, riêng từng cửa hàng.

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC14, 15, 18, 19: từ chối đơn, riêng cửa hàng, quyền, giá không mất | `ChannelIT` | Đạt |
| AC16: web, menu QR | `WebShopIT`, `GuestOrderingIT` | Đạt |
| AC17: loại mới theo loại cũ | `GoodsIT` | Đạt |
| Quầy lọc món theo kênh | `source.test.ts` | Đạt |
| Tắt, bật, quét, chọn kênh ở phiếu | `e2e/channels.spec.ts`, hai cỡ màn | Đạt |
| Đơn sàn không tích điểm, không dùng voucher (CRM-2 AC17) | `LoyaltyIT`, `e2e/channels.spec.ts` | Đạt |

**Còn thiếu:** tắt ở Omnistock chưa gỡ hàng trên trang của sàn (chờ nối API).

## Bổ sung 25/12/2026: món không cho khách quét QR thấy
Tắt món ở **Khách quét QR**: khách ở bàn không thấy, gọi thẳng API bị từ chối, nhân viên vẫn bán. AC20: `GuestOrderingIT`, `e2e/guest.spec.ts` hai cỡ màn.

## Bổ sung 25/12/2026: tùy chọn theo kênh
Tắt cỡ Lớn ở Shopee: bán qua Shopee không thấy cỡ đó, tại quán vẫn có. Tắt nốt cỡ còn lại thì món không bán được ở Shopee và màn Hàng bán nói lý do. AC21: `ChannelIT`, `GuestOrderingIT`, `source.test.ts`, `e2e/channels.spec.ts` hai cỡ màn.

## Bổ sung 28/12/2026: tùy chọn không bán ở một cửa hàng
Tắt cỡ Lớn ở chi nhánh 1: nơi đó không ai thấy, chi nhánh 2 vẫn bán. Tắt hết cỡ của nhóm bắt buộc thì món báo thiếu tùy chọn. AC22: `ChannelIT`, `e2e/menu.spec.ts` hai cỡ màn. Đạt.

## Lỗi tìm được khi kiểm, đã sửa
- Khách quét QR gọi từ 12 chai được giá sỉ, trong khi đặc tả CAT-10 (AC4) nói giá thường. Nay đúng, có ca ở `GuestOrderingIT`.
- Đơn của sàn gắn được khách, dùng được điểm và voucher của cửa hàng: nhân viên có thể gom điểm bằng đơn của người khác. Nay máy chủ từ chối.
- Màn **Cần duyệt** ghi "Trừ tiền Tại quán nợ" thay cho "Trừ nợ" với bill khách nợ thường. Ca hoàn bill ghi nợ có sẵn đã bắt được. Số tiền và nơi trừ vẫn đúng, chỉ sai chữ.
- Năm ca chụp màn hình còn dùng đường dẫn tiếng Việt cũ nên chụp trang "không tìm thấy" mà vẫn xanh. Đã sửa đường dẫn; các ca chụp khác chưa tự kiểm là đúng màn.
- Dữ liệu mẫu của `RiskIT` chèn đơn thiếu cột kênh.

## Chưa có
- Tự lấy đơn từ sàn: chờ khóa đối tác (CHN-1 tới CHN-6).
- Chưa thử với báo cáo thật của Shopee, TikTok Shop. Mốc nhắc 15 ngày là mặc định, quán đổi được từ 25/12/2026 (AC13, `ChannelIT`, `CourierIT`).
- Thuế sàn khấu trừ: chờ kế toán.

# Phần 35: Ngành hàng và đường dẫn trang

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [TEN-8](../specs/TEN-8-nganh-hang.md) · **Cách dùng:** [hướng dẫn 1, mục 6](../huong-dan/1-mo-cua-hang-nhan-vien.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Chủ mở trang Cửa hàng → đổi Ăn uống sang Bán lẻ → menu mất Bàn, Bếp, có Hàng hóa, Chi nhánh → tải lại trang vẫn là Bán lẻ, hàng cũ còn → đổi về Ăn uống → thấy lại Bàn, Thực đơn và hàng cũ.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1 mặc định Ăn uống; chọn Bán lẻ thì mọi người thấy | `TradeIT` | Đạt |
| AC2 nhật ký có ngành cũ, mới; gửi lại không thêm dòng | `TradeIT` | Đạt |
| AC3 quản lý, thu ngân bị từ chối; tenant khác không đổi | `TradeIT` | Đạt |
| AC4 màn bán lẻ không còn lời của quán ăn | `preview/screens.spec.ts`, nhóm "bán lẻ": 30 màn × 2 cỡ, soát mọi chữ, nhãn và gợi ý | Đạt, 60/60 |
| AC5 đổi đi đổi lại, dữ liệu còn | `e2e/trade.spec.ts`, máy tính và điện thoại; mới thử với món, chưa thử riêng với bàn | Đạt phần món |

Đường dẫn trang: `e2e/trade.spec.ts` bấm chặng trước để quay lên; điện thoại thì ẩn, dùng nút quay lại.

## Lỗi tìm được khi kiểm, đã sửa
- Lượt soát đầu, 29 trong 60 màn bán lẻ còn lời quán ăn: "Đang nấu", "Đã phục vụ", "N phần", ô "Nơi làm: Bếp, Bar", gợi ý vai trò "Bán tại bàn". Một phần do dữ liệu mẫu có đơn bàn và người phục vụ; mẫu bán lẻ nay dùng đơn ở quầy và thu ngân.
- Nút đổi ngành có tên đọc khác chữ đang hiện: bỏ tên riêng.

## Test đã sửa vì chữ đổi có chủ ý
Trang vận hành và đại lý phục vụ mọi ngành nên "quán" thành "cửa hàng", "cửa hàng đầu tiên" thành "chi nhánh đầu tiên". Test tìm theo tên nút cũ đã đổi theo; các bước và điều kiện kiểm giữ nguyên.

## Chưa có
- Câu báo lỗi do máy chủ viết: 14 loại có câu cố định đã đổi theo ngành (`lib/form.test.ts`). Câu có kèm tên hàng, tên bill vẫn nói "món", "nguyên liệu", vì đổi chữ có thể làm sai tên.
- Trang khách quét mã chỉ dành cho quán ăn; chưa có trang đặt hàng cho bán lẻ (ORD-3).
- Đơn Shopee, TikTok Shop, Zalo, Facebook (CHN-1 tới CHN-6).
- Chưa thử với tiệm bán lẻ thật.

# 48. Xem lại dòng cũ trong sổ và danh sách dài

**Ngày thử:** 24/12/2026 · **Mức rủi ro:** Vàng (chỉ đọc, có số tiền)

## Vì sao làm
Máy chủ chỉ trả 100–200 dòng gần nhất. Sổ nợ, thẻ kho, phiếu kho lâu hơn thì có trong máy nhưng không ai xem được, nên không đối chiếu được. Riêng cảnh báo đã kết luận chỉ còn 50 cái.

## Quy trình
Mở sổ → xem 100 dòng gần nhất → bấm **Tải dòng cũ hơn** ở cuối → lặp lại tới dòng đầu tiên, lúc đó nút tự mất. Ô tìm và bộ lọc chỉ tìm trong phần đã tải; dòng "Đang xem 100 dòng gần nhất" nói rõ điều đó.

Có ở: phiếu kho, chuyển kho, thẻ kho, đơn đặt hàng, phiếu nhập, sổ nợ nhà cung cấp, sổ nợ và sổ điểm của khách, cảnh báo đã kết luận.

## Đã thử

| Việc | Kết quả |
|---|---|
| Ghép từng trang hai dòng lại, so với đọc một lần (9 danh sách) | Giống hệt, không lặp, không sót |
| Số còn lại, còn nợ ở trang cũ | Khớp; dòng đầu tiên bằng đúng số của chính nó |
| Chuyển kho chưa nhận | Luôn đứng trước ở mọi trang |
| Thủ kho xem phiếu | Chỉ thấy phiếu mình lập |
| Quản lý xem cảnh báo đã kết luận | Không thấy báo tin, không thấy cảnh báo về mình |
| Mã dòng của cửa hàng khác, quán khác | Trả 404 |
| Xin 0 hoặc 202 dòng, mã sai kiểu | Trả 400 |
| Nhập kho 103 lần rồi mở thẻ kho trên trình duyệt | Xem được tới lần đầu, "còn 7 g" |

**Lỗi có sẵn, đã sửa:** quản lý có thể thấy thiếu cảnh báo. Trước đây máy lấy 200 cảnh báo đang mở rồi mới bỏ những cái quản lý không được xem, nên nhiều báo tin của nhân viên đẩy cảnh báo thật ra ngoài. Nay bỏ trước rồi mới đếm.

**Bộ ảnh nay tự kiểm đúng màn:** mỗi ảnh so đường dẫn sau khi mở với đường dẫn đã xin, nên màn bị chuyển đi chỗ khác không còn chụp nhầm mà vẫn đạt.

Kết quả: `StockIT`, `PurchasingIT`, `TransferIT`, `CreditIT`, `LoyaltyIT`, `RiskIT` đạt; `e2e/stock.spec.ts` đạt ở cả hai cỡ màn.

## Chưa làm
- Voucher (200), lượt dùng của một voucher (200), lô hàng (500) và khách hàng (100, có ô tìm) vẫn giới hạn cứng.
- Số trên nhãn lọc và số "chờ ghi giá", "chờ nhận" ở Nhập hàng chỉ đếm trong phần đã tải.
- Chưa đo với sổ hàng trăm nghìn dòng.

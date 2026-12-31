# Phần 32: Làm tròn tiền mặt

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAY-8](../specs/PAY-8-lam-tron-tien-mat.md) · **Cách dùng:** [hướng dẫn 5](../huong-dan/5-thu-tien-ca.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ) và kế toán**

## Quy trình đã thử
Chủ quán chọn mức 500 ₫ → bill 141.750 ₫, thu ngân thu 141.500 ₫ → bill ghi trả đủ → khách khác trả hai lần, chỉ lần cuối được bớt → hoàn bill đầu, két ra đúng 141.500 ₫ → đóng ca, đếm khớp.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/28-lam-tron-tien-mat.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Mặc định tắt | 0 | 0 | Đạt |
| 2 | Quản lý bật | 403 | 403 | Đạt |
| 3 | Mức 200 | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 4 | Đang tắt mà gửi bớt 250 | 409 ROUNDING_CHANGED | 409 ROUNDING_CHANGED | Đạt |
| 5 | Tự bớt 750 | 409 ROUNDING_CHANGED | 409 ROUNDING_CHANGED | Đạt |
| 6 | Đưa 141.499 | 400 NOT_ENOUGH_CASH | 400 NOT_ENOUGH_CASH | Đạt |
| 7 | Khách đưa 150.000, thối 8.500 | 8500 | 8500 | Đạt |
| 8 | Bấm lại: vẫn một lần thu | 200 | 200 | Đạt |
| 9 | Bill vẫn 141.750 và đã đủ tiền | [141750,0] | [141750,0] | Đạt |
| 10 | Trả trước 100.000, phần đó không bớt | [141750,41750] | [141750,41750] | Đạt |
| 11 | Trả nốt 41.500: đủ | [141750,0] | [141750,0] | Đạt |
| 12 | Quản lý thấy tiền sẽ ra két | 141500 | 141500 | Đạt |
| 13 | Ca phải có 641.500, đếm đúng thì khớp | [641500,0] | [641500,0] | Đạt |
| 14 | Đã bớt lẻ trong ca: chỉ còn bill hai | 250 | 250 | Đạt |

14/14 đạt.

## Đối chiếu tiêu chí
Test API ở `CashRoundingIT` (19 ca); trình duyệt ở `rounding.spec.ts` (bàn và quầy, trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Bớt đúng mức, bill đủ | `roundsDown…`, `theBillIsSettled…`, bước 7, 9, trình duyệt | Đạt |
| AC2 Chỉ lần trả hết được bớt | `onlyTheLastInstalment…`, bước 10, 11; còn thiếu 300 ₫ kiểm ở phép tính | Đạt |
| AC3 Máy chủ quyết số bớt | `theServerDecides…`, bước 4, 5, 8 | Đạt |
| AC4 Tiền phải có trong ca | `theBillIsSettled…`, bước 13, 14 | Đạt |
| AC5 Hoàn không quá số đã nhận | `refundsNeverPayBack…` (4 cách chia), bước 12, trình duyệt | Đạt |
| AC6 Đổi hàng | `anExchangeMoves…` (4 mức giá) | Đạt |
| AC7 Quyền, quán khác | `onlyTheOwnerSets…`, bước 2, 3 | Đạt |
| AC8 Nâng cấp dữ liệu cũ | `UpgradeIT`: tiền vào, ra từng ca trước và sau nâng cấp bằng nhau | Đạt |

## Lỗi tìm thấy khi thử, đã sửa
- Hoàn gần hết rồi hoàn nốt phần còn lại thì khách nhận nhiều hơn số đã đưa.
- Màn duyệt hoàn tiền ghi số trên bill, không phải số tiền sẽ ra két.

## Còn thiếu
- Hoàn một phần bill vẫn có thể ra số lẻ, thu ngân tự xử lý như trước.
- Khách quét mã chưa thấy trước số tiền mặt phải trả.
- Cách ghi khoản bớt trên hóa đơn và sổ kế toán: **chưa xác minh**, chờ kế toán.
- Chưa hỏi quán thật muốn bớt xuống hay làm tròn tới số gần nhất.

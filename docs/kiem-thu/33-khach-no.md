# Phần 33: Hồ sơ khách, khách nợ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [CRM-1, PAY-5](../specs/PAY-5-khach-no.md) · **Cách dùng:** [hướng dẫn 15](../huong-dan/15-khach-no.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ) và luật sư**

## Quy trình đã thử
Quản lý thêm chú Hùng, cho nợ tối đa 300.000 ₫ → thu ngân ghi nợ bill 180.000 ₫, bill sau ghi nợ 120.000 ₫ và thu 120.000 ₫ tiền mặt → khách trả 200.000 ₫ → quá hạn, thu ngân không ghi thêm được → hoàn bill đầu, trừ nợ 100.000 ₫ và đưa 80.000 ₫ → đóng ca khớp → hết nợ, xóa thông tin khách.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/29-khach-no.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Thu ngân thêm khách | 403 | 403 | Đạt |
| 2 | Khách khác trùng số điện thoại | 409 PHONE_TAKEN | 409 PHONE_TAKEN | Đạt |
| 3 | Thu ngân tìm "hung": số bị che | ["Chú Hùng","•••567"] | ["Chú Hùng","•••567"] | Đạt |
| 4 | Tìm 2 ký tự | 400 SEARCH_TOO_SHORT | 400 SEARCH_TOO_SHORT | Đạt |
| 5 | Thu ngân xem cả danh sách | 403 | 403 | Đạt |
| 6 | Phục vụ tìm khách | 403 | 403 | Đạt |
| 7 | Bấm lại: không ghi thêm | 204 | 204 | Đạt |
| 8 | Bill đủ tiền, nợ 180.000 | [0,180000] | [0,180000] | Đạt |
| 9 | Ghi nợ 120.001 khi còn 120.000 | 409 CREDIT_LIMIT | 409 CREDIT_LIMIT | Đạt |
| 10 | Nửa nợ nửa tiền mặt: bill đủ, nợ 300.000 | [0,300000] | [0,300000] | Đạt |
| 11 | Thu nợ quá số đang nợ | 409 DEBT_OVERPAID | 409 DEBT_OVERPAID | Đạt |
| 12 | Thu nợ bấm hai lần: một lần | 200 | 200 | Đạt |
| 13 | Trả 200.000: còn nợ 100.000 | 100000 | 100000 | Đạt |
| 14 | Quá hạn: thu ngân ghi thêm | 409 CREDIT_OVERDUE | 409 CREDIT_OVERDUE | Đạt |
| 15 | Danh sách nợ báo quá hạn | [["Chú Hùng",100000,true]] | [["Chú Hùng",100000,true]] | Đạt |
| 16 | Quản lý thấy phần trừ nợ | 100000 | 100000 | Đạt |
| 17 | Quản lý thấy tiền mặt sẽ ra két | 80000 | 80000 | Đạt |
| 18 | Hoàn xong: hết nợ | 0 | 0 | Đạt |
| 19 | Quản lý điều chỉnh nợ | 403 | 403 | Đạt |
| 20 | Còn nợ thì chưa xóa được | 409 CUSTOMER_OWES | 409 CUSTOMER_OWES | Đạt |
| 21 | Sổ nợ, mới nhất trước | [-50000,50000,-100000,-200000,120000,180000] | [-50000,50000,-100000,-200000,120000,180000] | Đạt |
| 22 | Ca phải có 790.000, đếm đúng thì khớp | [790000,0] | [790000,0] | Đạt |
| 23 | Ghi nợ trong ca 300.000, thu nợ 250.000 | [300000,250000] | [300000,250000] | Đạt |
| 24 | Quản lý xóa thông tin khách | 403 | 403 | Đạt |
| 25 | Xóa xong: tìm không ra | [] | [] | Đạt |
| 26 | Không còn tên, số ở hồ sơ và nhật ký | 0 | 0 | Đạt |

26/26 đạt.

## Đối chiếu tiêu chí
Test API ở `CreditIT` (21 ca); trình duyệt ở `credit.spec.ts` (2 luồng, trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Bill đủ, két không đổi | `CreditIT`, bước 7, 8, 22, 23, trình duyệt | Đạt |
| AC2 Không vượt hạn mức, kể cả hai máy cùng ghi | `CreditIT`, bước 9 | Đạt |
| AC3 Nửa tiền mặt nửa nợ | `CreditIT`, bước 10, trình duyệt | Đạt |
| AC4 Thu nợ vào ca, không thu quá | `CreditIT`, bước 11 đến 13, 22, trình duyệt | Đạt |
| AC5 Quá hạn | `CreditIT`, bước 14, 15 | Đạt |
| AC6 Hoàn, trả hàng trừ nợ trước | `CreditIT`, bước 16 đến 18, 21, trình duyệt | Đạt |
| AC7 Khách trả nợ khi đang chờ duyệt | `CreditIT` | Đạt |
| AC8 Đổi hàng của bill nợ | `CreditIT` | Đạt |
| AC9 Quyền, che số điện thoại | `CreditIT`, bước 1, 3 đến 6, trình duyệt | Đạt |
| AC10 Xóa thông tin | `CreditIT`, bước 20, 24 đến 26, trình duyệt | Đạt |
| AC11 Nâng cấp dữ liệu cũ | `UpgradeIT` | Đạt |

## Lỗi tìm thấy khi thử, đã sửa
- Màn duyệt hoàn tiền trừ phần nợ hai lần nên ghi sai số tiền mặt sẽ đưa khách.
- Trang bill ghi "Đã thu" cả phần khách còn nợ; nay tách dòng "Ghi nợ".

## Đổi so với bản đặc tả đầu
Thu ngân không tự thêm khách: thêm khách mà không có hạn mức thì cũng chưa ghi nợ được, nên bớt quyền này.

## Còn thiếu
- Thu nợ bằng chuyển khoản, chờ nhận chuyển khoản (P0-13).
- Nhập danh sách khách và nợ cũ từ file; hiện chủ quán khai từng khách bằng **Điều chỉnh nợ**.
- Câu chữ xin đồng ý, căn cứ và thời hạn lưu số điện thoại: **chưa xác minh**, chờ luật sư.
- Chưa hỏi quán thật có cần khách ký xác nhận nợ không.

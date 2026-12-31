# Phần 38: Nhập khách và nợ cũ từ Excel

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [CRM-1, nhập từ file](../specs/CRM-1-nhap-khach-tu-file.md) · **Cách dùng:** [hướng dẫn 15, mục 6](../huong-dan/15-khach-no.md#6-nhập-khách-từ-excel) · **Kết luận: đạt, chờ người review (mức Vàng)**

## Quy trình đã thử
Dán bảng 4 dòng, một dòng sai số điện thoại → xem trước chỉ đúng dòng lỗi → bấm thêm, máy chủ đã ghi khoản nợ đầu nhưng câu trả lời bị mất → bấm lại → đủ khách, đủ nợ, không trùng → nhập lại cả bảng → mọi dòng bị bỏ qua, nợ giữ nguyên.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1, AC2 đọc bảng, báo lỗi đúng dòng | `customers/import.test.ts` | Đạt |
| AC3, AC4 bấm lại, nhập lại không cộng nợ hai lần | `e2e/customer-import.spec.ts`, máy tính và điện thoại | Đạt |
| AC5 quản lý không nhập được nợ cũ | `customers/import.test.ts`, `e2e/customer-import.spec.ts` bằng tài khoản quản lý | Đạt |
| AC6 sổ nợ ghi "Nợ cũ chuyển sang" | `e2e/customer-import.spec.ts`: sổ có đúng một dòng | Đạt |

## Lỗi tìm được khi kiểm, đã sửa
Nút đổi thành "Đóng" ngay trước khi lần ghi cuối kết thúc, bấm lúc đó không có tác dụng.

## Chưa có
- Ngày của từng khoản nợ cũ: hạn trả tính từ ngày nhập.
- Đứt mạng giữa lúc tạo khách và ghi nợ mà đóng phiếu luôn thì phải điều chỉnh nợ tay cho khách đó.
- Chưa thử với bảng thật của quán.

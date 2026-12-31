# Phần 31: Nhập tồn, giá vốn và nợ nhà cung cấp đầu kỳ từ Excel

**Ngày thử:** 24/12/2026, máy dev, trình duyệt và PostgreSQL thật · **Đặc tả:** [INV-8](../specs/INV-8-ton-dau-ky-tu-file.md) · **Cách dùng:** [hướng dẫn 7, mục 1](../huong-dan/7-kho.md#1-thêm-nguyên-liệu), [hướng dẫn 11](../huong-dan/11-nhap-hang.md) · **Kết luận: đạt, chưa có người đọc lại, chưa thử bảng thật của quán**

## Quy trình đã thử
Dán bảng → xem trước số sẽ ghi, bỏ qua, lỗi → ghi → đứt mạng đúng lúc gửi phiếu, bấm lại → tải lại trang, nhập lại đúng bảng đó.

Giá vốn: dán bảng có giá → đứt mạng đúng lúc ghi giá, bấm lại. Nhà cung cấp: dán bảng → xem trước → đứt mạng đúng lúc ghi nợ, bấm lại → nhập lại đúng bảng đó → quản lý thử nhập dòng có nợ.

Phần này chỉ thay web, dùng API đã kiểm ở [phần 10](10-kho.md) và [phần 15](15-nhap-hang-lai-gop.md), nên thử bằng test đơn vị (`stock/import.test.ts`, `stock/supplier-import.test.ts`) và trình duyệt (`stock-import.spec.ts` 3 kịch bản, `supplier-import.spec.ts` 2 kịch bản, đều trên máy tính và điện thoại), không có kịch bản nghiệm thu riêng.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Cột đảo, không tiêu đề, kg, lít, cái | Test đơn vị, trình duyệt | Đạt |
| AC2 Lỗi đúng dòng, dòng khác vẫn thêm | Test đơn vị, trình duyệt | Đạt |
| AC3 Đang có tồn thì giữ, tồn 0 thì ghi | Test đơn vị; trình duyệt: thịt bò 5 kg không thành 104 kg | Đạt |
| AC4 Đứt mạng, bấm lại, nhập lại cả bảng | Trình duyệt: phiếu đã tới máy chủ mà mất câu trả lời, bấm lại vẫn một phiếu | Đạt |
| AC5 Người khác vừa ghi tồn | Trình duyệt: bia giữ 100, không thành 340 | Đạt |
| AC6 Quyền | Trình duyệt: thủ kho không có nút; `StockIT` cho API | Đạt |
| AC7 Ghi chú "Tồn đầu kỳ" trên phiếu | Trình duyệt | Đạt |
| AC8 Giá vốn, không sinh nợ, hàng chưa có giá ở phiếu riêng | Trình duyệt: 12,5 kg × 250.000 ra 3.125.000, nợ vẫn 0 | Đạt |
| AC9 Đứt mạng lúc ghi giá | Trình duyệt: gửi hai lần cùng một mã, còn hai phiếu đúng như dự tính | Đạt |
| AC11 Hạn dùng | Test đơn vị; trình duyệt: đợt thịt bò 12,5 kg đúng ngày, kể cả khi đứt mạng rồi bấm lại | Đạt |
| AC10 Nhà cung cấp kèm nợ cũ, nhập lại, quản lý | Trình duyệt: nợ giữ 2.500.000 sau khi bấm lại và nhập lại; quản lý bị báo lỗi dòng có nợ | Đạt. Dùng bảng 2 người thay vì 3 |

## Lỗi tìm được khi làm
Gõ `0.500` kg ở **mọi ô số lượng kho** bị hiểu là 500 kg, vì dấu chấm trước ba chữ số được coi là hàng nghìn. Đã sửa ở `quantity.ts` và thêm test. `1.500` kg gõ tay vẫn hiểu là 1500 kg như trước.

## Thêm 28/12/2026
Bảng nhà cung cấp nhận cột **Trả trong (ngày)** (0–365, để trống là không hẹn). Test trình duyệt dán "45 ngày", đứt mạng, bấm lại: hạn nợ ghi đúng 45.

## Còn thiếu
- Cách ghi giá trị tồn đầu kỳ vào sổ kế toán: **chưa xác minh**.
- Khoản đã trả trước cho nhà cung cấp, nhiều đợt hạn của một mặt hàng: chưa nhập được từ file.
- Hai người ghi trong cùng một giây vẫn có thể cộng hai lần. Kiểm kê sửa được.

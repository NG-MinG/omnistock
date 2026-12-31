# 49. Doanh thu cả năm và mức cần nhắc

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [EIN-5](../specs/EIN-5-doanh-thu-ca-nam.md) · **Cách dùng:** [hướng dẫn 10, mục 5](../huong-dan/10-bao-cao.md#5-xem-doanh-thu-cả-năm) · **Kết luận: đạt 8 tiêu chí, chờ người review và kế toán**

## Quy trình
Hỏi kế toán → nhập mức cần nhắc và số đã bán trước khi dùng Omnistock → bán hàng như thường → tới 80%, rồi tới mức, màn Trong ngày nhắc → gặp kế toán.

## Đã thử

| Việc | Kết quả |
|---|---|
| Tổng năm so với tổng tháng, tổng cửa hàng, báo cáo từng cửa hàng | Bằng nhau |
| Đơn đang mở, đã hủy | Không tính |
| Đơn lúc 01:00 ngày 01/01 | Tính cho năm trước |
| 79,99% · 80% · 100% | Không nhắc · nhắc · đổi câu |
| Số nhập tay | Cộng vào, ghi thành dòng riêng; không nhận số âm |
| Năm sau | Giữ mức, số đã bán trước về 0 |
| Quản lý xem | API trả 403, màn hình không có đường vào |
| Hai người cùng sửa; gửi lại y hệt | Người sau nhận 409; không thêm nhật ký |
| Số câu lệnh khi thêm đơn, thêm cửa hàng | Không tăng |
| Trình duyệt: đặt mức, tới 80%, mở Trong ngày | Có dòng nhắc, bấm sang đúng màn |

Kết quả: `SalesReportIT` 13/13, `e2e/reports.spec.ts` 8/8 ở hai cỡ màn.

**Sửa kèm:** dải số liệu chỉ có hai số phụ thì chia đôi trên điện thoại, vì số hàng tỷ đè lên cột bên cạnh.

## Chưa làm
- Con số ngưỡng của luật: các nguồn mâu thuẫn, chờ kế toán (L5), nên không đề xuất sẵn.
- Tính trước hay sau tiền hoàn là giả định, chưa hỏi kế toán.
- Năm tài chính khác năm dương lịch.
- Chưa đo với quán có hàng trăm nghìn đơn mỗi năm.

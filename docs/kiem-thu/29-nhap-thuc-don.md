# Phần 29: Nhập thực đơn từ Excel

**Ngày thử:** 24/12/2026, máy dev, trình duyệt và PostgreSQL thật · **Đặc tả:** [CAT-7](../specs/CAT-7-nhap-thuc-don-tu-file.md) · **Cách dùng:** [hướng dẫn 2, mục 7](../huong-dan/2-hang-hoa.md#7-nhập-cả-thực-đơn-từ-excel) · **Kết luận: đạt, chưa có người đọc lại, chưa thử bảng thật của quán**

## Quy trình đã thử
Dán bảng hoặc chọn tệp CSV → xem trước số món mới, trùng, lỗi → thêm → mất mạng giữa chừng, bấm lại → tải lại trang, nhập lại đúng bảng đó.

Phần này chỉ thay web và dùng API thêm món đã kiểm ở [phần 2](2-thuc-don-gia.md), nên thử bằng test đơn vị `menu-table.test.ts` và trình duyệt `import.spec.ts` (3 kịch bản, mỗi kịch bản trên máy tính và điện thoại), không có kịch bản nghiệm thu riêng.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Cột đảo, không tiêu đề, CSV phẩy và chấm phẩy | Test đơn vị, trình duyệt | Đạt |
| AC2 Các cách viết giá | Test đơn vị, 13 cách viết | Đạt |
| AC3 Món đã có, dòng lặp | Test đơn vị; trình duyệt: phở 50.000 không bị đổi thành 99.000 | Đạt |
| AC4 Tệp sai, trống, quá dài, thiếu cột | Test đơn vị; trình duyệt với tệp `.xlsx` | Đạt |
| AC5 Mất mạng giữa chừng | Trình duyệt: cắt mạng ở món thứ hai, bấm lại đủ 3 món | Đạt |
| AC6 Tên có thẻ HTML | Trình duyệt | Đạt |
| AC7 Quyền | `MenuIT`, màn sửa thực đơn chung chỉ chủ quán, quản lý thấy | Đạt |
| AC8 Tệp mẫu nhập lại | Test đơn vị, trình duyệt | Đạt |
| AC9 Dịch vụ, bán cân, giá sỉ, bảo hành (25/12/2026) | Test đơn vị, 10 cách ghi sai; trình duyệt: tệp mẫu bán lẻ lưu đúng từng loại | Đạt |

500 món một lần, với giới hạn 600 lượt mỗi phút như máy chủ thật: đủ 500, mất 6 giây trên máy dev (gọi thẳng API).

## Còn thiếu
- Chưa thử bảng do quán thật làm, và chưa mở tệp mẫu bằng Excel trên Windows.
- Không đọc thẳng tệp `.xlsx`: người dùng phải chép bảng rồi dán.
- Tồn, giá vốn, nợ nhà cung cấp đầu kỳ nhập ở [phần 31](31-ton-dau-ky.md).

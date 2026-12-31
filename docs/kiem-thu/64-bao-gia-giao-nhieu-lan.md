# 64. Báo giá, giao nhiều chuyến

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [ORD-9](../specs/ORD-9-bao-gia-giao-nhieu-lan.md) · **Cách dùng:** [bài 28](../huong-dan/28-bao-gia-giao-nhieu-chuyen.md) · **Kết luận: đạt 10 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chọn hàng ở Quầy → lập báo giá → giao từng chuyến, mỗi chuyến một đơn → đủ thì tự xong, không lấy nữa thì kết thúc.

## Đã thử

| Việc | Kết quả |
|---|---|
| Lập báo giá 50 bao | Tồn, doanh thu, số đơn không đổi |
| Giao 30 rồi 20 | Tồn trừ 30, rồi 20; báo giá đủ |
| Tăng giá, giảm giá bán sau khi đã hứa | Vẫn theo giá đã hứa; hàng ngoài báo giá theo giá mới |
| Giao quá số còn lại, kể cả chia hai dòng | Từ chối, không có đơn |
| Hai quầy cùng giao phần cuối | Đúng một đơn thành công |
| Thu ngân ghi giá thấp; quản lý khi chủ tắt quyền; giá cao hơn giá bán | Từ chối cả ba |
| Quá hạn chưa giao; quá hạn đã giao một chuyến; đã kết thúc | Từ chối; bán được; từ chối |
| Gửi lại đúng báo giá; cùng mã, khác nội dung | Một bản; từ chối |
| Hủy đơn chưa thu của một chuyến | Số còn lại tăng lại đúng phần đó |
| Bán cho khách khác khách trên báo giá | Từ chối |
| Cửa hàng khác, quán khác; bếp, phục vụ | Không thấy; từ chối |
| Đọc danh sách nhiều báo giá | Số câu lệnh không tăng |
| Một chuyến 8.000 đơn vị ở Quầy; mang đi 1.000 | Được; từ chối |

Kết quả: `SalesQuoteIT` 12/12; `e2e/quotes.spec.ts` hai ca, ở hai cỡ màn.

**Lỗi thấy khi chụp ảnh hướng dẫn, đã sửa:** một dòng đơn chỉ bán tối đa 999, nên 8.000 viên gạch phải tách thành 9 đơn. Đã nới lên 99.999 cho hàng bán ở Quầy, kèm mốc giá sỉ. Món gọi tại bàn, mang đi giữ 999.

## Chưa thử, chưa làm
- Bản in mới xem trên màn hình, **chưa in ra giấy thật**.
- Không giữ chỗ hàng trong kho, không sửa báo giá đã lập, không nhận hàng bán theo cân.
- Nợ theo công trình (thêm 28/12/2026) tính tiền trả vào khoản cũ trước. Chưa chọn được là khách trả cho công trình nào.
- Khách trả hàng không mở lại số còn phải giao.
- Giá trị pháp lý của báo giá, lúc lập hóa đơn khi giao nhiều lần: chưa xác minh.

# 62. Giá theo nhóm khách

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CAT-11](../specs/CAT-11-gia-theo-nhom-khach.md) · **Cách dùng:** [bài 26](../huong-dan/26-gia-theo-nhom-khach.md) · **Kết luận: đạt 10 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ lập nhóm, đặt mức giảm và giá riêng → xếp khách vào nhóm → thu ngân chọn khách ở Quầy → giỏ đổi giá → thu → bill có sẵn khách, tích điểm → báo cáo ghi tiền đã bớt theo người bán.

## Đã thử

| Việc | Kết quả |
|---|---|
| Giảm 10%, món 45.500; món có giá riêng 38.000 | 40.950; 38.000 |
| Đang có lịch giảm, giá sỉ rẻ hơn; giá riêng cao hơn giá thường | Lấy giá thấp nhất |
| Hàng cân 185.000 ₫/kg, giảm 10%, 500 g | 83.250 ₫ |
| Đơn Shopee kèm khách | Từ chối |
| Gửi lại đúng đơn; cùng mã đơn, khác khách | Một đơn; từ chối |
| Bỏ, đổi khách của bill có giá nhóm | Từ chối |
| Thu ngân lập nhóm, xếp khách vào nhóm; quản lý khi chỉ chủ đặt giá | Từ chối |
| Nhật ký khi đổi mức, đổi nhóm của khách | Có trước và sau, không có tên hay số điện thoại |
| Khách, nhóm của quán khác; khách đã xóa dữ liệu | Không thấy |
| Chủ sửa giá lúc Quầy đang mở, thu ngân bấm thu | Dừng, báo tổng mới; bấm lại mới thu |
| Khách trả hàng mua theo giá nhóm | Tiền đã bớt trong báo cáo giảm theo |
| Đổi hàng của đơn giá nhóm | Món lấy thay cũng theo giá nhóm |

Kết quả: `PriceGroupIT` 11/11; `e2e/price-groups.spec.ts` ở hai cỡ màn.

## Chưa thử, chưa làm
- Cảnh báo R14 (28/12/2026) chỉ thấy khi một khách có nhiều bill trong ngày. Chia ra nhiều khách sỉ khác nhau thì phải xem báo cáo Nhân viên, số ở đó đã trừ hàng trả.
- Bán tại bàn, mang đi, QR, web chưa áp giá nhóm.
- Cách niêm yết khi một món có nhiều mức giá: chưa xác minh.

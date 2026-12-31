# 54. Khách không gọi được món đã hết theo kho

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [INV-9](../specs/INV-9-tu-bao-het-theo-kho.md) · **Cách dùng:** [hướng dẫn 7, phần 11](../huong-dan/7-kho.md#11-hết-trong-kho-thì-khách-không-gọi-được) · **Kết luận: đạt 7 tiêu chí, chờ người review**

## Quy trình
Chủ quán bật công tắc → nguyên liệu không đủ một phần thì trang khách báo hết → nhân viên thấy nhãn, vẫn bán được → nhập hàng thì món có lại.

## Đã thử

| Việc | Kết quả |
|---|---|
| Công tắc tắt (mặc định), tồn âm | Khách vẫn gọi được |
| Bật, tồn 50 g, một phần cần 100 g | Trang khách không có nút thêm; gửi thẳng API bị từ chối, bếp không nhận gì |
| Nhân viên gọi món đó | Thấy **Kho báo hết**, gửi bếp được |
| Nhập thêm 5 kg | Khách gọi lại được ngay |
| Nguyên liệu chưa từng ghi sổ | Không làm món báo hết |
| Tùy chọn, combo thiếu nguyên liệu | Chỉ tùy chọn đó hết; combo chứa món thiếu thì hết |
| Hàng đang giữ cho đơn web | Tính là không còn |
| Cửa hàng khác | Không bị ảnh hưởng |

Kết quả: `ShortageIT` 5/5, `e2e/shortage.spec.ts` ở hai cỡ màn. Đã xem ảnh màn gọi món và Thực đơn ở máy tính, điện thoại.

## Giới hạn
- Hai khách gửi cùng lúc phần cuối thì cả hai đều được nhận, đúng như đặc tả.
- Chưa thử với sổ kho của quán thật. Sổ sai thì khách thấy hết trong khi bếp còn hàng, nên mặc định tắt.

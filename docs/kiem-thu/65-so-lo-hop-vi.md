# 65. Số lô, nhập theo hộp và vỉ

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [INV-12](../specs/INV-12-so-lo-va-don-vi-nhieu-bac.md) · **Cách dùng:** [bài 7, mục 10](../huong-dan/7-kho.md), [bài 12, mục 1](../huong-dan/12-ban-le.md) · **Kết luận: đạt 10 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Nhập hàng, ghi hạn rồi số lô → khi có thu hồi, chủ hoặc quản lý tra số lô → thấy cửa hàng nào còn bao nhiêu → gỡ khỏi kệ, lập phiếu xuất như thường.

## Đã thử

| Việc | Kết quả |
|---|---|
| Ghi " ab  12 ", gửi lại "AB 12" | Một đợt, mang "AB 12" |
| Cùng mã phiếu, khác số lô | Từ chối |
| Số lô không kèm hạn; dài 41 ký tự; toàn dấu cách | Từ chối; từ chối; coi như không ghi |
| Tra một phần số lô | Ra cả đợt nhập, đợt chuyển kho, đợt ghi riêng, đợt đã bán hết, đợt đã bỏ; đúng nhà cung cấp và cửa hàng gửi |
| Số còn khi tra so với danh sách hạn | Bằng nhau |
| Quản lý một cửa hàng; quán khác | Chỉ thấy cửa hàng mình; không thấy gì |
| Thủ kho, bếp, thu ngân tra lô | Từ chối; thủ kho vẫn tìm được ở danh sách hạn, không thấy số |
| Gõ `%%`, `__`; gõ 1 ký tự | Không ra gì; từ chối |
| Vỉ 10, hộp 100 cùng quy về viên; bán 1 hộp và 2 vỉ từ 234 viên | Còn 114 viên |
| Ngừng bán hộp; đổi định lượng vỉ thành 12 | Hết quy cách hộp; vỉ là 12 |
| Nhập "2 hộp" trên màn hình | Sổ ghi 200 viên |
| Kiểm kê "1 hộp", lẻ 27 | Sổ ghi 127 viên |
| Một phiếu nhập 10 lô AB 1 và 20 lô AB 2, theo đơn đặt 30, ghi giá 600.000 ₫ rồi sửa thành 900.000 ₫ | Hai đợt 10 và 20; sổ kho một dòng 30; giá vốn 20.000 rồi 30.000 ₫; nợ 900.000 ₫ |
| Hai lô trùng cả hạn lẫn số lô, hoặc hai dòng cùng hàng ở phiếu kiểm kê | Bị từ chối, database cũng chặn |
| Sửa số lô thẳng ở database | Bị chặn |
| Tra lô, xem tồn khi có nhiều hàng hơn | Số câu lệnh không tăng |

Kết quả: `LotIT` 9/9; `e2e/lots.spec.ts` hai ca, ở hai cỡ màn.

## Chưa thử, chưa làm
- Không biết khách nào đã mua lô nào. Số còn của từng lô là ước tính như hạn dùng.
- Nhận hàng chuyển, ghi hạn cho hàng có sẵn: vẫn mỗi lần một lô cho một hàng.
- Gạch, sơn theo lô màu (không có hạn) chưa ghi được số lô.
- Nghĩa vụ truy xuất, thu hồi theo từng ngành: chưa xác minh.

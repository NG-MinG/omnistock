# 11. Ảnh món và nguyên liệu, 23/12/2026

**Kết luận: đạt.** 27/27 bước nghiệm thu đúng. Chưa thử với kho ảnh của nhà cung cấp thật và ảnh chụp từ điện thoại của quán.

Đặc tả: [CAT-4](../specs/CAT-4-anh-mon-nguyen-lieu.md) · Kịch bản: `infra/local/acceptance/10-anh.ts` · Cách dùng: [thực đơn](../huong-dan/2-thuc-don.md), [kho](../huong-dan/7-kho.md)

## Đã kiểm

| Nhóm | Kết quả |
|---|---|
| Gửi trùng | Ba lần cùng lúc ra một mã, database một dòng |
| Riêng tư | Vị trí chụp trong ảnh bị xóa; nhân viên và khách không thấy ảnh gốc |
| Tệp xấu | Tệp chữ đổi đuôi, ảnh cắt cụt, quá 2 MB đều bị từ chối, không để lại gì |
| Quyền | Chủ quán, quản lý mọi cửa hàng: được. Quản lý một chi nhánh, phục vụ, thủ kho: 403. Không đăng nhập: 401 |
| Hai quán | Cùng ảnh ra hai mã; không gắn được, không đọc được bằng mã của quán khác |
| Hiển thị | Thực đơn, gọi món, trang khách, tồn kho có ảnh; bỏ ảnh thì về hình vẽ |
| Rớt mạng lúc gửi ảnh | Ảnh đã chọn còn nguyên, bấm lại là xong |

## Lỗi tìm thấy khi kiểm
- Kho ảnh ở máy dev đọc thêm cấu hình AWS riêng của người ngồi máy. Khóa dùng để ghi ảnh không lấy từ đó, nhưng đã chặn hẳn.

## Chưa kiểm
- Nhà cung cấp kho ảnh thật, tốc độ tải ảnh qua 4G.
- Ảnh HEIC của iPhone khi mở bằng máy tính Windows: trình duyệt không đọc được thì máy báo chọn ảnh khác.
- Ảnh phản cảm hoặc chép của người khác: không tự phát hiện được, chỉ biết ai tải.

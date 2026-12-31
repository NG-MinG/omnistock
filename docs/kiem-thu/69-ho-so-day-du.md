# 69. Hồ sơ đầy đủ

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-13](../specs/TEN-13-ho-so-day-du.md) · **Cách dùng:** [hướng dẫn 1](../huong-dan/1-mo-cua-hang-nhan-vien.md), [hướng dẫn 11](../huong-dan/11-nhap-hang.md), [hướng dẫn 15](../huong-dan/15-khach-no.md) · **Kết luận: đạt 12 tiêu chí, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình
Chủ quán điền hồ sơ khách, nhà cung cấp, nhân viên, người liên hệ → người cần thì bấm số để gọi, chép thông tin hóa đơn. Mọi mục đều bỏ trống được.

## Đã thử

| Việc | Kết quả |
|---|---|
| Lưu hồ sơ khách, đọc lại; gửi lại | Đúng từng mục; gửi lại không thêm nhật ký |
| Bản cũ của trang web lưu mà không gửi hồ sơ | Hồ sơ cũ còn nguyên |
| Mã số thuế, email sai dạng, ngày sinh ở tương lai | Từ chối |
| Xóa thông tin khách | Mọi mục mới mất, tìm tên đơn vị không ra |
| Thu ngân tìm khách bằng tên đơn vị | Ra đúng khách, không nhận email, địa chỉ, mã số thuế, ghi chú |
| Kho, thu ngân đọc nhà cung cấp | Không nhận hồ sơ |
| Quản lý sửa nhân viên không thuộc mình; phục vụ đọc danh sách | 404; 403 |
| Cho nhân viên nghỉ | Điện thoại, ghi chú mất; ngày vào làm còn |
| Đại lý đọc người liên hệ | Chỉ quán mình mở; không sửa được sau khi mở |
| Dòng cuối phiếu 5 dòng; bỏ trống | Từ chối; phiếu không có phần đó |
| Tạo quán tập huấn | Không chép điện thoại, ghi chú, người liên hệ |

Test nằm ở `FullProfileIT` và `e2e/profiles.spec.ts` (2 ca, hai cỡ màn).

## Lỗi tìm thấy và đã sửa
- Sửa người liên hệ, đóng rồi mở lại ngay thì hộp thoại hiện bản cũ, lưu tiếp là ghi đè mất bản mới. Nay luôn đọc mới khi mở.

## Chưa làm
- Căn cứ pháp lý và thời hạn giữ hồ sơ: chờ luật sư (L10).
- Dòng cuối phiếu mới xem trên màn hình, chưa in ra giấy thật.

# Phần 42: Đại lý vào xem để hỗ trợ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAR-2](../specs/PAR-2-dai-ly-ho-tro.md) · **Cách dùng:** [hướng dẫn 1, mục 4](../huong-dan/1-mo-cua-hang-nhan-vien.md#4-đại-lý-của-quán), [hướng dẫn 14, mục 5](../huong-dan/14-dai-ly.md#5-vào-xem-để-hỗ-trợ) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Đại lý gọi API của quán khi chưa được phép → bị từ chối → chủ quán cho xem 4 giờ, bấm hai lần → một quyền → đại lý thấy thực đơn, cửa hàng, không có nút sửa → chủ quán thấy ai đã xem phần nào → bấm **Tắt ngay** → lần tải kế tiếp của đại lý bị từ chối.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC11 | `SupportAccessIT`, 14 ca. Một ca tự duyệt mọi đường dẫn đọc của hệ thống, nên đường dẫn thêm sau này mà lọt ra cho đại lý thì test đỏ | Đạt, 14/14 |
| Luồng trên trình duyệt | `e2e/support-plan.spec.ts`, máy tính và điện thoại | Đạt, 2/2 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`, nhóm gói và hỗ trợ | Đạt |

## Lỗi tìm được khi kiểm, đã sửa
- Đại lý được phép mà danh sách cửa hàng rỗng: câu truy vấn chạy ngoài transaction nên RLS trả 0 dòng.
- Hàng "Gói và hỗ trợ" dính sát mép tấm trắng, lệch với các hàng phía trên.

## Chưa có
- Đại lý xem đơn, tiền, kho: cố ý không làm.
- Người của Omnistock vào xem.
- Điều khoản bảo mật trong hợp đồng đại lý: **chưa xác minh**, hỏi luật sư.

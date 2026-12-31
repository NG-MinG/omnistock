# Phần 43: Gói cước

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [TEN-4](../specs/TEN-4-goi-cuoc.md) · **Cách dùng:** [hướng dẫn 1, mục 7](../huong-dan/1-mo-cua-hang-nhan-vien.md#7-gói-omnistock-của-quán), [hướng dẫn 8, mục 5](../huong-dan/8-van-hanh-omnistock.md#5-ghi-gói-cước) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử
Gói đã quá hạn hơn 7 ngày → chủ quán thêm cửa hàng bị từ chối, vẫn xem được → người vận hành ghi 2.400.000 ₫, bấm hai lần → một dòng → chủ quán làm tiếp được ngay, lúc này chỉ còn vướng mức một cửa hàng → người vận hành hủy dòng ghi nhầm → quán quay về gói trước, lại chỉ xem được.

Quán quá hạn khi còn bàn đang mở: vẫn thu tiền, đóng bàn, đóng ca được; không mở bàn mới, không thêm món được.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC12 | `PlanIT`, 10 ca, và `PlanTest` cho các mốc ngày | Đạt |
| Luồng trên trình duyệt | `e2e/support-plan.spec.ts`, máy tính và điện thoại | Đạt, 2/2 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`, nhóm gói và hỗ trợ | Đạt |

## Chưa có
- Thu tiền tự động, bảng giá, hóa đơn cho phí thuê bao.
- Đối chiếu khoản đã ghi với sao kê ngân hàng của Omnistock: đang làm tay.
- 7 ngày chờ và 14 ngày nhắc trước là **giả định**, chưa hỏi quán nào.
- Điều khoản báo trước, thời gian giữ dữ liệu khi ngừng dịch vụ: **chưa xác minh**, hỏi luật sư.

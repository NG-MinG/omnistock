# Phần 44: Hoa hồng đại lý

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAR-3](../specs/PAR-3-hoa-hong-dai-ly.md) · **Cách dùng:** [hướng dẫn 14, mục 6](../huong-dan/14-dai-ly.md#6-hoa-hồng), [hướng dẫn 8, mục 6](../huong-dan/8-van-hanh-omnistock.md#6-hoa-hồng-cho-đại-lý) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ)**

## Quy trình đã thử, số tính tay
Mức 20%, quán đóng 4.800.000 ₫ → khoản 960.000 ₫, giữ 45 ngày. Đủ ngày và quán có bán → trả 960.000 ₫, ghi hai lần → một lần trả.

Lần đóng tiền đó bị hủy sau khi đã trả. Quán đóng tiếp 1.000.000 ₫ (hoa hồng 200.000 ₫) → 200.000 − 960.000 nhỏ hơn 0 nên chưa trả gì. Đóng thêm 4.800.000 ₫ → 200.000 + 960.000 − 960.000 = **200.000 ₫** phải trả. Tổng đã trả 1.160.000 ₫, đúng bằng 200.000 + 960.000 ₫ của hai lần đóng tiền còn hiệu lực.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC12 | `CommissionIT`, 9 ca, gồm hai người cùng ghi trả, đại lý khác, sửa sổ bằng SQL bị từ chối | Đạt, 9/9 |
| Luồng trên trình duyệt | `e2e/commission.spec.ts`, máy tính và điện thoại | Đạt, 2/2 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`, nhóm hoa hồng, ba cỡ | Đạt |

Test không chờ 45 ngày thật: ngày của khoản được lùi bằng quyền quản trị database, thứ ứng dụng không có. Vì vậy trên trình duyệt mới thử tới chỗ máy chủ từ chối khi số lệch, **chưa thử bấm trả thành công**.

## Lỗi tìm được khi kiểm, đã sửa
- Hai kiểu dữ liệu trùng tên với phần đối soát sàn, làm màn đối soát nhận sai kiểu mà test API không báo. Đã đổi tên và thêm ca kiểm mọi kiểu trong API có tên riêng.
- Một ca đặt bàn cũ thỉnh thoảng đỏ vì đồng hồ container lệch máy vài mili giây.

## Chưa có
- Tự chuyển tiền, mức theo bậc, theo quán.
- Khấu trừ thuế, chứng từ hoa hồng: **chưa xác minh**, hỏi kế toán.
- Ép người ghi tiền quán đóng khác người trả hoa hồng.

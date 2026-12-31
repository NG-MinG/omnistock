# Phần 46: Khách báo "bill này sai"

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [RSK-3](../specs/RSK-3-khach-bao-bill-sai.md) · **Cách dùng:** [hướng dẫn 4, mục 5](../huong-dan/4-khach-quet-qr.md#5-khách-báo-bill-sai) · **Kết luận: đạt, chờ người review (mức Vàng)**

## Quy trình đã thử
1. Khách gọi phở 50.000 ₫, quán thu đủ rồi đóng bàn → điện thoại khách hiện "Quán ghi bill của bạn là 50.000 ₫". Khách báo bị đòi 80.000 ₫, bấm hai lần → một lời báo → chủ quán thấy cả hai số ở **Cảnh báo**.
2. Hủy hết món rồi đóng bàn → khách thấy **0 ₫** và báo được. Cảnh báo ghi cả người xin hủy lẫn người duyệt.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC8 | `BillReportIT`, 9 ca, gồm hai điện thoại báo cùng lúc, lượt khách sau cùng bàn | Đạt, 9/9 |
| Gọi món bằng QR, cảnh báo cũ vẫn đúng | `GuestOrderingIT`, `RiskIT` | Đạt, 32/32, không sửa ca nào |
| Luồng trên trình duyệt | `e2e/guest.spec.ts`, ca "khách báo bill sai", máy tính và điện thoại | Đạt, 2/2 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: phiếu báo, bàn vừa đóng, đã báo, cảnh báo | Đạt |

## Chưa có
- Quán trả lời khách ngay trên trang; báo ngay cho chủ quán qua Zalo.
- QR trên phiếu tạm tính giấy, cho khách chưa quét mã bàn.
- Nhân viên dùng điện thoại đã xác nhận ở bàn để báo trước, làm khách không báo được nữa: chưa chặn.

# Phần 41: Tiền cọc

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [PAY-7](../specs/PAY-7-tien-coc.md) · **Cách dùng:** [hướng dẫn 20](../huong-dan/20-tien-coc.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ) và kế toán**

## Quy trình đã thử
Chưa mở ca thì không nhận được cọc → mở ca, nhận cọc 300.000 ₫, bấm hai lần → một khoản → bill 200.000 ₫ trừ cọc, trả đủ → trả lại khách 100.000 ₫, quản lý duyệt → đóng ca đếm 200.000 ₫, khớp.

Khách đặt bàn đã cọc 500.000 ₫ rồi không tới → quản lý giữ cọc, bắt ghi lý do → két không đổi.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm bằng | Kết quả |
|---|---|---|
| AC1–AC11 | `DepositIT`, 14 ca, gồm hai máy cùng trừ một khoản, tenant khác, sửa sổ bằng SQL bị từ chối, đếm câu lệnh | Đạt, 14/14 |
| Luồng trên trình duyệt | `e2e/deposit.spec.ts`, 2 ca, máy tính và điện thoại | Đạt, 4/4 |
| Màn hình với dữ liệu xấu | `preview/screens.spec.ts`: danh sách ở ba cỡ, phiếu nhận, sổ một khoản, trống, thẻ duyệt | Đạt |

## Lỗi tìm được khi kiểm, đã sửa
- Phần "Ca" vẫn hiện bên dưới khi đang xem "Tiền cọc".
- Hộp xem một khoản cọc bị cắt mép phải khi tên khách dài.

## Chưa có
- Cọc bằng chuyển khoản (chờ P0-13), khách tự đặt cọc qua web, in biên nhận (chờ P0-12).
- Mức cọc tối đa phải chủ quán duyệt: hiện không giới hạn.
- Cọc không gắn lần đặt bàn mà trừ vào bill người khác: sổ có ghi, không có cảnh báo. Cọc có gắn thì có luật R13 ([phần 6](6-canh-bao-bao-tin.md)).
- Cách hạch toán cọc bị giữ, và lập hóa đơn lúc nhận cọc hay lúc bán: **chưa xác minh**, hỏi kế toán.

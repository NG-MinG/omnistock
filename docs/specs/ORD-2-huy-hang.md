# ORD-2: Hủy hàng trong đơn đang mở

**Mức rủi ro:** Đỏ · **Trạng thái:** tách từ đặc tả bán tại bàn cũ khi bỏ phần quán ăn ([ADR-0015](../adr/0015-chi-ban-le-da-kenh.md)), 31/12/2026. Chờ người review.

Hoàn tiền sau khi đã thu: [PAY-1](PAY-1-thu-tien-mat-va-ca.md). Đổi, trả hàng: [ORD-6](ORD-6-doi-tra-hang.md).

## Quy tắc
1. Hàng đã vào đơn thì không sửa số lượng. Thêm là lượt mới, bớt là xin hủy, có lý do.
2. Chủ, quản lý, thu ngân, bán hàng xin được. Chỉ **chủ hoặc quản lý** duyệt; người xin không tự duyệt, trừ ngoại lệ một chủ ở [08, mục 9](../08-nghiep-vu-chuan.md#9-ai-được-làm-gì).
3. Tổng tiền chỉ đổi khi được duyệt. Duyệt xong, hàng chưa giao về kho.
4. Mỗi dòng một yêu cầu đang chờ. Xin hủy một phần thì dòng tách làm hai.
5. Khách đã trả tiền món đó thì phải hoàn tiền trước (409 `REFUND_FIRST`).
6. Mỗi lần xin, duyệt, từ chối là một dòng nhật ký, trong cùng transaction.

## Hủy trước, duyệt sau
Mặc định tắt, chủ cửa hàng bật ở Thiết lập ([TEN-9](TEN-9-cau-hinh.md)). `PUT /stores/{s}/cancel-requests/{id}/applied`, đủ mọi điều kiện mới được:

- đúng người đã xin, đã chờ đủ lâu (mặc định 2 phút);
- đơn chưa in tạm tính;
- tiền dòng hàng không quá mức (mặc định 100.000đ);
- người đó chưa quá số lần trong ngày kinh doanh (mặc định 2).

Thiếu thì 409 `NEEDS_APPROVAL`, `TOO_EARLY`, `TOO_MANY_LATE` hoặc `NOT_YOUR_REQUEST`. Hàng rời đơn ngay, yêu cầu vẫn nằm ở Cần duyệt. Không đồng ý thì chỉ ghi lại, đơn không đổi.

## Tiêu chí chấp nhận
- AC1. Thu ngân, bán hàng không duyệt được yêu cầu nào.
- AC2. Duyệt hai lần thì hủy một lần. Từ chối thì đơn giữ nguyên.
- AC3. Gửi lại cùng UUID, cùng nội dung: không thêm yêu cầu. Khác nội dung: 409.
- AC4. Còn yêu cầu đang chờ thì đơn chưa đóng được.
- AC5. Hủy làm tổng đơn nhỏ hơn số đã thu: 409.
- AC6. Chi nhánh khác, tenant khác: 404.

## Lạm dụng
- Thu tiền mặt rồi hủy: hủy sau in tạm tính sinh cảnh báo R1, tỷ lệ hủy cao sinh R2 ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)).
- Chờ hết giờ rồi hủy trước để lấy tiền: chặn bằng mức tiền, số lần, không áp cho đơn đã in. Rủi ro còn lại là vài món rẻ mỗi ngày, vì vậy mặc định tắt.

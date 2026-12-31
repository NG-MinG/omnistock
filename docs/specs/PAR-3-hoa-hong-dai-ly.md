# PAR-3: Hoa hồng đại lý

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, RLS, migration)

## Vấn đề
Đại lý mang quán tới nhưng không biết được bao nhiêu, bao giờ nhận. Omnistock tính tay từ danh sách đóng tiền, dễ trả hai lần, hoặc trả cho khoản sau đó bị hoàn.

## Phạm vi
Làm: đặt mức hoa hồng cho từng đại lý; tự tính từ mỗi lần quán đóng tiền; giữ một thời gian; ghi lần đã chuyển tiền cho đại lý; trừ lại khi lần đóng tiền bị hủy.
Không làm: tự chuyển tiền; mức theo bậc, theo quán; khấu trừ thuế; hóa đơn; nhiều tầng đại lý (có rủi ro bị xem là đa cấp, không làm).

## Quyết định
- **Chỉ tính trên tiền thuê bao đã thu** (TEN-4). Không tính trên doanh thu, số đơn hay mốc mở quán. Dùng thử 0 ₫ thì không có hoa hồng.
- **Mức chép vào từng khoản lúc ghi tiền.** Đổi mức chỉ áp cho lần đóng tiền sau. Mức là số nguyên 0–50%, tính tròn xuống đồng.
- **Giữ 45 ngày** kể từ ngày ghi tiền (F-33 yêu cầu 30–60). Con số là giả định.
- **Quán phải có bán hàng** từ ngày đóng tiền trở đi thì mới trả. Quán đang bị khóa thì chờ.
- **Lần đóng tiền bị hủy**: chưa trả thì khoản hoa hồng mất; đã trả thì trừ vào lần trả kế tiếp.
- **Hệ thống tính số phải trả**, người vận hành chuyển khoản rồi ghi lại đúng số đó kèm mã giao dịch. Không sửa được số, không trả một phần.
- **Lần trả đã ghi thì không hủy được**, vì là chứng từ. Ghi trước khi chuyển là lỗi thao tác: chuyển nốt đúng số đó.
- **Đại lý thấy tiền quán đóng cho Omnistock**, vì cần để đối chiếu. Màn Cửa hàng nói rõ điều này với chủ quán.

## Trạng thái một khoản

| Trạng thái | Khi nào |
|---|---|
| Đang giữ | Chưa đủ 45 ngày |
| Chờ quán bán | Đủ ngày nhưng quán chưa bán từ lúc đóng tiền |
| Chờ quán mở lại | Quán đang bị khóa |
| Trả được | Đủ mọi điều kiện |
| Đã trả | Nằm trong một lần trả |
| Đã hủy | Lần đóng tiền bị hủy trước khi trả |
| Sẽ trừ lại → Đã trừ lại | Lần đóng tiền bị hủy sau khi trả |

Trạng thái **suy ra** mỗi lần đọc, không lưu, nên không có việc chạy nền nào quên đổi.

## Tiêu chí chấp nhận
- AC1. Quán của đại lý mức 20% đóng 4.800.000 ₫ → một khoản 960.000 ₫, đang giữ. Gửi lại → vẫn một khoản.
- AC2. Quán mở trực tiếp, đóng 0 ₫, hoặc mức 0% → không có khoản nào.
- AC3. Đổi mức → khoản cũ không đổi.
- AC4. Chưa đủ ngày, quán chưa bán, hoặc quán bị khóa → không nằm trong số trả được.
- AC5. Ghi lần trả đúng số → các khoản chuyển thành đã trả, số trả được về 0. Gửi lại → một lần trả. Hai người cùng ghi → một lần thành công.
- AC6. Số gửi lên khác số hệ thống đang tính → 409 `PAYOUT_CHANGED`, không ghi gì.
- AC7. Hủy lần đóng tiền chưa trả → khoản đã hủy. Đã trả → trừ vào lần trả sau, đúng một lần.
- AC8. Phần trừ lại lớn hơn phần trả được → số phải trả là 0, phần còn lại chờ kỳ sau.
- AC9. Đại lý chỉ thấy khoản của mình; quán không thấy khoản nào; đại lý khác 0 dòng ở tầng database.
- AC10. Chỉ người vận hành qua hai lớp đặt mức, ghi lần trả. Đại lý bị khóa → 409 `PARTNER_SUSPENDED`.
- AC11. Đổi mức, ghi lần trả có nhật ký trong chuỗi của đại lý. Lần trả không sửa, không xóa được bằng SQL của ứng dụng.
- AC12. Tổng các số luôn khớp: tổng đã trả bằng tổng các dòng của mọi lần trả.

## Ca lỗi
Hủy tiền đúng lúc đang ghi lần trả: khoản được trả rồi thành "sẽ trừ lại" ở kỳ sau, không mất đồng nào.

## Lạm dụng
- **Đại lý mở quán ảo rồi tự đóng tiền:** hoa hồng luôn nhỏ hơn tiền đóng, nên lỗ.
- **Đóng tiền, nhận hoa hồng, đòi hoàn:** giữ 45 ngày, sau đó trừ lại.
- **Người vận hành ghi khống tiền đóng để đại lý quen có hoa hồng:** có nhật ký, có số tiền, có 45 ngày để đối chiếu sao kê. Người ghi tiền và người trả hoa hồng nên là hai người; hệ thống **chưa ép**.
- **Người vận hành nâng mức rồi hạ lại:** nhật ký giữ cả hai lần, từng khoản giữ mức của nó.

## Dữ liệu và API
V43: `tenant.commission_percent`; `commission` (thuộc quán, khóa theo lần đóng tiền; đại lý đọc được dòng mang `partner_id` của mình, thuộc ngoại lệ thứ tư); `partner_payout`, `partner_payout_line` (thuộc đại lý, chỉ thêm); khung nhìn `partner_commission` suy ra trạng thái, chạy bằng quyền người gọi nên vẫn qua RLS.

- `GET /api/v1/partner/commissions`
- `GET /api/v1/platform/partners/{id}/commissions`
- `PUT /api/v1/platform/partners/{id}/commission-rate` với `{"percent": 20}`
- `PUT /api/v1/platform/partners/{id}/payouts/{payoutId}` với `{"amount": 960000, "reference": "FT2612…"}`

## Pháp lý
Khấu trừ thuế khi trả hoa hồng cho cá nhân, chứng từ giữa Omnistock và đại lý: **chưa xác minh**, hỏi kế toán. Số trên màn hình là số trước thuế.

## Phát hành
Chỉ thêm. Mức mặc định 0% nên không ai có hoa hồng cho tới khi được đặt mức. Lần đóng tiền ghi trước lúc đặt mức không được tính.

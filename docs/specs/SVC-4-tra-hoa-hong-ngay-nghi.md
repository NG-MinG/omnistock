# SVC-4: Mức hoa hồng theo dịch vụ, chốt hoa hồng, ngày nghỉ của thợ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền trả cho người làm, migration, quyền) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
[SVC-2](SVC-2-nguoi-lam-hoa-hong.md) tính được hoa hồng nhưng còn ba chỗ chủ tiệm phải ghi sổ tay: nhuộm trả 20%, gội trả 40% cho cùng một thợ; kỳ nào đã trả, kỳ nào chưa; hôm nào thợ nghỉ thì đừng nhận khách cho người đó.

## Phạm vi
**Làm:** mức riêng cho từng dịch vụ của từng người; chốt hoa hồng một kỳ và ghi đã trả; ngày nghỉ hằng tuần và ngày nghỉ lẻ, chặn khi ghi lịch hẹn.

**Không làm:** lương cứng, thưởng theo bậc, tạm ứng, thuế thu nhập; tự trừ tiền trong két (trả từ két thì ghi Chi khác ở ca như mọi khoản chi); ca làm theo giờ; chia một dịch vụ cho nhiều người.

## Quy tắc
1. Người làm có mức chung, và tối đa 100 mức riêng theo dịch vụ. Có mức riêng thì lấy mức riêng, kể cả 0%. Mức chụp vào đơn lúc ghi như SVC-2.
2. Chốt là ghi: người này, từ ngày A đến hết ngày B, đã trả đúng số hoa hồng máy tính ra. **Người chốt không tự gõ số tiền.** Số đang xem khác số máy chủ tính thì dừng.
3. Lần đầu chọn ngày bắt đầu. Từ lần sau, kỳ mới luôn bắt đầu ngay sau kỳ trước, nên không ngày nào bị trả hai lần hay bị sót.
4. Chỉ chốt tới hết hôm qua. Cửa hàng còn đơn chưa đóng của những ngày đó thì chưa chốt được, vì số còn đổi.
5. Khoản hoàn tiền sau khi chốt rơi vào kỳ sau, vì hoa hồng trừ theo ngày hoàn.
6. Đã chốt thì không đổi được người làm của dịch vụ trong kỳ đó, cả khi thêm lẫn khi bớt cho người đã chốt.
7. Chốt nhầm thì hủy lần chốt **gần nhất**. Không xóa dòng, có nhật ký.
8. Hoa hồng cả kỳ là số âm (hoàn nhiều hơn làm) thì chưa chốt, chọn kỳ dài hơn.
9. Ngày nghỉ gồm thứ trong tuần và tối đa 60 ngày lẻ. Ghi lịch hẹn cho thợ vào ngày nghỉ bị từ chối. Đặt ngày nghỉ trùng ngày thợ đang có khách hẹn cũng bị từ chối. Không chặn bán ở quầy: thợ nghỉ vẫn có thể vào làm.

## Quyền
Mức hoa hồng, chốt, hủy chốt, ngày nghỉ: chủ, quản lý. Thu ngân thấy ngày nghỉ để hẹn khách, không thấy mức và số đã trả. Vai trò khác: không thấy.

## Tiêu chí chấp nhận
- AC1. Mức chung 30%, cắt tóc riêng 50% → cắt tóc 80.000 được 40.000, gội 50.000 được 15.000. Mức riêng 0% → 0.
- AC2. Mức riêng cho hàng không phải dịch vụ → 409 `NOT_A_SERVICE`. Trùng dịch vụ → 400.
- AC3. Chốt kỳ → số đã trả bằng đúng hoa hồng ở báo cáo của kỳ đó. Gửi lại cùng mã → một lần. Cùng mã khác nội dung → 409 `PAYMENT_REUSED`.
- AC4. Số gửi lên khác số máy chủ → 409 `AMOUNT_CHANGED`.
- AC5. Chốt tới hôm nay → 409 `DAY_NOT_OVER`. Còn đơn mở trong kỳ → 409 `ORDERS_OPEN`, nêu tên đơn.
- AC6. Lần hai không nối tiếp lần một → 409 `PERIOD_NOT_NEXT`. Hai người cùng chốt một kỳ → đúng một lần được.
- AC7. Đổi người làm của đơn trong kỳ đã chốt → 409 `COMMISSION_PAID`. Hủy chốt rồi thì đổi được.
- AC8. Hủy lần không phải gần nhất → 409 `NOT_LATEST`. Hủy hai lần → một dòng nhật ký.
- AC9. Ghi lịch vào ngày nghỉ → 409 `WORKER_DAY_OFF`. Đặt ngày nghỉ khi đang có khách hẹn hôm đó → 409 `WORKER_BUSY`.
- AC10. Thu ngân xem hay chốt → 403; đọc danh sách người làm không có mức riêng. Cửa hàng khác, tenant khác → 404. Role ứng dụng không xóa được lần chốt.

## Ca lỗi
Gửi hai lần: AC3. Hai người cùng chốt, hoặc vừa chốt vừa đổi người làm: cả hai khóa dòng người làm trước khi kiểm. Khóa: đơn → người làm → nhật ký.

## Lạm dụng
- **Quản lý** chốt số cao hơn cho người nhà: không gõ được số; mức thay đổi có nhật ký trước và sau (SVC-2).
- **Quản lý** ghi đã trả nhưng giữ tiền: máy không biết tiền đã tới tay thợ chưa. Chủ hỏi thợ theo danh sách các lần chốt, có tên người ghi và ngày ghi.
- **Quản lý** hủy chốt để đổi người làm rồi chốt lại: từng bước nằm trong nhật ký.
- **Khách, partner, tenant khác** không có đường vào.

## Dữ liệu và API
V77: `service_worker.weekly_off`, `days_off`; `worker_rate` (người, dịch vụ, mức); `worker_payment` (chỉ thêm dòng và điền `voided_at`, `voided_by`). RLS ép buộc, khóa ngoại ghép.

`GET worker-payments?workerId=`, `GET worker-payments/draft?workerId=&from=&to=`, `PUT worker-payments/{id}`, `PUT worker-payments/{id}/voided`, dưới `/api/v1/stores/{storeId}`. `ordering` mở interface đọc hoa hồng một kỳ; `appointment` giữ lần chốt.

## Dữ liệu cá nhân và pháp lý
Thu nhập và ngày nghỉ của người làm: chỉ chủ, quản lý xem thu nhập. Khấu trừ thuế, chứng từ chi trả: **chưa xác minh**, màn hình nhắc đây không phải bảng lương.

## Câu hỏi còn mở
- Tiệm trả theo tuần hay theo tháng? Hiện chọn ngày tự do, tối đa 3 tháng một kỳ.

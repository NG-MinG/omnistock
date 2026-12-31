# SVC-2: Ghi ai làm dịch vụ, tính hoa hồng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền trả cho người làm, migration, quyền) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Salon, spa, tiệm sửa chữa trả tiền thợ theo dịch vụ đã làm. Hiện báo cáo chỉ biết ai *lập đơn*, không biết ai *làm*, nên chủ phải ghi sổ riêng rồi cộng tay.

## Phạm vi
**Làm:** chọn người làm cho từng dịch vụ trên đơn; phần trăm hoa hồng của từng người; báo cáo tiền dịch vụ và hoa hồng theo người, xem được từng dòng.

**Không làm:** thẻ nhiều buổi trả trước (chờ kế toán); lương, thuế thu nhập; hoa hồng theo bậc doanh số; chia một dịch vụ cho nhiều người; hoa hồng bán hàng hóa. Mức riêng theo dịch vụ và ghi đã trả nằm ở [SVC-4](SVC-4-tra-hoa-hong-ngay-nghi.md).

## Quy tắc
1. Người làm lấy từ danh sách của [lịch hẹn](SVC-1-lich-hen.md), theo từng cửa hàng. Mỗi người có một mức hoa hồng, số nguyên từ 0 tới 100 phần trăm. Chỉ chủ, quản lý đặt; thu ngân **không thấy** mức này.
2. Chỉ dòng dịch vụ mới có người làm. Không bắt buộc: dòng chưa ghi hiện ở báo cáo là "Chưa ghi người làm".
3. Mức hoa hồng và tên chụp lúc ghi. Đổi mức sau đó không đổi đơn cũ.
4. Đơn chưa đóng: người bán được ở quầy ghi hoặc đổi. Đơn đã đóng: chỉ chủ, quản lý, trong 31 ngày kể từ ngày bán; có nhật ký trước và sau, mức lấy theo mức đang đặt lúc sửa.
5. Hoa hồng một dòng = tiền khách thực trả cho dòng đó (sau món tặng, giảm giá, điểm, voucher) × phần trăm, làm tròn xuống tới đồng. Không tính phí dịch vụ, phụ thu, làm tròn tiền mặt.
6. Chỉ tính đơn đã hoàn tất, theo ngày kinh doanh của đơn. Trả lại dịch vụ thì trừ ở ngày hoàn tiền, theo mức đã chụp. Hoàn tiền không kèm phiếu trả thì chia cho các dòng theo số tiền khách còn trả ở từng dòng, rồi trừ hoa hồng phần của dòng dịch vụ.
7. Tính tiền từ lịch hẹn thì người làm của lịch được điền sẵn cho mọi dịch vụ của lịch.

## Tiêu chí chấp nhận
- AC1. Dịch vụ 80.000, mức 30% → 24.000. Đơn 80.000 + hàng 120.000 giảm 10% → dịch vụ thực thu 72.000, hoa hồng 21.600. Dịch vụ tặng → 0.
- AC2. Ghi người cho hàng hóa → 409 `NOT_A_SERVICE`. Người đã ngừng → 409 `WORKER_OFF`. Người của cửa hàng khác, tenant khác → 404.
- AC3. Gửi lại đúng đơn → một đơn. Cùng mã đơn, khác người làm → 409.
- AC4. Đổi mức từ 30 xuống 20 → đơn cũ vẫn 30.
- AC5. Thu ngân đổi người khi đơn còn mở → được; khi đã đóng → 403. Quản lý sau 31 ngày → 409 `TOO_LATE`.
- AC6. Trả lại cả dịch vụ → hoa hồng của kỳ có ngày hoàn giảm đúng số đã tính. Đơn dịch vụ 80.000 và hàng 120.000, hoàn 50.000 không kèm phiếu trả → dòng dịch vụ bớt 20.000.
- AC7. Thu ngân đọc danh sách người làm → không có mức hoa hồng; đặt mức → 403; đọc báo cáo → 403.
- AC8. Tổng "đã làm" theo người, cộng dòng chưa ghi, bằng tiền dịch vụ khách thực trả trong kỳ.
- AC9. Số câu lệnh của báo cáo không tăng theo số đơn.

## Lạm dụng
- **Thu ngân** ghi dịch vụ cho người quen để chia hoa hồng: chủ xem được từng dòng kèm đơn; sửa sau khi đóng đơn phải là quản lý và có nhật ký. Không có nguồn độc lập nào chứng minh ai thật sự làm, trừ lịch hẹn. Thợ xem lại danh sách của mình với chủ là cách đối chiếu chính.
- **Quản lý** tăng mức cho người nhà: nhật ký ghi mức trước và sau.
- **Khách, partner, tenant khác** không có đường vào.

## Dữ liệu và API
V65: `service_worker.commission_percent`; `order_line.worker_id, worker_name, commission_percent`, khóa ngoại ghép tới người làm cùng cửa hàng. `ordering` khai interface hỏi người làm, `appointment` cài đặt, vì `appointment` đã phụ thuộc `ordering`.

`PUT /stores/{id}/order-lines/{lineId}/worker`; `GET /stores/{id}/service-work?from&to[&workerId]` (bỏ trống `workerId`: dòng chưa ghi người); báo cáo bán hàng thêm mục người làm.

## Dữ liệu cá nhân và pháp lý
Thu nhập của người làm: chỉ chủ, quản lý xem. Khấu trừ thuế, hợp đồng lao động với thợ hưởng hoa hồng: **chưa xác minh**, nên màn hình chỉ ghi "hoa hồng" kèm phần trăm và số tiền làm gốc, không gọi là lương.

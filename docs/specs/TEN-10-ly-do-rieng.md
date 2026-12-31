# TEN-10: Lý do riêng của quán

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người review · **Mức rủi ro:** Vàng (chữ đi vào phiếu hủy, giảm giá, trả hàng, xuất kho; không đổi tiền hay quyền)

## Vấn đề
Lý do hủy món, giảm giá, trả hàng, xuất kho cố định trong mã. Quán nào có lý do hay gặp khác thì nhân viên phải chọn "Lý do khác" rồi gõ tay, mỗi người gõ một kiểu, chủ quán không gom lại được.

## Phạm vi
**Làm:** chủ quán thêm lý do hay gặp cho năm việc: hủy, giảm giá, trả hàng, xuất kho, chi tiền từ két. Nhân viên thấy chúng cạnh lý do có sẵn.

**Không làm:** bỏ hay đổi tên lý do có sẵn (báo cáo và cảnh báo dựa vào chúng) · lý do riêng từng cửa hàng · báo cáo theo lý do riêng.

## Quy tắc
1. Mỗi việc tối đa 6 lý do, mỗi lý do 1–40 ký tự, không trùng nhau (không phân biệt hoa thường), bỏ dấu cách thừa.
2. Chọn lý do riêng thì phiếu ghi "Lý do khác" kèm đúng chữ đó, thêm ghi chú nếu có. Vì vậy cách duyệt, trừ kho, cảnh báo **không đổi**: xuất kho theo lý do riêng luôn tính là hao hụt.
3. Phiếu giữ chữ lúc ghi. Đổi, bỏ lý do không sửa phiếu cũ.
4. Chỉ chủ quán sửa. Mọi nhân viên của quán đọc được. Dùng chung mọi cửa hàng.
5. Mỗi lần đổi có một dòng nhật ký, ghi danh sách trước và sau. Gửi lại không ghi thêm.
6. Quán tập huấn chép cả danh sách.

## Tiêu chí chấp nhận
- AC1. Chủ lưu danh sách, thu ngân đọc được đúng thứ tự; lưu lại y hệt không thêm nhật ký; lưu danh sách trống là bỏ hết.
- AC2. Quản lý, thu ngân lưu → 403. Quán khác không thấy.
- AC3. 7 lý do, lý do trống, dài 41 ký tự, trùng nhau → 400, không lưu phần nào.
- AC4. Hủy món theo lý do riêng: màn Cần duyệt hiện đúng chữ đó, không hiện "Lý do khác".
- AC5. Quán tập huấn có cùng danh sách.

## Lạm dụng
- **Nhân viên:** không sửa được danh sách; chọn lý do nào cũng phải duyệt như cũ.
- **Chủ quán đặt lý do che việc sai:** lý do không ảnh hưởng số tiền, nhật ký hay cảnh báo.
- **Tenant khác, đại lý:** RLS; vào hỗ trợ chỉ đọc như màn Thiết lập.

## Dữ liệu và API
V52: `shop_reason`, một dòng mỗi việc, RLS ép buộc. `GET /api/v1/reasons` · `PUT /api/v1/reasons/{use}`.

## Dữ liệu cá nhân
Không có. Màn hình nhắc không ghi tên khách, tên nhân viên vào lý do.

## Phát hành
Chỉ thêm bảng. Quán không đặt thì mọi màn như cũ.

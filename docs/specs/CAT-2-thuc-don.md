# CAT-2, CAT-3, CAT-4: Thực đơn, giá, báo hết món

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 22/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (giá, quyền, migration)

## Vấn đề
Quán đổi giá, thêm món, hết món liên tục. Nếu mỗi nơi giữ một bản thực đơn thì khách gọi phải món đã hết hoặc trả sai giá.

## Phạm vi
Làm: nhóm món, món, nhóm tùy chọn dùng chung nhiều món, giá chung và giá riêng từng cửa hàng, lịch sử giá, báo hết món và hết tùy chọn theo cửa hàng.

Không làm ở đây: combo, thực đơn theo giờ (làm ở [CAT-6](CAT-6-combo-thuc-don-theo-gio.md)), giá theo kênh, ảnh, bếp nhận món (DIN-3), thuế suất (chờ L5), biến thể và mã vạch (làm ở [CAT-1](CAT-1-hang-hoa-bien-the-ma-vach.md)), giá vốn (CAT-5).

## Quy tắc
1. Giá là số nguyên VND, đã gồm thuế. Gửi số lẻ thì bị từ chối, không tự làm tròn.
2. Giá đang áp dụng = giá riêng của cửa hàng, nếu không có thì giá chung. Mỗi lần đổi là một dòng mới; không sửa, không xóa giá cũ.
3. Mỗi tùy chọn chọn tối đa một lần. Nhóm có số chọn tối thiểu và tối đa.
4. Món tự thành **hết** khi một nhóm bắt buộc không còn đủ tùy chọn để chọn.
5. Không xóa món, nhóm hay tùy chọn; chỉ ngừng bán, vì đơn cũ còn trỏ tới.
6. Hai người cùng sửa: người gửi sau với bản cũ nhận 409, không âm thầm ghi đè giá.

## Quyền

| Việc | Ai |
|---|---|
| Xem thực đơn cửa hàng | Mọi nhân viên của cửa hàng đó |
| Sửa thực đơn và giá chung | Chủ; quản lý **phụ trách mọi cửa hàng** của quán |
| Đặt giá riêng | Chủ; quản lý của cửa hàng đó |
| Báo hết/còn | Chủ, quản lý, thu ngân, bếp của cửa hàng đó |

Quản lý một chi nhánh không được sửa thực đơn chung vì sẽ đổi giá của chi nhánh khác.

## Tiêu chí chấp nhận
Test: `MenuIT`.
- AC1. Tạo nhóm, tùy chọn, món rồi xem thực đơn cửa hàng thì thấy đủ và đúng thứ tự.
- AC2. Gửi lại đúng nội dung → 200, không thêm dòng giá hay nhật ký.
- AC3. Sửa bằng phiên bản cũ → 409, giá không đổi. Hai người sửa chồng nhau → đúng một người thành công.
- AC4. Giá riêng thắng giá chung; đổi giá chung không đổi giá riêng; bỏ giá riêng thì quay về giá chung; lịch sử còn đủ.
- AC5. Báo hết ở cửa hàng 1 không ảnh hưởng cửa hàng 2.
- AC6. Nhóm bắt buộc hết tùy chọn → món hết; có lại tùy chọn → món còn.
- AC7. Sai vai trò → 403; cửa hàng ngoài phạm vi hoặc không có thật → 404.
- AC8. Tenant B không thấy và không trỏ được tới món, nhóm, cửa hàng của tenant A.
- AC9. Giá âm, giá lẻ, thiếu giá, tối thiểu lớn hơn số tùy chọn → 400.
- AC10. Role ứng dụng không sửa, không xóa được lịch sử giá.
- AC11. Bỏ tùy chọn khỏi nhóm thì không còn bán, nhưng dòng dữ liệu vẫn còn.

## Lạm dụng
- Nhân viên hạ giá, bán cho người quen rồi tăng lại: mọi lần đổi giá có người làm, thời điểm trong lịch sử và nhật ký. Cảnh báo tự động làm cùng RSK-2.
- Bếp hoặc thu ngân báo hết để giấu món: có nhật ký, không có luật cảnh báo riêng ở P1.
- Khách, partner: không có đường vào các API này.
- Tenant khác: RLS và khóa ngoại ghép.

## API
Client tự sinh UUID. `version` là phiên bản đang sửa; tạo mới thì bỏ trống.
- `GET /api/v1/menu`: bản đầy đủ để sửa, gồm cả món ngừng bán
- `PUT /api/v1/menu/categories/{id}` · `PUT /api/v1/menu/option-groups/{id}` · `PUT /api/v1/menu/items/{id}`
- `GET /api/v1/menu/items/{id}/prices`: 100 lần đổi giá gần nhất
- `GET /api/v1/stores/{storeId}/menu`: bản để bán
- `PUT /api/v1/stores/{storeId}/menu/items/{id}/price` với `{"price": 45000}` hoặc `{"price": null}` để bỏ giá riêng
- `PUT /api/v1/stores/{storeId}/menu/items/{id}/sold-out` và `.../menu/options/{id}/sold-out` với `{"soldOut": true}`

## Dữ liệu cá nhân và pháp lý
Chỉ có ID nhân viên trong lịch sử giá.

## Phát hành
Migration V3 chỉ thêm bảng. Lùi lại bằng bản ứng dụng cũ, bảng để nguyên.

## Câu hỏi còn mở
- Có tự mở lại món "hết" vào ngày kinh doanh sau không? Bản này mở bằng tay; hỏi các quán trong P0-18.

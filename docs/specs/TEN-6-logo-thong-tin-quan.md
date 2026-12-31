# TEN-6: Logo và thông tin quán

**Trạng thái:** Đã duyệt theo ủy quyền của chủ dự án 23/12/2026, chờ người trong đội review từng dòng · **Mức rủi ro:** Đỏ (migration, thêm dữ liệu cho người không đăng nhập xem) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Phiếu tạm tính chỉ có tên quán và tên cửa hàng, nên khách cầm về không biết gọi lại số nào. Khách quét mã QR không có dấu hiệu nào ngoài dòng chữ để biết mình đang ở đúng trang của quán.

## Phạm vi
**Làm:** một logo cho cả quán; địa chỉ và số điện thoại riêng từng cửa hàng; hiện trên phiếu tạm tính, trang khách và thanh bên của trang quản trị.

**Không làm:** logo riêng từng cửa hàng, chỉnh hay cắt ảnh, chọn màu theo quán, logo trên tờ mã QR và phiếu bếp, giờ mở cửa, mạng xã hội, sửa tên quán và mã số thuế (hai thứ này Omnistock đối chiếu khi mở quán).

## Quy tắc
1. Chỉ **chủ quán** đổi logo, địa chỉ, số điện thoại. Người khác chỉ xem.
2. Logo thuộc quán. Địa chỉ và số điện thoại thuộc cửa hàng, vì mỗi chi nhánh một khác.
3. Cả ba đều được để trống. Trống thì không in dòng đó; chưa có logo, hoặc ảnh không tải được, thì trang quản trị hiện chữ cái đầu, phiếu và trang khách không để chỗ trống.
4. Logo dùng đường tải ảnh có sẵn ([CAT-4](CAT-4-anh-mon-nguyen-lieu.md)) và chỉ trỏ được tới ảnh của chính quán (khóa ngoại ghép). Logo hiện trọn, không bị cắt; nền trong suốt thành nền trắng.
5. Địa chỉ tối đa 200 ký tự, một dòng. Số điện thoại 8–15 chữ số, được có dấu cách, chấm, gạch, ngoặc và dấu + ở đầu; lưu đúng như chủ quán gõ.
6. Hai người sửa cùng một cửa hàng: người lưu sau bị báo, không ghi đè. Gửi lại đúng nội dung đang có thì coi như xong, không thêm nhật ký.
7. Mỗi lần đổi ghi nhật ký người đổi, giá trị trước và sau, trong cùng transaction.
8. Phiếu in lại dùng thông tin **hiện tại** của quán. Phiếu tạm tính không phải hóa đơn nên không cần giữ thông tin lúc bán.

## Luồng chính
1. Chủ quán vào **Cửa hàng**, bấm **Thêm logo**, chọn ảnh, lưu. Logo hiện ngay ở góc trên.
2. Mở **Sửa thông tin** ở từng cửa hàng, nhập địa chỉ và số điện thoại, lưu.
3. In tạm tính: đầu phiếu có logo, tên quán, tên cửa hàng, địa chỉ, số điện thoại.
4. Khách quét mã: đầu trang có logo; cuối trang có địa chỉ và số điện thoại bấm gọi được.

## Tiêu chí chấp nhận
- AC1. Đổi logo → danh sách quán của mọi nhân viên và trang khách có mã ảnh mới. Bỏ logo → cả hai nơi hết.
- AC2. Gắn ảnh của quán khác, hoặc mã không có thật → bị từ chối, logo cũ còn nguyên.
- AC3. Quản lý, thu ngân, phục vụ, bếp, kho đổi logo hay thông tin → 403. Người quán khác → 403.
- AC4. Lưu địa chỉ, số điện thoại → đọc lại đúng; trang khách của đúng cửa hàng đó hiện, cửa hàng khác không hiện.
- AC5. Số quá ngắn, có chữ cái, địa chỉ quá 200 ký tự hay có xuống dòng → 400, không lưu gì.
- AC6. Gửi lại cùng nội dung → 200, không thêm nhật ký. Sửa từ bản cũ → 409 `EDIT_CONFLICT`.
- AC7. Hai người sửa cùng lúc → một người được, một người bị báo.
- AC8. Bản web cũ chỉ gửi tên (không có `version`) → bị báo tải lại, không xóa mất địa chỉ đang có.
- AC9. Phiếu tạm tính in đủ thông tin khi có, không có dòng trống khi thiếu.
- AC10. Trang khách không lộ thêm gì của quán ngoài tên, logo, địa chỉ, số điện thoại.

## Ca lỗi
Mất mạng sau khi tải ảnh, trước khi lưu logo: bấm lại thì ảnh ra cùng mã. Kho tệp hỏng: báo lỗi, logo cũ còn nguyên; đơn và in phiếu vẫn chạy.

## Lạm dụng
- **Nhân viên** đổi số điện thoại để khách gọi về máy mình: chỉ chủ quán đổi được, và nhật ký giữ giá trị trước, sau.
- **Khách** sửa thông tin: đường công khai chỉ đọc.
- **Partner, người vận hành:** không có đường đổi logo hay thông tin của quán.
- **Quán giả danh** thương hiệu khác bằng logo: không tự phát hiện được. Omnistock đối chiếu giấy tờ khi mở quán và khóa được quán (TEN-5); nhật ký ghi ai đổi.
- **Tenant khác:** RLS và khóa ngoại ghép.

## Dữ liệu và API
V21: `tenant.logo_id` (khóa ngoại ghép tới `photo`), `store.address`, `store.phone`. Chỉ thêm cột trống.

- `PUT /api/v1/logo` nhận `{photoId}`, `null` là bỏ.
- `GET/PUT /api/v1/stores…` thêm `address`, `phone`, `version`.
- `GET /api/v1/me/tenants` thêm `logoId`; `GET /api/v1/public/table` thêm `logoId`, `address`, `phone`.

## Dữ liệu cá nhân và pháp lý
Địa chỉ và số điện thoại kinh doanh có thể trùng nhà riêng, số riêng của chủ hộ. Phiếu nhập ghi rõ là khách sẽ thấy, và được để trống. Phiếu tạm tính vẫn ghi "không phải hóa đơn"; thêm địa chỉ không biến nó thành hóa đơn.

## Phát hành
Lùi bản: cột thừa, không ảnh hưởng. Trang quản trị cũ còn mở phải tải lại mới đổi tên cửa hàng được (AC8).

## Câu hỏi còn mở
Không có.

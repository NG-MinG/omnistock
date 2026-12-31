# Phần 20: Logo và thông tin quán

**Ngày thử:** 23/12/2026, máy dev, Keycloak, PostgreSQL và kho ảnh local · **Đặc tả:** [TEN-6](../specs/TEN-6-logo-thong-tin-quan.md) · **Kết luận: đạt, mức Đỏ, chưa có người review mã nguồn**

## Quy trình đã thử
Quán mới chưa có gì → chủ quán đặt logo, nhập địa chỉ, số điện thoại → nhân viên và khách thấy đúng → người không có quyền, quán khác, dữ liệu sai đều bị từ chối → hai người sửa cùng lúc → bỏ hết, khách không còn thấy.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/18-thong-tin-quan.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Quán mới: khách chưa thấy logo, địa chỉ, số nào | [null,null,null] | [null,null,null] | Đạt |
| 2 | Chủ quán đặt logo | 204 | 204 | Đạt |
| 3 | Gửi lại lần nữa | 204 | 204 | Đạt |
| 4 | Nhật ký chỉ có một dòng | 1 | 1 | Đạt |
| 5 | Thu ngân thấy logo | mã logo | mã logo | Đạt |
| 6 | Khách mở được ảnh, không đăng nhập | 200 | 200 | Đạt |
| 7 | Dùng ảnh của quán khác | 409 DATA_CONFLICT | 409 DATA_CONFLICT | Đạt |
| 8 | Dùng mã ảnh không có thật | 409 DATA_CONFLICT | 409 DATA_CONFLICT | Đạt |
| 9 | Quản lý mọi cửa hàng đổi logo | 403 | 403 | Đạt |
| 10 | Thu ngân đổi logo | 403 | 403 | Đạt |
| 11 | Người của quán khác bỏ logo quán này | 403 | 403 | Đạt |
| 12 | Logo vẫn còn nguyên | mã logo | mã logo | Đạt |
| 13 | Lưu địa chỉ, điện thoại | 200 | 200 | Đạt |
| 14 | Khách thấy đủ ba thứ | ["mã logo","12 Nguyễn Trãi, Quận 1","(028) 3822 1234"] | ["mã logo","12 Nguyễn Trãi, Quận 1","(028) 3822 1234"] | Đạt |
| 15 | Gửi lại đúng nội dung từ bản cũ | 200 | 200 | Đạt |
| 16 | Nhật ký đổi số chỉ có một dòng | 1 | 1 | Đạt |
| 17 | Trang cũ chỉ gửi tên | 409 EDIT_CONFLICT | 409 EDIT_CONFLICT | Đạt |
| 18 | Sửa từ bản cũ | 409 EDIT_CONFLICT | 409 EDIT_CONFLICT | Đạt |
| 19 | Số quá ngắn | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 20 | Địa chỉ xuống dòng | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 21 | Quản lý đổi số điện thoại | 403 | 403 | Đạt |
| 22 | Địa chỉ, số còn nguyên sau các lần bị từ chối | ["12 Nguyễn Trãi, Quận 1","(028) 3822 1234"] | ["12 Nguyễn Trãi, Quận 1","(028) 3822 1234"] | Đạt |
| 23 | Hai người lưu cùng lúc: một được, một bị báo | [200,409] | [200,409] | Đạt |
| 24 | Khách ở chi nhánh 1 không thấy số của chi nhánh 2 | (028) 3822 1234 | (028) 3822 1234 | Đạt |
| 25 | Bỏ hết: khách lại không thấy gì | [null,null,null] | [null,null,null] | Đạt |

25/25 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Đặt, bỏ logo | `ShopProfileIT.everyoneInTheShop…`, bước 2–6, 25 | Đạt |
| AC2 Ảnh quán khác, mã lạ | `logoMustBeAPhotoOfThisShop`, bước 7–8 | Đạt |
| AC3 Quyền, cách ly | `onlyTheOwner…`, `anotherShopsOwner…`, bước 9–12, 21 | Đạt |
| AC4 Đúng cửa hàng | `GuestOrderingIT.guestSeesTheProfile…`, bước 14, 24 | Đạt |
| AC5 Dữ liệu sai | `refusesPhones…`, `refusesAddresses…`, bước 19–20 | Đạt |
| AC6, AC7 Gửi lại, sửa chồng | `keepsAddress…`, `twoOwners…`, bước 15–18, 23, `shop-profile.spec.ts` | Đạt |
| AC8 Trang cũ không xóa địa chỉ | `anOldPageCannotWipe…`, bước 17 | Đạt |
| AC9 Phiếu tạm tính | `shop-profile.spec.ts` (có đủ), `selling.spec.ts` (không có gì), ảnh khổ 80 mm | Đạt trên trình duyệt |
| AC10 Khách không thấy gì thêm | `GuestTable` chỉ thêm ba trường | Đạt |

## Phát hiện khi thử
- Kịch bản lượt đầu báo hỏng ba bước vì hai quán thử có cùng một chủ, nên người đó được quyền bỏ logo. Đã đổi sang người chỉ làm ở quán kia. Người chủ khác hẳn bị chặn đã có test riêng.
- Danh sách quán tải lại hỏng thì cả trang quản trị bị thay bằng trang báo lỗi, dù dữ liệu cũ còn dùng được. Đã sửa: vẫn làm việc tiếp.

## Chưa kiểm
- In logo trên máy in nhiệt thật: logo màu nhạt có thể in mờ.
- Kho ảnh thật ở máy chủ.

# Phần 25: Combo, thực đơn theo giờ

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [CAT-6](../specs/CAT-6-combo-thuc-don-theo-gio.md) · **Cách dùng:** [hướng dẫn 2](../huong-dan/2-hang-hoa.md#5-bán-combo) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Khai kho phở và Coca → chủ tạo combo → bán, bếp thấy từng món → sửa combo, hủy, kho trả đúng → hết Coca thì combo hết → bán ở quầy → đặt giờ bán → khách gọi ngoài giờ bị chặn, nhân viên vẫn bán.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/23-combo.ts`. Phở dùng 200 g bò; combo trưa gồm 1 phở, 2 Coca. Giờ ở bước 17–18 tính theo lúc chạy.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Thu ngân tạo combo | 403 | 403 | Đạt |
| 2 | Người ngoài quán tạo combo | 403 | 403 | Đạt |
| 3 | Chủ tạo Combo trưa: 1 phở + 2 Coca, 79.000 | 201 | 201 | Đạt |
| 4 | Combo chỉ có một phần | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 5 | Cho combo vào combo | 409 NOT_COMBO_PART | 409 NOT_COMBO_PART | Đạt |
| 6 | Cho món bắt buộc chọn cỡ vào combo | 409 NOT_COMBO_PART | 409 NOT_COMBO_PART | Đạt |
| 7 | Bán 2 combo: khách trả | 158000 | 158000 | Đạt |
| 8 | Kho trừ 400 g bò, 4 lon | [-400,-4] | [-400,-4] | Đạt |
| 9 | Bếp thấy các món bên trong | ["Phở bò","2 × Coca"] | ["Phở bò","2 × Coca"] | Đạt |
| 10 | Sửa combo thành 6 Coca: đơn cũ vẫn ghi | ["Phở bò","2 × Coca"] | ["Phở bò","2 × Coca"] | Đạt |
| 11 | Hủy 1 combo: trả kho đúng như lúc bán | [-200,-2] | [-200,-2] | Đạt |
| 12 | Bếp báo hết Coca: combo hết theo | [true,"Coca"] | [true,"Coca"] | Đạt |
| 13 | Vẫn cố bán combo | 409 ITEMS_UNAVAILABLE | 409 ITEMS_UNAVAILABLE | Đạt |
| 14 | Có Coca lại: combo bán lại | [false,null] | [false,null] | Đạt |
| 15 | Bán ở quầy: combo toàn hàng gói / combo có phở | ["200","409 NEEDS_KITCHEN"] | ["200","409 NEEDS_KITCHEN"] | Đạt |
| 16 | Giờ 25:00 / từ bằng đến / không chọn ngày | ["400 VALIDATION_FAILED","400 VALIDATION_FAILED","400 VALIDATION_FAILED"] | ["400 VALIDATION_FAILED","400 VALIDATION_FAILED","400 VALIDATION_FAILED"] | Đạt |
| 17 | Đặt giờ bán chưa tới | 200 | 200 | Đạt |
| 18 | Khách thấy món, thấy giờ, chưa gọi được | [false,"10:43–11:43"] | [false,"10:43–11:43"] | Đạt |
| 19 | Khách gọi ngoài giờ | 409 ITEMS_UNAVAILABLE | 409 ITEMS_UNAVAILABLE | Đạt |
| 20 | Khách gọi lúc còn giờ, nhân viên nhận sau giờ | 204 | 204 | Đạt |
| 21 | Nhân viên bán ngoài giờ | 200 | 200 | Đạt |
| 22 | Đang trong giờ: khách gọi được | 200 | 200 | Đạt |

22/22 đạt.

## Đối chiếu tiêu chí
Test API ở `ComboIT` (11 test), `HoursTest` (4 test), một test ở `GuestOrderingIT`; trình duyệt ở `combo.spec.ts` (2 kịch bản, mỗi kịch bản trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Giá combo, trừ kho từng món | `aComboSellsAtItsOwnPrice…`, bước 7, 8 | Đạt |
| AC2 Hủy trả đúng dù combo đã sửa | `cancellingGivesBack…`, bước 10, 11 | Đạt |
| AC3 Hết một món thì hết combo, theo cửa hàng | `aComboRunsOutWithAny…`, bước 12–14, trình duyệt | Đạt |
| AC4 Món không được vào combo, hai người cùng lúc | `onlyPlainThingsFit…`, `anotherShopsDish…`, `twoDishesCannotBecome…`, bước 4–6 | Đạt |
| AC5 Đơn cũ giữ tên món | `anOldOrderKeepsTheNames…`, bước 10 | Đạt |
| AC6 Bán ở quầy | `aComboOfGoodsSells…`, bước 15 | Đạt |
| AC7 Lãi gộp | `marginCountsTheParts…` | Đạt |
| AC8 Khách trong giờ, ngoài giờ; nhân viên | `guestsCannotOrderOutside…`, bước 17–22, trình duyệt | Đạt |
| AC9 Qua đêm, ranh giới, thứ | `HoursTest` | Đạt |
| AC10 Giờ sai | `servingHoursAreChecked…`, bước 16 | Đạt |
| AC11 Nhật ký, số câu lệnh không đổi | `servingHoursAreChecked…`, `savingAgainChangesNothing…` | Đạt |

## Phát hiện khi thử
Không có lỗi ở sản phẩm. Các lần hỏng đầu là do kịch bản viết sai: đường dẫn màn gọi món, mã 204, và quên phần phở gọi sẵn khi mở bàn mẫu.

## Chưa kiểm
- Hóa đơn cho combo gồm món khác thuế suất: **chưa xác minh**, hỏi cùng L5.
- Khách đổi món trong combo mà kho trừ theo món đã đổi; giá theo giờ; giờ riêng từng cửa hàng: chưa làm.

# Phần 2: Thực đơn, giá, báo hết món

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [CAT-2](../specs/CAT-2-thuc-don.md) · **Kết luận: ĐẠT**

## Quy trình đã thử
Tạo nhóm, tùy chọn, món → đổi giá chung → hai người sửa chồng nhau → đặt và bỏ giá riêng một chi nhánh → bếp báo hết món, hết tùy chọn → thử vượt quyền từ từng vai trò và từ quán khác.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/2-thuc-don.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Thêm nhóm "Đồ uống" | 201 | 201 | Đạt |
| 2 | Thêm nhóm "Món chính", đứng trước | 201 | 201 | Đạt |
| 3 | Nhóm tùy chọn bắt buộc "Cỡ ly" | 201 | 201 | Đạt |
| 4 | Nhóm tùy chọn không bắt buộc "Topping" | 201 | 201 | Đạt |
| 5 | Thêm "Trà sữa" 35.000đ | 201 | 201 | Đạt |
| 6 | Gửi lại y hệt | 200 | 200 | Đạt |
| 7 | Thực đơn đúng thứ tự | ["Món chính: Phở bò","Đồ uống: Trà sữa"] | ["Món chính: Phở bò","Đồ uống: Trà sữa"] | Đạt |
| 8 | Giá lẻ 35.000,5đ | 400 | 400 | Đạt |
| 9 | Giá âm | 400 | 400 | Đạt |
| 10 | Bỏ trống giá | 400 | 400 | Đạt |
| 11 | Cho chọn tối đa 3 mà chỉ có 1 tùy chọn | 400 | 400 | Đạt |
| 12 | Bắt chọn 3 mà chỉ có 2 tùy chọn | 400 | 400 | Đạt |
| 13 | Đổi giá chung 35.000 → 39.000đ | 200 | 200 | Đạt |
| 14 | Người thứ hai lưu bằng bản cũ | 409 | 409 | Đạt |
| 15 | Giá sau lần lưu bị từ chối | 39000 | 39000 | Đạt |
| 16 | Quản lý chi nhánh 1 đặt giá riêng 45.000đ | 204 | 204 | Đạt |
| 17 | Giá ở chi nhánh 1 / chi nhánh 2 | [45000,39000] | [45000,39000] | Đạt |
| 18 | Đổi giá chung lên 40.000đ: giá hai chi nhánh | [45000,40000] | [45000,40000] | Đạt |
| 19 | Bỏ giá riêng: quay về giá chung | 40000 | 40000 | Đạt |
| 20 | Lịch sử giá, mới nhất trước | [null,40000,45000,39000,35000] | [null,40000,45000,39000,35000] | Đạt |
| 21 | Bếp báo hết phở ở chi nhánh 1 | 204 | 204 | Đạt |
| 22 | Phở hết ở chi nhánh 1 / 2 | [true,false] | [true,false] | Đạt |
| 23 | Thu ngân báo còn lại | 204 | 204 | Đạt |
| 24 | Hết cỡ Vừa: trà sữa vẫn bán (còn cỡ Lớn) | false | false | Đạt |
| 25 | Hết cả hai cỡ: trà sữa tự hết | true | true | Đạt |
| 26 | Có lại cỡ Lớn: trà sữa tự bán lại | false | false | Đạt |
| 27 | Hết trân châu (không bắt buộc): trà sữa vẫn bán | false | false | Đạt |
| 28 | Phục vụ báo hết món | 403 | 403 | Đạt |
| 29 | Thu ngân đổi giá riêng | 403 | 403 | Đạt |
| 30 | Quản lý một chi nhánh sửa thực đơn chung | 403 | 403 | Đạt |
| 31 | Quản lý phụ trách mọi chi nhánh sửa thực đơn chung | 201 | 201 | Đạt |
| 32 | Quản lý chi nhánh 1 đặt giá ở chi nhánh 2 | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 33 | Quán khác đặt giá cho món này | 404 NOT_FOUND | 404 NOT_FOUND | Đạt |
| 34 | Quán khác thấy bao nhiêu món | 0 | 0 | Đạt |

34/34 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động | Kết quả |
|---|---|---|
| AC1 Đủ và đúng thứ tự | `MenuIT`, `e2e/menu.spec.ts` | Đạt |
| AC2 Gửi lại không thêm giá, nhật ký | `MenuIT.repeatingTheSameRequestChangesNothing` | Đạt |
| AC3 Sửa bằng bản cũ bị từ chối; hai người sửa cùng lúc chỉ một thắng | `MenuIT`, `e2e` (hai trình duyệt) | Đạt |
| AC4 Giá riêng thắng giá chung, lịch sử đủ | `MenuIT` | Đạt |
| AC5 Báo hết theo từng cửa hàng | `MenuIT` | Đạt |
| AC6 Hết tùy chọn bắt buộc thì món tự hết | `MenuIT`, `e2e` | Đạt |
| AC7 Quyền theo vai trò, cửa hàng | `MenuIT` | Đạt |
| AC8 Quán khác không thấy, không trỏ tới | `MenuIT` | Đạt |
| AC9 Giá âm, giá lẻ, thiếu giá, số chọn sai | `MenuIT` | Đạt |
| AC10 Không sửa, xóa được lịch sử giá | `MenuIT.priceHistoryCannotBeRewritten` | Đạt |
| AC11 Bỏ tùy chọn thì giữ dữ liệu cũ | `MenuIT.removedOptionStopsSellingButIsKept` | Đạt |

`MenuIT` 16 test và 8 kịch bản trình duyệt ở `menu.spec.ts` (mỗi kịch bản trên máy tính và điện thoại), không test nào hỏng.

## Ghi chú
Lần chạy đầu của kịch bản dừng giữa chừng. Nguyên nhân ở kịch bản: tôi khai nhóm tùy chọn cho chọn tối đa 3 trong khi chỉ có 1 tùy chọn, và hệ thống từ chối đúng. Tình huống này nay là một bước kiểm trong bảng.

## Chưa có để thử
- Giá theo giờ, theo kênh. Combo và giờ bán thử ở phần [25](25-combo.md). Ảnh món, giá vốn, biến thể và mã vạch đã có, thử ở phần [11](11-anh-mon.md), [15](15-nhap-hang-lai-gop.md), [16](16-ban-le.md).
- Thuế suất theo món: chờ xác nhận pháp lý L5. Vì vậy **chưa tách được thuế** như [08, mục 3](../08-nghiep-vu-chuan.md#3-tính-tiền).
- Nhập thực đơn từ file mẫu ([08, mục 10](../08-nghiep-vu-chuan.md#10-đưa-một-quán-vào-sử-dụng)): đã có, xem [phần 29](29-nhap-thuc-don.md).

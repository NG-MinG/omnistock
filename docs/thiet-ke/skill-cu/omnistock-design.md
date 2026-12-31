---
name: omnistock-design
description: Hệ thiết kế của Omnistock - một màu xanh chàm lấy từ logo trên nền trung tính, chữ, khoảng cách, bo góc, trạng thái, chuyển động, bố cục từng loại màn hình. Đọc TRƯỚC khi vẽ, sửa hoặc đánh giá bất kỳ giao diện nào trong apps/admin, apps/storefront, apps/landing và trang đăng nhập Keycloak.
---

# Hệ thiết kế Omnistock

Đây là nguồn đúng về hình thức. Skill thiết kế chung (`ui-craft`, `ui-motion`, `ux-flow`, `taste-skill`) thua khi khác với trang này.

## Ý tưởng

**Một màu xanh chàm trên nền yên tĩnh.** Người dùng chốt 23/12/2026: màu chủ đạo lấy từ logo (trước đó là tím `#6a4bc8`), chữ hiện đại, không dùng nhiều màu đối lập. Từ logo chỉ dùng hai màu: chàm `#323dd1` của biểu tượng và xanh đen `#020558` của chữ. Xanh dương `#1e69dd`, tím `#6921f5` và dải chuyển màu chỉ thuộc về logo, không đưa vào giao diện. Bộ "phiếu ba liên" vàng, hồng, xanh trước đó đã bỏ vì rối.

- Chàm nghĩa là: bấm được, đang chọn, hoặc đang cần bạn. Mọi thứ khác là trung tính.
- Phân biệt trạng thái bằng **độ đậm của chàm**, viền, biểu tượng và chữ trước khi nghĩ tới màu khác.
- Xám ngả nhẹ về xanh chàm. Đổi một màu thì xem lại cả bộ, đo lại tương phản, và đổi cả bản chép ở `apps/landing/src/style.css`, `omnistock.css` của Keycloak, `favicon.svg`, `theme-color`, `chia-se.png`.

## Một tấm liền khối (trang quản trị)

Người dùng đã chê bản nhiều thẻ rời: tiêu đề, ô chọn, bộ lọc, từng thẻ đều trôi riêng trên nền. Vì vậy:

- Menu nằm thẳng trên khung xám xanh. Cả màn hình là **một tấm trắng**; `tenant-shell` đã dựng sẵn.
- Đầu tấm là `PageHeader`. Hàng lọc, dải báo nối ngay dưới, chạy sát mép.
- Các phần ngăn bằng đường kẻ (`Section`), danh sách là hàng có vạch ngăn (`rows`), hai ngăn dùng `split` với một vạch dọc. **Không bọc danh sách hay số liệu vào thẻ.**
- Chỉ đóng khung thứ bấm được cả khối hoặc phải nhặt ra từng cái: ô bàn, ô món, phiếu bếp.
- Nút phụ là nền nhạt không viền (`secondary`). Nút viền (`outline`) chỉ dùng khi nằm trên nền chàm nhạt.

## Người dùng đang đứng

Phục vụ cầm điện thoại một tay, bếp nhìn màn hình từ hơn một mét, thu ngân bị khách nhìn vào. Vì vậy: đọc được khi liếc, bấm được khi vội, thấy ngay việc nào đang chờ mình.

## Nhìn trước, đọc sau

Người dùng duyệt phong cách này nhưng chê nhiều chỗ phải đọc quá nhiều chữ (23/12/2026). Trước khi viết một dòng chữ lên màn hình, thử lần lượt:

1. **Màn hình đã nói điều đó chưa?** Bộ lọc đã đếm bàn thì không viết "6 bàn có khách"; nút thu đã ghi số tiền thì không viết lại "Còn thiếu".
2. **Có lặp ở mỗi dòng không?** Gom theo nhóm, tên trạng thái viết một lần ở đầu nhóm (xem các chặng món ở `order-details`).
3. **Có phải số liệu viết thành câu không?** Đổi thành số lớn, thanh `.bar` hoặc hai số cạnh nhau. Câu đầy đủ giữ ở `sr-only` và ở hộp ra quyết định (xem `alert-figure`).
4. **Có phải lời giải thích chỉ cần đọc một lần không?** Đưa vào `hint` của `PageHeader` (nút "i"), hoặc `<details>`.
5. **Có phải chữ dẫn ("lúc", "bởi", "bàn") không?** Dùng `Meta`: biểu tượng kèm nhãn cho trình đọc màn hình.

6. **Có thể nhận ra bằng hình không?** Món, nguyên liệu dùng `FoodTile` (hình theo tên). Lượng so với một mức thì vẽ thước, tỉ lệ thì vẽ thanh, theo thời gian thì vẽ biểu đồ; con số chính vẫn ghi bên cạnh.

**Danh sách phải có công cụ** (người dùng góp ý 23/12/2026): `ListToolbar` ở đầu gồm ô tìm, bộ lọc kèm số đếm, nút chính; mỗi hàng bấm được phải có dấu hiệu nhìn thấy (`RowAction`, mũi tên hoặc nút). Bộ lọc rỗng thì tự ẩn.

Không được giấu: hậu quả của việc sắp bấm, lỗi và cách sửa, câu nói về tiền hay quyền riêng tư, ghi chú của khách. Nút quan trọng luôn có chữ; nút chỉ có biểu tượng chỉ dùng cho việc lặp ở từng dòng và phải có tên cho trình đọc màn hình. `CountPill` chỉ có hình và số, nên nghĩa của hình phải có trong bảng ở `docs/huong-dan/3-ban-tai-ban.md`.

## Màu

Token ở `packages/shared/src/palette.css`. Không viết mã màu trong thành phần.

| Token | Nghĩa | Không dùng cho |
|---|---|---|
| `primary` | Hành động chính, mục đang chọn, số việc đang chờ | Trang trí |
| `accent`, `tint` | Nền chàm nhạt: mục đang mở, bàn có khách, ô biểu tượng | Nền cả trang |
| `primary-strong` | Nút chính khi rê chuột; cùng màu với chữ trên nền nhạt | Mảng nền lớn |
| `ink` | Xanh đen: đầu trang khách | Nền vùng làm việc |
| `warn` | **Cần người làm tiếp**: chờ duyệt, lệch tiền, mất mạng | Nền thẻ lớn, nhấn cho đẹp |
| `gone` | Đã hủy, đã hết | Nền thẻ lớn |
| `destructive` | Lỗi, việc không đảo lại được | Trạng thái thường |

`warn` và `gone` chỉ ở nhãn nhỏ hoặc một dải báo. Món hết hàng thì xám đi, không tô đỏ. Màu luôn đi cùng chữ; chữ trên nền màu dùng màu `-ink` cùng tông.

## Chữ

Một họ: **Plus Jakarta Sans**. Chọn sau khi so bảy font bằng chữ Việt thật: đủ dấu, có số đều để cột tiền thẳng hàng (Be Vietnam Pro và Lexend không có).

| Vai trò | Cỡ | Ở đâu |
|---|---|---|
| Số chính | 30–36 px, `display` | Tổng bill, bán được trong ngày |
| Tên trang | 22 px, `display` | Một lần mỗi trang |
| Vật phải nhận ra khi liếc | 16–24 px, đậm | Tên bàn, tiền của bàn, tên món ở bếp |
| Tên nhóm | 16 px, `display` | Khu vực bàn, nhóm món |
| Nội dung | 15 px; 16 px trên điện thoại | Món, giá, nhãn |
| Phụ | 13 px | Giờ, ghi chú. Không nhỏ hơn |

Số tiền luôn `tabular-nums`, không cắt, không xuống dòng.

## Khoảng cách, cỡ, bo góc

- Thang 4 px. Trong nhóm 4–12, giữa nhóm 24–32. Phía trên tiêu đề rộng hơn phía dưới.
- Nút, ô nhập cao 40 px bằng chuột, 44 px trở lên bằng ngón tay; nút chốt việc (gửi bếp, thu tiền, nấu xong) 48 px.
- Bo góc theo bậc: nhãn 8, nút và ô nhập 12, ô bàn và phiếu bếp 12, tấm làm việc 16, hộp nổi 20. Thứ nằm trong bo nhỏ hơn thứ bao ngoài. Nút lọc tròn hẳn. Khối nền tràn mép màn hình thì vuông.
- Bóng rất nhẹ, chỉ cho thứ phải nấu, phải trả tiền, hoặc nổi trên nội dung.

## Chuyển động

Utility ở `palette.css`: `rise` (vật mới trồi vào), `rise-list` (vào nối nhau, dừng ở mục thứ tám), `tick` (số vừa đổi, đặt `key` bằng giá trị).

- Chỉ chạy khi có thứ mới hoặc do người dùng bấm. Dữ liệu tự tải lại không được làm màn hình nhấp nháy.
- Lưới gọi món không vào nối nhau: mở hàng trăm lần mỗi ca.
- Chỉ động `translate`, `scale`, `opacity`, màu. Máy bật giảm chuyển động thì hiện ngay; đã đặt chung, không viết lại từng nơi.
- Hộp thoại dựng ra ở trạng thái đã mở nên `data-starting-style` của Base UI không chạy; dùng `starting:`.

## Bố cục

| Màn hình | Máy tính | Điện thoại |
|---|---|---|
| Gọi món | Trái: nhóm món và lưới món. Phải: lượt gọi, luôn thấy | Lưới 2 cột; phiếu dính đáy |
| Một bàn | Trái: các món gom theo chặng, việc cần làm ngay ở trên. Phải: bill và nút thu | Bill ở dưới danh sách |
| Sơ đồ bàn | Hàng lọc có số đếm; mọi ô một kiểu, có khách thì tô nhạt, cần người tới thì thêm viền chàm | 2 cột |
| Bếp | 3 làn, chữ lớn, số món ở đầu làn | Xếp dọc, món mới trước |
| Trong ngày | Việc cần xem bấm được, một dải số liệu, rồi ca và đơn là hai ngăn | Xếp dọc cùng thứ tự |
| Danh sách, thiết lập | Tên ngắn thì xếp lưới 2–4 cột; dòng nhiều thông tin thì danh sách | Hai dòng mỗi mục |

Máy tính không phải điện thoại phóng to: nếu nửa phải màn hình trống trong khi người dùng phải cuộn hoặc đổi trang thì bố cục sai.

## Thành phần dùng lại

`ListToolbar`, `FilterChips`, `SearchBox` · `FoodTile` · `RowAction` · `Section`, `rows`, `split`, `bleed`, `pad` để chia tấm làm việc · `.sheet`, `.ticket` thẻ trắng, chỉ cho trang khách và trang chưa vào quán · `.chip` nút lọc · `IconTile` ô biểu tượng · `StatusPill` nhãn trạng thái · `Meta` dữ kiện ngắn · `CountPill` biểu tượng kèm số · `PageHeader` · `Notice` dải báo. Hai màn hình cùng cần một kiểu mới thì đưa vào `components/`, không chép class.

## Không làm

Dải màu chuyển, kính mờ trang trí, bóng khắp nơi · lưới thẻ giống hệt nhau có icon · nhãn nhỏ viết hoa trên tiêu đề · vạch màu một bên thẻ · emoji thay icon · chuỗi dữ kiện nối bằng dấu chấm giữa khi có thể tách dòng · màn hình lấp chỗ trống bằng minh họa · số liệu hay lời khen bịa.

## Xong khi

- [ ] Đã xem ảnh thật ở 390, 820 và 1440 px, có dữ liệu xấu (`ui-stress-test`)
- [ ] Nheo mắt vẫn thấy việc chính, rồi việc phụ
- [ ] Đủ trạng thái: đang tải, rỗng, lỗi, mất mạng, hết quyền
- [ ] Chụp lại hướng dẫn: `make guide`

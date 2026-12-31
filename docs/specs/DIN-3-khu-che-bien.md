# DIN-3: Chia món về bếp, bar

**Trạng thái:** Đã duyệt (AI duyệt theo ủy quyền của chủ dự án, 24/12/2026; chờ người review) · **Mức rủi ro:** Vàng · **Người duyệt:** chờ

## Vấn đề
Quán có bếp nấu và quầy pha riêng, nhưng mọi món đổ chung một màn hình. Bar phải lội qua món nóng để tìm ly trà, món dễ bị sót hoặc hai nơi cùng làm.

## Phạm vi
Làm: đặt nơi làm cho từng nhóm món; màn Bếp lọc theo nơi làm.
Không làm: in phiếu ra máy in từng khu (chờ P0-12, máy in thật); nơi làm riêng cho từng món hay từng cửa hàng; tách một combo thành nhiều phiếu; phân quyền theo khu.

## Luồng chính
1. Chủ quán hoặc quản lý sửa nhóm món, điền "Nơi làm", ví dụ `Bar`. Trống nghĩa là không chia.
2. Phục vụ gọi món như cũ. Máy chủ chụp nơi làm vào từng dòng món lúc gửi bếp.
3. Máy ở bar mở màn Bếp, chọn `Bar`. Lựa chọn nằm trên địa chỉ trang nên tải lại vẫn còn.

## Tiêu chí chấp nhận
- AC1. Khi gửi bếp món thuộc nhóm có nơi làm `Bar` thì dòng trên màn bếp có `station = "Bar"`.
- AC2. Khi nhóm không có nơi làm thì `station` trống, và món đó hiện ở **mọi** khu, để không món nào bị sót.
- AC3. Khi đổi nơi làm của nhóm thì món đã gửi giữ nơi cũ, món gửi sau theo nơi mới.
- AC4. Khi là combo: nhóm của combo có nơi làm thì dùng nơi đó; không thì dùng nơi chung của mọi món bên trong; các món ở nhiều nơi thì trống.
- AC5. Khi tách bill hay hủy một phần thì phần tách ra giữ nguyên nơi làm.
- AC6. Khi chỉ có một nơi làm hoặc chưa có thì màn Bếp không hiện bộ lọc.
- AC7. Khi đang lọc mà khu khác có món thì chip của khu đó vẫn hiện số món đang chờ.
- AC8. Bếp, thu ngân, phục vụ không sửa được nơi làm.

## Ca lỗi
Gửi hai lần: theo chống trùng của lượt gọi. Khu trên địa chỉ không còn món nào hoặc gõ sai: chip đó vẫn hiện và chọn được "Tất cả". Hai người sửa một nhóm: `EDIT_CONFLICT` như cũ. Tên khác hoa thường, dư khoảng trắng: ô nhập gợi ý tên đã dùng; máy chủ bỏ khoảng trắng hai đầu.

## Lạm dụng
Không chạm tiền. Đổi nơi làm để món "biến mất" khỏi màn bếp: màn mặc định là "Tất cả", và lần sửa nhóm có trong nhật ký (`MENU_CATEGORY`).

## Dữ liệu và API
V30: `menu_category.station`, `order_line.station`, `text`, trống hoặc 1–30 ký tự. `order_line.station` không được cấp quyền sửa cho role ứng dụng.
API: `CategoryView.station`, `StoreMenu.Item.station`, `KitchenLine.station`. Client cũ không gửi `station` thì nhóm thành không chia.

## Dữ liệu cá nhân và pháp lý
Không có.

## Phát hành
Migration chỉ thêm cột trống. Lùi lại: chạy bản cũ, cột thừa không ảnh hưởng.

## Câu hỏi còn mở
- Quán thật có cần một combo ra hai phiếu ở hai khu không? Hỏi khi quan sát ca (P0-18).

# TEN-8: Ngành hàng

**Trạng thái:** viết lại 31/12/2026 khi bỏ phần quán ăn ([ADR-0015](../adr/0015-chi-ban-le-da-kenh.md)), chờ người trong đội review từng dòng · **Mức rủi ro:** Đỏ (migration)

## Vấn đề
Tạp hóa, shop áo và cửa hàng điện máy cùng là bán lẻ nhưng không cùng cần đơn sàn, đơn web hay ưu đãi. Hiện hết thì rối.

## Phạm vi
**Làm:** mỗi cửa hàng có một ngành. Ngành quyết định mục nào hiện sẵn và loại hàng mở sẵn khi thêm mới.

**Không làm:** ngành riêng cho từng chi nhánh; chặn API theo ngành; đổi quyền, cách tính tiền hay kho theo ngành.

## Quy tắc
1. Người mở cửa hàng chọn ngành, không bắt buộc. Chủ đổi được bất cứ lúc nào.
2. Đổi ngành **chỉ đổi cách hiện**, không xóa, không sửa dữ liệu, không đổi quyền.
3. Chỉ chủ đổi được. Nhật ký ghi ngành cũ, ngành mới. Gửi lại cùng ngành thì không thêm dòng.

| Ngành | `line` |
|---|---|
| Tạp hóa, siêu thị nhỏ | `GROCERY` |
| Thời trang, giày dép | `FASHION` |
| Mỹ phẩm, mẹ và bé | `COSMETICS` |
| Điện thoại, điện máy | `ELECTRONICS` |
| Vật liệu, nội thất | `MATERIALS` |
| Ngành khác | `OTHER` |

4. "Mục tắt sẵn" chỉ là **mức mặc định** của [Phần đang dùng](TEN-9-cau-hinh.md). Mức chủ đã tự đặt luôn thắng, và chủ bật lại được ngay ở Thiết lập.
5. **Nhà thuốc không có trong danh sách:** bán thuốc cần số lô, đơn thuốc và liên thông dữ liệu dược, phần mềm chưa có; quy định **chưa xác minh**.

## Tiêu chí chấp nhận
- AC1. Chủ đổi ngành: có một dòng nhật ký với ngành cũ, mới. Gửi lại: không thêm dòng.
- AC2. Quản lý, thu ngân đổi ngành: 403. Cửa hàng khác không đổi theo. Giá trị lạ: 400.
- AC3. Mục tắt sẵn theo ngành bật lại được; đổi ngành sang khác vẫn bật.

## Dữ liệu và API
`tenant.business_line`, trống là chưa chọn. `PUT /api/v1/trade` `{"line": "GROCERY"}`. Cột `tenant.trade` đã bỏ ở V96.

# CAT-11: Bảng giá theo nhóm khách

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (giá, tiền, migration, dữ liệu khách) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Cửa hàng mỹ phẩm, vật liệu, bán sỉ có vài giá cho cùng một món: khách lẻ, thợ, đại lý. [Giá sỉ theo số lượng](CAT-10-gia-si-theo-so-luong.md) không đủ, vì thợ quen mua một cái cũng được giá thợ. Hiện thu ngân nhớ giá rồi xin giảm từng đơn.

## Phạm vi
**Làm:** tối đa 5 nhóm khách; mỗi nhóm giảm một phần trăm chung và có thể đặt giá riêng từng món; xếp khách vào nhóm; chọn khách ở **Quầy** thì giỏ đổi giá ngay.

**Không làm:** bán tại bàn, mang đi, QR, web; giá nhóm riêng từng cửa hàng; giá thỏa thuận riêng một khách; đổi giá đơn đã lập.

## Quy tắc
1. Chỉ chủ, quản lý lập nhóm, đặt giá và xếp khách vào nhóm, cùng quyền với sửa giá bán. Thu ngân chỉ chọn khách, **không chọn nhóm**.
2. Mỗi khách thuộc nhiều nhất một nhóm. Nhóm ngừng dùng thì khách về giá thường.
3. Giá nhóm của một món: giá riêng nếu có, không thì giá thường bớt phần trăm của nhóm, làm tròn xuống tới đồng. Phần trăm từ 0 tới 50. Không giảm tiền tùy chọn.
4. Lấy giá **thấp nhất** trong giá thường, lịch giảm giá, giá sỉ theo số lượng, giá nhóm. Không cộng dồn.
5. Món bán theo cân: giá nhóm là giá một kg.
6. Không áp cho đơn sàn.
7. Khách được gắn vào bill cùng lúc lập đơn. Bill đã có giá nhóm thì không bỏ, không đổi sang khách khác được.
8. Đơn giữ đơn giá, tên nhóm lúc bán. Trả hàng hoàn theo giá đã bán. Đổi hàng thì món lấy thay tính theo nhóm giá của đơn cũ.

## Tiêu chí chấp nhận
- AC1. Nhóm Thợ giảm 10%, món 45.500 → 40.950. Món có giá riêng 38.000 → 38.000.
- AC2. Lịch giảm còn 36.000 → 36.000. Mức sỉ 37.000 → 37.000. Giá riêng cao hơn giá thường → giá thường.
- AC3. Hàng cân 185.000 ₫/kg, giảm 10%, 500 g → 83.250.
- AC4. Đơn có khách thuộc nhóm → bill có sẵn khách đó, tích điểm như thường; đơn Shopee kèm khách → 409 `MARKETPLACE_BILL`.
- AC5. Gửi lại đúng đơn → một đơn. Cùng mã đơn, khác khách → 409.
- AC6. Bỏ hoặc đổi khách của bill có giá nhóm → 409 `PRICED_FOR_MEMBER`.
- AC7. Thu ngân lập nhóm hoặc xếp khách vào nhóm → 403. Quản lý khi quán đặt "chỉ chủ đổi giá" → 409 `PRICE_BY_OWNER`.
- AC8. Đổi phần trăm, giá riêng, nhóm của khách: có nhật ký trước và sau, không có tên hay số điện thoại khách.
- AC9. Đổi giá nhóm khi Quầy đang mở → tổng máy chủ khác tổng đang hiện thì dừng, không tự thu.
- AC10. Khách, nhóm của tenant khác → 404. Khách đã xóa dữ liệu → 404.

## Lạm dụng
- **Nhân viên** chọn tên khách sỉ cho khách lẻ, thu giá lẻ, bỏ túi phần chênh: bill in tên nhóm và đơn giá, nên khách lẻ thấy; đơn nằm trong lịch sử của khách sỉ kèm người bán. Báo cáo Nhân viên ghi tiền bớt theo nhóm và theo người bán, đã trừ hàng trả trong kỳ (kỳ chỉ có trả hàng thì ra số âm). Một khách có từ 3 bill giá nhóm một ngày thì có cảnh báo R14 ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)).
- **Nhân viên** tự xếp mình hay người quen vào nhóm: không có quyền; quản lý làm thì có nhật ký.
- **Khách** không tự chọn được nhóm. **Partner** không có quyền. **Tenant khác** bị RLS chặn.

## Dữ liệu và API
V64: `price_group`, `price_group_item` (module `catalog`); `customer.price_group_id`; `sales_order.buyer_id`, `price_group_id`, `price_group_name`; `order_line.group_saved` (tiền bớt nhờ nhóm, cho báo cáo). RLS ép buộc, khóa ngoại ghép.

`ordering` không được gọi `customer` vì `customer` đã phụ thuộc `ordering`. Vì vậy `ordering` khai interface công khai hỏi "khách này thuộc nhóm nào", `customer` cài đặt; việc gắn khách vào bill do `promotion` nghe sự kiện, trong cùng transaction.

## Dữ liệu cá nhân và pháp lý
Nhóm giá là thông tin về khách, xóa cùng khách. Niêm yết giá khi có nhiều mức: **chưa xác minh**.

## Câu hỏi còn mở
- Giá đại lý có cần tính theo giá nhập cộng phần trăm không? Hiện không làm, vì thu ngân sẽ suy ra được giá nhập.

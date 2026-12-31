# ADR-0015: Omnistock chỉ còn bán lẻ và bán đa kênh

**Ngày:** 31/12/2026 · **Trạng thái:** Chấp nhận (chủ dự án yêu cầu tách; code chờ người đọc từng dòng, mức Đỏ)

## Bối cảnh
Omnistock bắt đầu là bản chép của MenuViet, đổi tên và màu. Hai sản phẩm giống nhau gần như toàn bộ, nên sửa một bên phải sửa cả hai, và khách không phân biệt được. Chủ dự án muốn Omnistock thành dự án riêng, chỉ phục vụ cửa hàng và shop online.

## Quyết định
**Bỏ hẳn**, không tắt bằng cờ: bàn, khu vực, QR gọi món, bếp, vé buffet, tính giờ, đặt bàn, gộp và tách bill, phí dịch vụ, phụ thu bàn, lịch hẹn, người làm và hoa hồng của họ, kênh GrabFood và ShopeeFood, cảnh báo R12, R13, R15, phiếu bếp, vai trò Phục vụ và Bếp.

**Giữ:** bán ở quầy, đơn tới lấy và đơn giao, hàng nhiều loại, kho, nhập hàng, sàn và mạng xã hội, web đặt hàng, báo giá, khách nợ, ưu đãi, đổi trả, bảo hành, hóa đơn, đại lý. Dịch vụ bán kèm hàng (công lắp đặt, công vận chuyển) và combo cũng giữ, vì cửa hàng cần.

**Đổi theo:**
- Mỗi đơn đứng một mình. Dòng hàng chỉ còn ba trạng thái `READY`, `SERVED`, `VOIDED`. Hủy khi chưa giao thì hàng về kho.
- Xin hủy hàng chỉ chủ hoặc quản lý duyệt ([ORD-2](../specs/ORD-2-huy-hang.md)). Trước đây bếp là người xác nhận độc lập, nay không còn bếp.
- Vai trò **Bán hàng** (`SELLER`) thay Phục vụ: lập đơn, xử lý đơn web, không thu tiền.
- Chọn một trong sáu ngành: tạp hóa, thời trang, mỹ phẩm, điện máy, vật liệu, khác.
- Mọi mặt hàng phải là hàng hóa, dịch vụ hoặc combo. Tùy chọn kèm theo chỉ gắn được vào combo.
- Migration V96 xóa bảng và cột của phần đã bỏ. Nó **từ chối chạy** nếu database có bàn, lịch hẹn, vé buffet, đơn tại bàn, đơn GrabFood, ShopeeFood hay món không phải hàng hóa.
- Môi trường máy dev dùng cổng riêng để chạy cạnh MenuViet ([10](../10-devops.md)).

## Đã loại
- **Ẩn bằng cờ hay theo ngành:** vẫn phải giữ, thử và vá cả phần không bán.
- **Sửa các migration cũ:** database đang dùng sẽ lệch checksum. Migration cũ giữ nguyên, V96 dọn ở cuối.
- **Chuyển database MenuViet sang:** phần bị xóa là dữ liệu bán hàng thật, trái luật không xóa giao dịch.

## Đổi lại
- Omnistock phải dùng **database mới**. Cửa hàng đang ở MenuViet muốn sang thì nhập hàng, tồn, khách, nợ bằng file mẫu.
- Bản vá chung từ nay phải làm riêng ở từng dự án.
- **Tách sản phẩm không đổi quyền sở hữu mã nguồn.** Phần còn lại vẫn bắt nguồn từ MenuViet. Nếu hai bên là hai chủ thể khác nhau thì cần văn bản cho phép hoặc chuyển nhượng, do luật sư soạn.
- Trang giới thiệu (`apps/landing`) và xưởng phim (`apps/studio`) **chưa đổi**, theo ý chủ dự án: vẫn còn quán ăn, cà phê, salon và sáu phim quán buffet. Phải sửa trước khi công khai, vì trang đang giới thiệu việc phần mềm không còn làm. Kịch bản quay các phim đó đã xóa cùng chức năng.
- Đặc tả và kết quả thử viết trước ngày này còn chữ "quán", "món", "bàn". Đoạn nào nói về phần đã bỏ thì hết hiệu lực; đúng sai theo [08](../08-nghiep-vu-chuan.md).

# CHN-10: Giữ và xuất tồn dành cho Flash Sale

**Trạng thái:** Đã duyệt theo yêu cầu trực tiếp của chủ dự án · **Mức rủi ro:** Đỏ · **Người duyệt:** Chủ dự án

## Vấn đề

Một SKU có thể được bán trên nhiều kênh cùng lúc. Cửa hàng thường dành riêng một lượng cho Flash Sale, nhưng tồn của các kênh còn lại vẫn có thể được xuất hoặc bán như thể lượng đó đang rảnh. Khi đơn cùng đến, tổng số bán có thể vượt hàng thật.

## Phạm vi

**Làm:** tạo và kết thúc đợt giữ tồn theo SKU, kênh và số lượng; tính phần có thể bán sau khi trừ đơn đang giữ, tồn dành cho khuyến mãi và vùng đệm; ghi lịch sử thay đổi.

**Không làm:** tạo chương trình khuyến mãi trên sàn; tự đồng bộ API; quyết định số lượng khuyến mãi thay cho chủ cửa hàng; thay thế quy trình nhập đơn sàn và đổi trả hiện có.

## Luồng chính

1. Chủ hoặc quản lý chọn cửa hàng, kênh, thời gian đợt và các SKU đã ghép với SKU của kênh.
2. Nhập lượng tối đa dành cho từng SKU. Máy chủ chỉ chấp nhận lượng không vượt tồn bán được lúc lưu.
3. Trong đợt, lượng dành cho kênh đó được trừ khỏi lượng xuất cho kênh khác. Lượng dành riêng được cộng vào lượng xuất cho kênh đích; luôn chặn số âm.
4. Đơn sàn đã ghi nhận từ kênh đích làm giảm tồn vật lý và lượng dành riêng cùng SKU, tối đa đến lượng giữ còn lại.
5. Khi kết thúc, hệ thống giải phóng phần giữ còn lại. Cửa hàng có thể kết thúc sớm; thao tác được ghi nhật ký.

## Tiêu chí chấp nhận

- AC1. Tồn 20, đơn đang giữ 2, vùng đệm 1, dành Flash Sale 5 cho TikTok: xuất Shopee tối đa 12; xuất TikTok tối đa 17; số xuất không âm.
- AC2. Giữ 5 khi lượng bán được chỉ còn 4 → từ chối toàn bộ, không đổi dữ liệu.
- AC3. Ghi đơn TikTok 2 chiếc cùng SKU trong đợt → tồn vật lý và lượng dành riêng đều giảm 2; ghi lại cùng đơn không giảm lần hai.
- AC4. Ghi đơn kênh khác → không tiêu lượng dành riêng TikTok.
- AC5. Kết thúc đợt → giải phóng đúng lượng còn giữ, không thay đổi sổ tồn vật lý.
- AC6. Hai người cùng giữ phần tồn cuối cùng → tối đa một thao tác thành công.
- AC7. Tenant khác, cửa hàng khác hoặc người không đủ quyền không xem, tạo, sửa hay kết thúc được đợt.

## Ca lỗi

Đơn được nhập đồng thời với thao tác giữ; nhập lặp file sàn; SKU bị đổi ghép sau khi tạo đợt; hết thời gian hoặc kết thúc sớm; mất mạng sau khi lưu; hai đợt cùng giữ một SKU.

## Lạm dụng

- **Nhân viên:** giữ tồn để làm thiếu hàng ở kênh khác; chỉ chủ/quản lý được tạo hoặc kết thúc, mọi thay đổi có nhật ký.
- **Khách:** đặt nhiều đơn để vượt lượng còn bán; giữ tồn phải được khóa nguyên tử ở máy chủ.
- **Partner:** không có quyền truy cập dữ liệu tồn và chiến dịch của cửa hàng.
- **Tenant khác:** RLS và khóa ngoại ghép phải chặn đọc/ghi chéo tenant.

## Dữ liệu và API

Thêm bản ghi giữ tồn có tenant, cửa hàng, kênh, SKU nội bộ, mã SKU sàn, lượng ban đầu, lượng còn giữ, thời gian bắt đầu/kết thúc, trạng thái và người tạo. RLS bắt buộc; lịch sử chỉ ghi thêm. Ghi đơn sàn, thay đổi lượng giữ và sổ tồn phải nhất quán trong transaction; thao tác lặp không được trừ hai lần.

API dự kiến: xem danh sách đợt; tạo đợt; kết thúc đợt; xem lượng xuất theo kênh. Không gọi API bên ngoài trong transaction.

## Dữ liệu cá nhân và pháp lý

Không lưu dữ liệu cá nhân mới. Dùng mã đơn và SKU nội bộ đã có.

## Phát hành

Migration bổ sung bảng; không sửa sổ tồn cũ. Bật sau migration. Theo dõi xung đột giữ tồn, lần xuất số 0 và số SKU chưa ghép.

## Câu hỏi còn mở

- Giả định: đơn bán từ đúng kênh tiêu thụ lượng Flash Sale của SKU đó, kể cả file đơn không ghi mã chương trình; báo cáo tuần 2 nói sàn khai lượng Flash Sale riêng, nhưng cấu trúc file hiện tại không bảo đảm có mã chương trình.
- Đợt có cần nhiều khoảng giờ trong cùng ngày hay một khoảng thời gian liên tục là đủ?

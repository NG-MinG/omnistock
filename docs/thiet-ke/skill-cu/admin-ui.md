---
name: admin-ui
description: Thiết kế và viết màn hình quản trị Omnistock chuyên nghiệp - khung trang, tổng quan, bảng dữ liệu, form, duyệt việc nhạy cảm, đối soát, phân quyền theo vai trò, trạng thái rỗng, lỗi, đang tải. Dùng khi làm hoặc sửa bất kỳ màn hình nào trong apps/admin, gồm cổng partner và trang vận hành nền tảng.
---

# Màn hình quản trị Omnistock

Đọc cùng `omnistock-design` (hình thức), `frontend-conventions` và `shadcn`. Màn hình chạm tiền, duyệt, quyền đọc thêm `fraud-controls`, `money-and-orders`. Biểu đồ: dùng skill `dataviz` nếu máy có.

Giao diện tự nó là mức Xanh, nhưng tính năng phía sau vẫn cần đặc tả theo mức của tính năng đó.

## Ai dùng, ở đâu

| Người | Thiết bị | Màn hình đầu tiên phải trả lời |
|---|---|---|
| Chủ quán | **Điện thoại**, buổi sáng | Tiền hôm qua đủ không, còn khoản nào phải xem |
| Quản lý | Laptop và điện thoại, giữa ca | Việc gì đang chờ duyệt, món nào hết |
| Kho, kế toán | Laptop | Danh sách để làm lần lượt |
| Partner | Laptop | Quán nào kẹt ở bước triển khai nào. **Không** thấy doanh thu |
| Vận hành nền tảng | Laptop | Quán nào cần hỗ trợ. Không mặc nhiên thấy dữ liệu quán |

"Chuyên nghiệp" ở đây là: tìm nhanh, đọc đúng số, khó bấm nhầm, không giật. Không phải nhiều thẻ và biểu đồ.

## Khung trang

- Thanh bên theo việc: Tổng quan · Cần xử lý · Bán hàng · Thực đơn · Tiền và ca · Báo cáo · Nhân viên · Cài đặt. Chỉ hiện mục đã làm xong và vai trò đó dùng được; không để mục "sắp ra mắt".
- Tên quán đang chọn luôn hiện. Đổi quán hoặc cửa hàng là đổi URL.
- Điện thoại: thanh dưới tối đa 5 mục, phần còn lại trong "Thêm".
- `Ctrl/⌘ K` để tìm món, đơn, nhân viên; tìm không cần dấu.
- Đầu trang: tiêu đề, một câu trạng thái nếu có ích, **một** nút chính bên phải.

## Tổng quan

1. Trên cùng là kết luận bằng chữ: "Hôm qua khớp" hoặc "Còn 3 khoản cần xem, tổng 350.000 ₫", bấm vào ra đúng danh sách.
2. Việc đang chờ, việc gấp nhất trước.
3. Sau đó mới tới doanh thu, có mốc so sánh cùng thứ tuần trước. Ngày chưa chốt ghi "tạm tính".

Mỗi con số có khoảng thời gian, cửa hàng áp dụng và bấm được để xem các dòng tạo nên nó. Số ước tính (giá vốn, lãi món) luôn ghi "ước tính". Không vẽ biểu đồ khi một con số hoặc bảng 5 dòng đã đủ.

## Bảng dữ liệu

- TanStack Table + `Table` của shadcn/ui, dùng thẻ `<table>` thật. Số căn phải, `tabular-nums`; chữ căn trái; không căn giữa.
- Cột đầu là thứ nhận ra dòng (tên món, mã đơn) và là liên kết. Mã đơn hiển thị ngắn, chép được.
- Lọc, sắp xếp, trang nằm trên URL. Trên 50 dòng thì phân trang ở server theo con trỏ; không tải hết rồi lọc.
- Mỗi trạng thái có chữ kèm màu, không chỉ màu. Một trạng thái một tên gọi trên toàn hệ thống, theo `docs/08-nghiep-vu-chuan.md`.
- Dòng đã hủy vẫn hiện, gạch số tiền, có lý do và người duyệt. Không ẩn đi.
- Tải thêm giữ dữ liệu cũ trên màn hình, không nháy trắng. Chọn nhiều dòng thì nói rõ đang chọn bao nhiêu và chọn trên trang này hay tất cả.
- Điện thoại: đổi thành danh sách hai dòng (tên + số tiền, phụ + trạng thái), không kéo ngang.
- Xuất file có thể mang dữ liệu khách ra ngoài: theo quyền, có nhật ký ở server.

## Form

- React Hook Form + Zod cho lỗi thấy ngay; API vẫn là nơi quyết định. Một cột, nhãn phía trên, không dùng chữ mờ trong ô thay nhãn.
- Nút lưu bật sẵn; bấm mà sai thì chỉ ra chỗ sai. Đang gửi thì nút quay và không bấm lại được.
- Dài thì chia nhóm có tên; thứ ít dùng cho vào "Nâng cao". Rời trang khi chưa lưu thì hỏi.
- Sửa nhanh một giá trị (giá, hết món) làm ngay tại dòng. Tạo mới nhiều trường mở trang riêng; `Sheet` cho việc vừa; `Dialog` chỉ để xác nhận hoặc hỏi một, hai trường.
- Nhập giá: cho thấy giá cũ, giá mới và nơi áp dụng ("3 cửa hàng, trừ Quận 1 đang có giá riêng").

## Việc nhạy cảm

Hủy, hoàn, giảm giá, sửa giá, đóng ca, đổi tài khoản nhận tiền, đổi quyền:

- Nút ghi đúng việc và số: "Hoàn 120.000 ₫", không phải "Đồng ý". Nêu hậu quả trước khi bấm.
- Bắt chọn lý do từ danh sách; "Khác" thì phải gõ. Hiện ai xin, ai duyệt, lúc nào.
- **Người xin không tự duyệt:** không hiện nút duyệt cho người xin; trường hợp ngoại lệ do API quyết.
- Màn hình duyệt đủ thông tin để quyết trên điện thoại: món, bàn, giờ gửi bếp, đã nấu chưa, đã in tạm tính chưa.
- Không có nút "Xóa" cho đơn, giao dịch, sổ kho, nhật ký. Sửa sai là tạo bản ghi mới.
- **Đếm mù:** thu ngân đếm xong mới thấy số hệ thống. Không để lộ qua tiêu đề, cache hay phản hồi API; nếu API trả sớm số đó thì sửa API.
- Không có nút "đã nhận tiền" cho chuyển khoản. Chỉ hiện "chờ ngân hàng xác nhận".
- Dùng "cần xem lại", không dùng "gian lận".

## Đủ trạng thái

Mỗi màn hình có: đang tải (khung xương đúng hình dạng, hiện sau 200 ms) · rỗng lần đầu (nói để làm gì, một nút bắt đầu) · rỗng do lọc (nút bỏ lọc) · lỗi (giữ thứ đang có, thử lại) · không có quyền · dữ liệu cũ khi mất mạng (ghi giờ cập nhật) · tên rất dài, số rất lớn.

## Hình thức

- Nền trung tính, một màu nhấn cho hành động chính. Đỏ chỉ cho lỗi và việc không đảo lại được; hổ phách nhạt cho cần xem; đã khớp thì chàm nhạt. Màu qua token, không viết mã màu trong thành phần.
- Cỡ chữ, màu, bố cục theo `omnistock-design`. 16 px cho ô nhập trên điện thoại (nhỏ hơn thì iOS tự phóng to). Tối đa 4 cỡ chữ một màn hình. Kiểm font với dấu tiếng Việt.
- Phân nhóm bằng khoảng trắng và đường kẻ trước, thẻ sau; không lồng thẻ trong thẻ. Vùng chạm tối thiểu 44 px trên điện thoại.
- Chuyển động theo `omnistock-design`, chỉ để cho thấy thứ gì vừa đổi.
- Câu báo nói chuyện gì xảy ra và làm gì tiếp: "Chưa lưu được giá. Người khác vừa sửa món này." Không "Oops", không mã lỗi trần.

## Màn hình mẫu nên làm đầu tiên

**Thực đơn**, vì API đã có đủ: danh sách theo nhóm, sửa món, giá riêng theo cửa hàng, báo hết món, lịch sử giá. Nó dùng gần hết quy tắc ở trên (bảng, form, xung đột sửa, quyền, giá `null`), nên làm kỹ rồi lấy làm mẫu cho các màn sau.

## Xong khi

- [ ] Từng vai trò mở màn hình đều thấy đúng phần của mình; gọi thẳng URL không có quyền thì được báo rõ
- [ ] Đủ các trạng thái ở trên, đã nhìn bằng mắt ở 360 và 1440 px
- [ ] Làm trọn việc chính chỉ bằng bàn phím; axe không báo lỗi
- [ ] Hai người sửa cùng lúc, bấm hai lần, mất mạng giữa chừng: không mất dữ liệu, không trùng
- [ ] Số trên màn hình khớp API, không tự tính

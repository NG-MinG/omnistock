---
name: admin-ui
description: Cách một màn hình quản trị Omnistock hoạt động - vai trò nào thấy gì, bảng dữ liệu, form, duyệt việc nhạy cảm, đếm mù, trạng thái rỗng, lỗi, đang tải. Không nói về hình thức (đó là omnistock-design). Dùng khi làm hoặc sửa bất kỳ màn hình nào trong apps/admin, gồm cổng partner và trang vận hành nền tảng.
---

# Màn hình quản trị Omnistock

Trang này nói màn hình **hoạt động** ra sao. Trông thế nào, chứa bao nhiêu thứ: `omnistock-design` quyết định. Màn hình chạm tiền, duyệt, quyền đọc thêm `fraud-controls`, `money-and-orders`. Biểu đồ: dùng skill `dataviz` nếu máy có.

Giao diện tự nó là mức Xanh, nhưng tính năng phía sau vẫn cần đặc tả theo mức của tính năng đó.

## Ai dùng, ở đâu

| Người | Thiết bị | Màn hình đầu tiên phải trả lời |
|---|---|---|
| Chủ quán | **Điện thoại**, buổi sáng | Tiền hôm qua đủ không, còn khoản nào phải xem |
| Quản lý | Laptop và điện thoại, giữa ca | Việc gì đang chờ duyệt, hàng nào hết |
| Kho, kế toán | Laptop | Danh sách để làm lần lượt |
| Partner | Laptop | Quán nào kẹt ở bước triển khai nào. **Không** thấy doanh thu |
| Vận hành nền tảng | Laptop | Quán nào cần hỗ trợ. Không mặc nhiên thấy dữ liệu quán |

"Chuyên nghiệp" ở đây là: tìm nhanh, đọc đúng số, khó bấm nhầm, không giật. Không phải nhiều thẻ và biểu đồ.

## Khung trang

- Menu xếp theo việc, danh sách mục ở `session/tenant-shell.tsx`. Chỉ hiện mục đã làm xong và vai trò đó dùng được; không để mục "sắp ra mắt".
- Tên quán đang chọn luôn hiện. Đổi quán hoặc cửa hàng là đổi URL.
- Điện thoại: thanh dưới tối đa 5 mục, phần còn lại trong "Thêm".
- `Ctrl/⌘ K` để tìm hàng, đơn, nhân viên; tìm không cần dấu.

## Trong ngày

1. Trên cùng là kết luận ngắn: "Hôm qua khớp" hoặc "3 khoản cần xem", bấm vào ra đúng danh sách.
2. Việc đang chờ, việc gấp nhất trước.
3. Sau đó mới tới doanh thu, có mốc so sánh cùng thứ tuần trước. Ngày chưa chốt ghi "tạm tính".

Khoảng thời gian và cửa hàng ghi một lần ở đầu trang, áp cho mọi số bên dưới; số nào khác phạm vi mới ghi riêng. Bấm vào số thì xem được các dòng tạo nên nó. Số ước tính (giá vốn, lãi từng mặt hàng) luôn ghi "ước tính".

## Bảng dữ liệu

- TanStack Table + `Table` của shadcn/ui, dùng thẻ `<table>` thật. Số căn phải, `tabular-nums`; chữ căn trái; không căn giữa.
- Cột đầu là thứ nhận ra dòng (tên hàng, mã đơn) và là liên kết. Mã đơn hiển thị ngắn, chép được.
- Lọc, sắp xếp, trang nằm trên URL. Trên 50 dòng thì phân trang ở server theo con trỏ; không tải hết rồi lọc.
- Một trạng thái một tên gọi trên toàn hệ thống, theo `docs/08-nghiep-vu-chuan.md`.
- Dòng đã hủy vẫn hiện, gạch số tiền; lý do và người duyệt xem khi mở dòng. Không ẩn đi.
- Tải thêm giữ dữ liệu cũ trên màn hình, không nháy trắng. Chọn nhiều dòng thì nói rõ đang chọn bao nhiêu và chọn trên trang này hay tất cả.
- Điện thoại: đổi thành danh sách hai dòng, không kéo ngang.
- Xuất file có thể mang dữ liệu khách ra ngoài: theo quyền, có nhật ký ở server.

## Form

- React Hook Form + Zod cho lỗi thấy ngay; API vẫn là nơi quyết định. Một cột, nhãn phía trên, không dùng chữ mờ trong ô thay nhãn.
- Nút lưu bật sẵn; bấm mà sai thì chỉ ra chỗ sai. Đang gửi thì nút quay và không bấm lại được.
- Dài thì chia nhóm có tên; thứ ít dùng cho vào "Nâng cao". Rời trang khi chưa lưu thì hỏi.
- Sửa nhanh một giá trị (giá, hết hàng) làm ngay tại dòng. Tạo mới nhiều trường mở trang riêng; `Sheet` cho việc vừa; `Dialog` chỉ để xác nhận hoặc hỏi một, hai trường.
- Nhập giá: cho thấy giá cũ, giá mới và nơi áp dụng ("3 cửa hàng, trừ Quận 1 đang có giá riêng").

## Việc nhạy cảm

Hủy, hoàn, giảm giá, sửa giá, đóng ca, đổi tài khoản nhận tiền, đổi quyền:

- Nút ghi đúng việc và số: "Hoàn 120.000 ₫", không phải "Đồng ý". Hậu quả là một câu ngắn cạnh nút.
- Bắt chọn lý do từ danh sách; "Khác" thì phải gõ. Hiện ai xin, ai duyệt, lúc nào.
- **Người xin không tự duyệt:** không hiện nút duyệt cho người xin; trường hợp ngoại lệ do API quyết.
- Màn hình duyệt: hàng chỉ có việc, số tiền, đơn và người xin; giờ xin, đã in tạm tính chưa hiện khi mở hàng, ngay trên nút duyệt.
- Không có nút "Xóa" cho đơn, giao dịch, sổ kho, nhật ký. Sửa sai là tạo bản ghi mới.
- **Đếm mù:** thu ngân đếm xong mới thấy số hệ thống. Không để lộ qua tiêu đề, cache hay phản hồi API; nếu API trả sớm số đó thì sửa API.
- Không có nút "đã nhận tiền" cho chuyển khoản. Chỉ hiện "chờ ngân hàng xác nhận".
- Dùng "cần xem lại", không dùng "gian lận".

## Đủ trạng thái

Mỗi màn hình có: đang tải (khung xương đúng hình dạng, hiện sau 200 ms) · rỗng lần đầu (nói để làm gì, một nút bắt đầu) · rỗng do lọc (nút bỏ lọc) · lỗi (giữ thứ đang có, thử lại) · không có quyền · dữ liệu cũ khi mất mạng (ghi giờ cập nhật) · tên rất dài, số rất lớn.

## Câu báo

Nói chuyện gì xảy ra và làm gì tiếp: "Chưa lưu được giá. Người khác vừa sửa mặt hàng này." Không "Oops", không mã lỗi trần.

## Xong khi

- [ ] Từng vai trò mở màn hình đều thấy đúng phần của mình; gọi thẳng URL không có quyền thì được báo rõ
- [ ] Qua đủ bốn lượt của `ui-check`
- [ ] Làm trọn việc chính chỉ bằng bàn phím; axe không báo lỗi
- [ ] Hai người sửa cùng lúc, bấm hai lần, mất mạng giữa chừng: không mất dữ liệu, không trùng
- [ ] Số trên màn hình khớp API, không tự tính

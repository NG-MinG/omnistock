---
name: ui-check
description: Kiểm một màn hình Omnistock đã làm xong, hoặc tìm lỗi khi người dùng nói giao diện rối, nhiều chữ, khó dùng, vỡ, lệch - đếm nội dung theo giới hạn, đi thử luồng việc, đưa dữ liệu xấu vào, soi mã. Dùng SAU khi sửa giao diện; muốn biết phải vẽ thế nào thì đọc omnistock-design.
---

# Kiểm giao diện

> Gộp từ sáu skill ngoài, đã dịch, rút gọn và sửa: `pbakaus/impeccable` e5dff61 (Apache 2.0) · `emilkowalski/skill` 82d613b · `Owl-Listener/designer-skills` 42241ae · `jakubkrehel/skills` 2c72762 · `Leonxlnx/taste-skill` bada7b7 · `vercel-labs/agent-skills` 18e8440, gồm `web-design-guidelines` (đều MIT). Giấy phép ở `licenses/`.

Trang này **không đặt luật hình thức**; chuẩn nằm ở `omnistock-design`. Chỉ hỏi: đã đạt chưa? Làm đủ bốn lượt, theo thứ tự.

## Lượt 1: đếm trên ảnh

`make preview`, mở ảnh 390, 820 và 1440 px. Không phê bình từ mã.

1. Viết một câu: màn này để ai làm **một việc** gì. Không viết được thì màn đang gánh nhiều việc: tách.
2. Đếm từng dòng trong bảng "Giới hạn của một màn". Ghi số đếm được, không ghi "ổn".
3. Che từng thứ một: bỏ đi mà vẫn làm được việc chính thì bỏ thật, hoặc chuyển vào chi tiết.
4. Thu ảnh còn một phần tư: thứ nổi nhất có đúng là việc chính không? Có hai thứ tranh nhau không?

## Lượt 2: đi thử luồng

Chọn một người, một việc ("phục vụ ghi phở không hành cho bàn 5"). Đếm số chạm.

| Hỏi | Đạt khi |
|---|---|
| Biết việc vừa bấm đã xong? | Thấy thứ đó đổi. Nó biến mất thì báo bằng `done` của `useAction`. Không báo thêm |
| Bấm nhầm thì sao? | Đảo lại được: có lối lùi tại chỗ, **không hỏi lại**. Không đảo được: nêu hậu quả rồi mới cho bấm |
| Phải chọn trong danh sách thả? | Đến 8 lựa chọn dùng `ChoiceGrid`; hơn thì `PickOne` (có ô tìm) |
| Phải gõ? | Số nhỏ có − +, tiền có mệnh giá, vẫn gõ được |
| Máy tự biết được không? | Điền sẵn. **Trừ** lý do, số tiền đếm được, quyết định duyệt |
| Phải nhớ từ màn trước? | Không. Thứ cần để quyết nằm cạnh nút quyết |
| Mất mạng, tải lại? | Còn thứ đang nhập và mã chống trùng |
| Quay lại? | Đúng chỗ vừa rời, giữ lọc và vị trí cuộn |
| Ngón cái với tới? | Việc hay làm ở nửa dưới, vùng chạm 44 px |

## Lượt 3: dữ liệu xấu

Đưa vào qua API hoặc dữ liệu mẫu, không sửa mã giao diện. Trộn dài và ngắn trong cùng danh sách.

| Trường | Giá trị |
|---|---|
| Tên quán | Hộ kinh doanh Bún bò Huế Cô Ba Nguyễn Thị Minh Khai chi nhánh 2 |
| Tên món | Lẩu thái hải sản chua cay cỡ đại (5–6 người) kèm bún, rau, đậu hũ · `Cơm` |
| Ghi chú | Lớn, ít đường, nhiều đá, thêm trân châu trắng, không ống hút, dị ứng đậu phộng |
| Tên bàn | Phòng lạnh VIP 2 – cạnh cửa sổ · `1` |
| Tiền | 0 ₫ · 12.500.000 ₫ |
| Email | nguyenthiphuonganh.quanlychinhanh2@congtytnhhthuongmai.com.vn |
| Số lượng | 0, 1, 99; 60 bàn; 200 món; 40 phiếu bếp |
| Trạng thái | Đang tải, rỗng, rỗng do lọc, lỗi, mất mạng, hết quyền |

Đạt khi: ô trong lưới cao bằng nhau, cột số thẳng, nút không rớt hàng so le, không kéo ngang ở 360 px, không gì bị che bởi thanh dính, phóng to 200% vẫn dùng được.

## Lượt 4: soi mã

- Bàn phím làm được hết, thấy tiêu điểm, thanh dính không che tiêu điểm. `<button>` cho việc, `<a>`/`<Link>` cho đường đi.
- Ô nhập có nhãn thật, đúng `type`, `inputmode`, `autocomplete`; không chặn dán. Lỗi nằm cạnh ô, đưa tiêu điểm tới lỗi đầu.
- Nút gửi bật sẵn, chỉ khóa khi đang gửi. Rời khi chưa lưu thì hỏi.
- Lọc, tab, trang nằm trên URL. Trên 50 mục thì phân trang hoặc `content-visibility`.
- Ảnh có `width`, `height`; dưới màn đầu thì `loading="lazy"`. Hình trang trí `alt=""` hoặc `aria-hidden`.
- Không `transition: all`, không `outline-none` trống, không cấm phóng to, không `autoFocus` trên điện thoại.
- Hộp nổi có `overscroll-behavior: contain`; thanh dính chừa `env(safe-area-inset-bottom)`.
- Kết quả đến sau (đã lưu, lỗi, số vừa đổi) nằm trong vùng `role="status"` hoặc `alert`. Tiêu đề đúng cấp, có lối "Tới nội dung chính".
- Kéo, vuốt đều có nút bấm thay thế. Ô mã, email, tên đăng nhập `spellCheck={false}`.
- `touch-action: manipulation` cho nút; đích của liên kết trong trang có `scroll-mt`.
- Dùng `…` thay ba dấu chấm; tiền, giờ, số qua `Intl`; số và đơn vị không tách dòng.
- Màu `theme-color` khớp đầu trang. Danh sách trên 50 mục không vẽ lại cả danh sách ở mỗi phím gõ.
- Chi tiết tiếp cận: `accessibility`.

## Báo kết quả

Mỗi lỗi một dòng, nặng trước: **phải sửa** (không làm được việc, hiểu sai, mất dữ liệu, vượt giới hạn, vỡ), **nên sửa** (chậm, dễ nhầm), **thêm thì tốt**. Ghi ở đâu, số đếm hoặc giá trị gây lỗi, cách sửa. Sửa thành phần dùng chung trước. "Cảm giác chật" không phải lỗi; "đầu trang 410 px, giới hạn 220" mới là lỗi.

Chỉ nói đã kiểm khi đã mở ảnh ra xem.

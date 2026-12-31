---
name: ui-motion
description: Chuyển động và phản hồi giao diện - khi nào nên và không nên động, thời lượng, đường cong, nút bấm, hộp thoại, danh sách tự cập nhật, chuyển động ngắt được giữa chừng. Dùng khi thêm hoặc rà transition, animation, trạng thái bấm, hoặc khi giao diện thấy chậm, giật, nhảy.
---

# Chuyển động

> Nguồn: github.com/emilkowalski/skill (`emil-design-eng`, `interrupt-ui`), commit 82d613b, giấy phép MIT (xem LICENSE). Đã dịch, rút gọn và sửa cho Omnistock.

## Có nên động không

| Tần suất | Quyết định |
|---|---|
| Hơn 100 lần một ngày: chọn món, gửi bếp, phím tắt | Không động. Chỉ phản hồi lúc bấm |
| Vài chục lần: đổi mục, di chuột | Gần như không |
| Thỉnh thoảng: hộp thoại, phiếu trượt, thông báo | Bình thường |
| Hiếm: lần đầu dùng | Có thể thêm chút vui |

Phải trả lời được "vì sao nó động": cho biết từ đâu ra, trạng thái vừa đổi, hoặc đã nhận lệnh. "Cho đẹp" thì bỏ.

**Màn hình tự tải lại** (bàn, bếp, chờ duyệt): không cho danh sách trượt hay nhấp nháy mỗi lần tải. Món mới chỉ đổi nền một lần khi xuất hiện.

## Cách động

- Dưới 300 ms; nút 100–160, menu 150–200, hộp thoại và phiếu trượt tới 300.
- Vào và ra dùng `ease-out` mạnh: `cubic-bezier(0.23, 1, 0.32, 1)`. Phiếu trượt: `cubic-bezier(0.32, 0.72, 0, 1)`. Không dùng `ease-in`.
- Ghi đúng thuộc tính, không `transition: all`. Ưu tiên `transform`, `opacity`.
- Nút: `:active { transform: scale(0.98) }`. Không hiện từ `scale(0)`; bắt đầu từ 0.95 kèm `opacity`.
- Menu nở từ nút mở nó; hộp thoại nở từ giữa.
- Có `prefers-reduced-motion`: bỏ di chuyển, giữ đổi màu.

## Ngắt được giữa chừng

1. Luôn đi tiếp từ vị trí hiện tại.
2. Không bắt người dùng chờ chuyển động xong mới bấm được.
3. Trạng thái đổi ngay khi bấm; chuyển động chỉ thể hiện nó.

| Thấy | Do | Sửa |
|---|---|---|
| Nhảy tới mở hẳn rồi mới đóng | `@keyframes` | `transition` với `data-starting-style` của Base UI hoặc `@starting-style` |
| Bấm lại thì chạy từ đầu | Đổi `key` | Giữ phần tử, đổi trạng thái |
| Đóng rồi mà trang vẫn không bấm được | Lớp phủ còn đang mờ dần | `pointer-events: none` ngay khi bắt đầu đóng |

Kiểm bằng cách mở rồi đóng ngay khi chưa mở xong, bấm năm lần trong một giây, và nhấn Esc giữa chừng.

## Không nhảy bố cục

Giữ chỗ cho dữ liệu sắp tới bằng khung xương đúng kích thước. Nút không đổi bề rộng khi sang trạng thái đang gửi. Số dùng `tabular-nums`.

---
name: ui-stress-test
description: Thử giao diện bằng dữ liệu xấu nhưng có thật - tên rất dài, số lớn, danh sách rỗng, 1 mục, 200 mục, thiếu trường, màn hình hẹp, phóng to. Dùng trước khi coi một màn hình là xong, hoặc khi giao diện chỉ mới xem với dữ liệu mẫu đẹp.
---

# Thử giao diện bằng dữ liệu xấu

> Nguồn: github.com/emilkowalski/skill (`break-ui`), commit 82d613b, giấy phép MIT (xem LICENSE). Đã dịch, rút gọn và thay dữ liệu mẫu cho quán Việt Nam.

Dữ liệu mẫu thường được chọn cho đẹp. Việc ở đây là bỏ sự chọn lọc đó.

## Luật

1. **Có thể xảy ra thật**, hoặc là giới hạn lấy từ schema, database. Không dùng `aaaaaaa`. Không tìm thấy giới hạn thì chính đó là một lỗi cần báo.
2. **Đổi dữ liệu, không đổi code giao diện.** Đưa vào qua API hoặc dữ liệu test.
3. Trộn nhiều kiểu xấu trong một danh sách, như ngoài đời.

## Dữ liệu cho Omnistock

| Trường | Giá trị xấu |
|---|---|
| Tên quán | Hộ kinh doanh Bún bò Huế Cô Ba Nguyễn Thị Minh Khai chi nhánh 2 |
| Tên món | Lẩu thái hải sản chua cay cỡ đại (5–6 người) kèm bún, rau, đậu hũ · `Cơm` |
| Tùy chọn, ghi chú | Lớn, ít đường, nhiều đá, thêm trân châu trắng, không ống hút, dị ứng đậu phộng |
| Tên bàn | Phòng lạnh VIP 2 – cạnh cửa sổ · `1` |
| Tiền | 0đ · 12.500.000đ · hoàn đúng bằng số đã thu |
| Email | nguyenthiphuonganh.quanlychinhanh2@congtytnhhthuongmai.com.vn |
| Số lượng | 0, 1, 99; 60 bàn; 200 món; 40 thẻ bếp cùng lúc |
| Thiếu | Không ghi chú, không mô tả, chưa có ca, chưa có món |
| Thời gian | Khách ngồi 5 tiếng, đơn qua nửa đêm |

Xem ở 360, 820, 1440 px; phóng to 200%; quán có nhiều cửa hàng; từng vai trò.

## Triệu chứng

| Thấy | Do | Sửa |
|---|---|---|
| Chữ tràn khỏi khung | Con của flex/grid có `min-width: auto` | `min-w-0`; lưới dùng `minmax(0, 1fr)` |
| Email chạy ra ngoài | Không có chỗ ngắt | `overflow-wrap: anywhere` |
| Nút cuối dòng bị đẩy mất | Phần giữa chiếm hết chỗ | Phần giữa `min-w-0`, nút `shrink-0` |
| Nhãn trạng thái gãy hai dòng | Nhãn bị co | `whitespace-nowrap shrink-0` |
| Icon méo | Bị co | `shrink-0` |
| Số nhảy khi cập nhật | Chữ số không đều | `tabular-nums` |
| Dấu tiếng Việt bị cụt | Giãn dòng sít, `overflow: hidden` | `leading` từ 1.2 |
| Nút dính đáy che dòng cuối | Thiếu đệm dưới | Thêm `padding-bottom` bằng chiều cao thanh |

**Cắt hay xuống dòng:** tên món, tên bàn, lý do thì xuống dòng. Email, mô tả phụ thì cắt và có chỗ xem đủ. Tiền, số lượng, giờ thì **không bao giờ cắt**.

## Báo kết quả

Mỗi lỗi một dòng: mức (**hỏng**, **xấu**, **mong manh**), trường, giá trị gây lỗi, chuyện gì xảy ra, cách sửa. Ghi cả thứ đã thử mà không hỏng.

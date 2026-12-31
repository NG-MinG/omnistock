# 12. Hướng dẫn sử dụng trên trang giới thiệu

Ngày 23/12/2026, máy dev, Chromium. **Đạt 17/17 test** của `apps/landing`.

## Đã làm
- `/guides/`: bảy bài có ảnh bìa, chọn theo vai trò, một ngày ở quán, danh sách mọi việc, phần chưa làm được.
- `/guides/<bài>/`: quy trình, quy tắc, từng việc có ảnh và số bước, mục "Hay gặp". Trang chủ có mục dẫn tới.
- Nội dung đọc từ `docs/huong-dan` lúc đóng gói. Sửa bài ở đó là đủ.
- Việc của người vận hành Omnistock tách sang bài 8, không đưa lên web.

## Kết quả

| Kiểm | Kết quả |
|---|---|
| 8 trang ở 360, 768, 1440 px: không kéo ngang, axe không báo lỗi, không vi phạm CSP | Đạt |
| Mọi ảnh trong bài tải được | Đạt |
| Mọi đường dẫn và mục đều có thật | Đạt |
| Không còn chữ nội bộ ("người vận hành", "đặc tả", "kiểm thử", lệnh `make`) | Đạt |
| Tắt JavaScript: từ trang chủ tới mục Tách bill, bấm ảnh mở bản lớn | Đạt |

Tốc độ trên điện thoại 390 px, CPU chậm 4 lần, 4G giả lập, ở trang chủ, mục lục và bài dài nhất (Bán tại bàn): LCP 0,46–0,70 giây (ngưỡng 2,5), CLS dưới 0,001 (ngưỡng 0,1), tải lần đầu 61–83 KB (ngưỡng 500).

## Sửa trong lúc làm
- Ảnh đứng cặp "ảnh trái, ảnh phải" không đọc được trên điện thoại: mỗi ảnh nay có bước riêng.
- Mục lục bài mở sẵn đẩy tiêu đề xuống dưới: trên điện thoại nay đóng lại.
- Bài 6 ghi sai tên mục "Báo chủ quán", tên đúng là **Báo tin**.

## Còn lại
- Ảnh màn hình máy tính trên điện thoại phải bấm vào phóng to mới đọc rõ chữ.
- Trang vẫn `noindex`, chờ tên miền và kênh liên hệ. Chưa có chủ quán thật nào đọc thử.

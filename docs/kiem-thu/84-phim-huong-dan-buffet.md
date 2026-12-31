# 84. Phim hướng dẫn quán buffet

Ngày thử: 29 và 30/12/2026, trên máy dev. Sáu phim, chuyển qua lại được ngay trên trang phim của trang giới thiệu:

| Phim | Dài | Số việc | Nặng |
|---|---|---|---|
| Cả quán (`/guides/buffet-service-film/`) | 8 phút 8 giây | 17 | 23 MB |
| Phục vụ (`/guides/waiter-film/`) | 6 phút 22 giây | 14 | 15 MB |
| Thu ngân (`/guides/cashier-film/`) | 6 phút 7 giây | 12 | 17 MB |
| Bếp (`/guides/kitchen-film/`) | 3 phút 26 giây | 8 | 9 MB |
| Quản lý (`/guides/manager-film/`) | 6 phút 6 giây | 14 | 17 MB |
| Khách (`/guides/guest-film/`) | 4 phút 15 giây | 11 | 11 MB |


Phim cả quán có trước; năm phim theo vai trò làm thêm sau khi người dùng muốn chi tiết hơn cho từng người. Bản đầu của phim cả quán (3 phút 43 giây) bị chê đọc nhanh, hiện nhanh, thiếu chú thích và lời chuyển đoạn. Các bản hiện tại: đọc khoảng 4 tiếng mỗi giây, nghỉ 0,9 giây giữa hai câu; mọi chương và mọi việc đều có câu dẫn có tiếng; mỗi lần bấm, gõ, chỉ vào đâu đều có nhãn đứng cạnh.

## Phim quay từ đâu
Trình duyệt bấm và gõ thật trên phần mềm đang chạy, với database riêng cho việc quay. Kịch bản: `apps/admin/film/<tên phim>.spec.ts`. Lời và thứ tự cảnh: `apps/studio/src/service-film/script.ts` (cả quán) và `roles/*.ts` (từng người).

## Đã thử

| Việc | Kết quả |
|---|---|
| Sáu kịch bản quay chạy hết mọi cảnh trên phần mềm thật | Đạt |
| Phim cả quán: lời, nhãn và hình khớp nhau ở cả 81 câu và mọi nhãn (xem bằng ảnh). Lượt đầu có khung chỉ sai chỗ lúc màn cuộn, tiền thối chưa kịp hiện, chữ mờ chồng sau câu dẫn: đã sửa và quay lại | Đạt |
| Năm phim theo vai trò: xem ảnh của mọi câu và mọi nhãn. Lượt đầu có phiếu bỏ 500 kg thịt, món xin hủy lại là món đã mang ra, lời nói "Tạm tính" trong khi màn hình ghi "Tổng", nút In tạm tính nằm ngoài khung, tên việc dài đè lên điện thoại: đã sửa và quay lại | Đạt |
| Trang chưa tải phim khi chưa bấm; bấm một đoạn thì phim chạy đúng chỗ, đoạn đó sáng lên | Đạt |
| Phim dài đúng như mục lục, có tiếng, có phụ đề | Đạt |
| Tắt JavaScript vẫn mở được phim, đọc được lời | Đạt (thử ở cỡ điện thoại) |
| Đổi từ phim này sang phim của người khác | Đạt |
| Ba cỡ màn 390, 820, 1440 px, không vi phạm CSP, cả sáu trang phim | Đạt |
| Toàn bộ test trang giới thiệu | 52/52 |

Test: `apps/landing/e2e/film.spec.ts`, `guide.spec.ts`.

## Còn lại
- Chưa có người nghe hết phim. Giọng "Hải Đăng" (VieNeu-TTS) đã cho Whisper nghe lại cả 358 câu, mỗi câu tối đa bốn lượt, giữ lượt rõ nhất. Khoảng 40 câu còn lệch một hai chữ, phần lớn là âm gần nhau (trống, chống; chờ, trờ). Nên nghe kỹ chữ "bill" ở hai việc: Khách trả riêng từng món (thu ngân), Bill không đúng thì báo (khách).
- Giờ trên màn hình là giờ lúc quay (buổi sáng), không phải giờ của ca tối.
- Lúc thử, loa của máy dev bị kẹt (cả `afplay` cũng không phát được) nên phim đứng yên khi mở trên máy đó. Test chạy với trình duyệt không dùng loa.
- Chưa thử trên điện thoại thật.
- Phim không có DIN-10 và phần chưa làm của vé buffet.

---
name: landing-page
description: Thiết kế và viết trang giới thiệu sản phẩm Omnistock nổi bật, có bản sắc quán Việt, tải nhanh, không bịa số liệu. Dùng khi làm trang chủ, trang tính năng, bảng giá, trang cho đại lý, bài viết trong apps/landing, hoặc khi viết lời quảng bá, chọn màu, chữ, ảnh cho trang công khai.
---

# Trang giới thiệu Omnistock

**Không theo `omnistock-design`** (người dùng quyết 25/12/2026). Hướng hình ảnh theo plugin `frontend-design`, đã chốt ở `docs/thiet-ke/ke-hoach-trang-gioi-thieu.md`; đổi hướng thì sửa trang đó. Trước khi xong: `ui-check`, `seo`, `core-web-vitals`.

## Một trang, một việc

- **Người đọc:** chủ cửa hàng bán lẻ hoặc quán ăn, đọc trên điện thoại, tranh thủ giữa giờ, đã nghe nhiều lời mời phần mềm.
- **Hai ngành ngang nhau:** ví dụ, ảnh và chuyện kể phải có cả bán lẻ lẫn quán ăn. Đơn sàn tự về ghi "sắp có" cho tới khi chạy thật.
- **Thông điệp:** yên tâm về tiền. Không phải "thêm một phần mềm tính tiền", không đua giá rẻ (`docs/09-giai-phap-nghiep-vu.md`).
- **Việc muốn họ làm:** đăng ký chạy thí điểm. Một nút chính, lặp lại cùng một câu chữ. Trang cho đại lý là trang riêng.

Ba câu chủ quán muốn trả lời mỗi sáng là khung nội dung: tiền hôm qua đủ không; có ai làm gì bất thường không; món nào đang mòn lãi.

## Chỉ nói điều có thật

- Mỗi tính năng ghi đúng tình trạng: **đang chạy** hoặc **sắp có**, đối chiếu `docs/06-lo-trinh.md` và code. Không chụp màn hình giả rồi trình bày như thật; hình minh họa phải ghi "minh họa".
- Cấm bịa: số khách hàng, phần trăm giảm thất thoát, lời khen, logo khách, giải thưởng, "đối tác chính thức" của Shopee, TikTok, Zalo, Facebook. Chưa có thì bỏ hẳn mục đó, không để chỗ trống giả.
- Không dùng con số 22% của nghiên cứu Mỹ để hứa với quán Việt. Không quảng cáo kênh báo tin là "ẩn danh tuyệt đối".
- Không gợi ý giấu doanh thu, né thuế. Không nói xấu đối thủ. "Số một", "tốt nhất", "duy nhất": không dùng; quy định quảng cáo chi tiết **chưa xác minh**, hỏi luật sư.
- Từ dùng cho nhân viên là "cần xem lại", không phải "gian lận", "ăn cắp".

## Hướng thiết kế

Màn đầu có một tiêu đề, một câu, một nút. Mỗi phần sau một ý, tối đa ba câu. Rồi tự hỏi: thay tên sản phẩm khác vào có vẫn hợp không? Nếu có thì làm lại.

**Ảnh phải như ảnh quảng cáo chụp thật: hiện đại, sang.** Người dùng đã bỏ bản dựng kiểu đồ chơi, rồi bỏ bản quầy gỗ, tường cũ, thùng nhựa. Vật liệu là đá, đồng, kính, da, len; mỗi cảnh một tông màu. Ảnh, phim, cảnh 3D dựng ở `apps/studio` (`docs/adr/0013-xuong-dung-phim.md`), dùng mẫu vật CC0, không nhãn hiệu thật. Phim luôn nằm đè lên ảnh tĩnh qua `components/film.astro`; phim lặp phải có nút dừng.

**Cảnh 3D** (`src/street/`) là phần thêm trên một trang đã đủ ảnh và chữ: ánh sáng nung sẵn, không đèn lúc chạy; mọi thứ nặng chỉ tải qua `whenAble` ở `src/able.ts`; luôn có nút dừng. Tiệm mới phải có cả ảnh lẫn bản nung. Đồ vật nằm yên; chỉ ánh sáng, máy quay, chữ trên tường và hơi nóng chuyển động. Không cho đồ vật bay, tách rời hay nhãn bật ra: người dùng đã chê xấu, thiếu chuyên nghiệp (28/12/2026). Kiểm chuyển động bằng chuỗi khung liên tiếp, không chỉ ảnh lúc dừng.

**Dấu hiệu làm theo khuôn, phải tránh:**
- Nền kem + chữ có chân + màu đất nung; nền đen + một màu chói; tím chuyển xanh.
- Ba thẻ tính năng bằng nhau có biểu tượng; nhãn viết hoa nhỏ trên mỗi tiêu đề; hàng số liệu to; đánh số 01/02/03 khi không phải các bước.
- Bo góc và đổ bóng mọi thứ; mọi phần cùng hiện dần khi cuộn; emoji làm biểu tượng.
- Sen, nón lá, trống đồng để tỏ ra "Việt Nam".

**Chữ.** Font phải có đủ dấu tiếng Việt; thử bằng `Ắ Ặ Ễ Ỗ Ự ỹ ₫ 1.250.000` ở mọi độ đậm sẽ dùng. Chữ tiêu đề cần `line-height` từ 1,1 trở lên để dấu không chạm dòng trên. Số tiền dùng số đều (`tabular-nums`) và phải nằm trong nhóm chữ được tải. Font tự phục vụ, định dạng woff2.

**Chuyển động.** Dồn vào dãy phòng 3D; các phần sau chỉ động theo tay cuộn (`animation-timeline`), không tự chạy trừ phim có nút dừng. CSS chỉ `transform`, `opacity`, `clip-path`, vị trí nền; tắt theo `prefers-reduced-motion`; nội dung vẫn đọc được khi không có JavaScript.

## Lời viết

- Câu ngắn, từ của chủ quán: "bill", "ca", "két", "chuyển khoản", "bom hàng". Tránh "giải pháp toàn diện", "chuyển đổi số", "tối ưu hóa", "hệ sinh thái".
- Nói tình huống rồi mới nói tính năng: "Khách chuyển thiếu 20.000đ, bàn đã dọn. Sáng mai bạn vẫn thấy khoản đó."
- Tiêu đề là một khẳng định cụ thể. Nút nói đúng việc sẽ xảy ra: "Đăng ký chạy thí điểm", không phải "Tìm hiểu thêm".
- Nói cả giới hạn: cần gì, chưa làm được gì. Người bị mời nhiều sẽ tin hơn.

## Kỹ thuật

- Astro xuất tĩnh (`output: 'static'`), không có máy chủ Node. JavaScript chỉ dùng cho phần cần bấm; ưu tiên `<script>` nhỏ hoặc `<details>` trước khi kéo React vào.
- Trang này ghim TypeScript 6, vì `astro check` chưa hỗ trợ bản 7 (đã thử 22/12/2026).
- Ngưỡng, đo trên điện thoại tầm trung và 4G giả lập: LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms; JavaScript ≤ 30 KB và cả trang ≤ 500 KB sau nén ở lần tải đầu, không tính 3D và phim vì chúng tải sau và chỉ khi mạng đủ nhanh.
- Ảnh đầu trang không `loading="lazy"`; ảnh khác thì có. Luôn có `width`, `height`. Dùng `<Image>` của `astro:assets`.
- Mỗi trang có `title`, mô tả, canonical, ảnh chia sẻ 1200×630 xem được trong Zalo và Facebook. `lang="vi"`. Có `sitemap`; bản staging `noindex`.
- Dữ liệu có cấu trúc: `Organization`, `SoftwareApplication`. Không khai `aggregateRating` khi chưa có đánh giá thật.
- **Form thu số điện thoại là dữ liệu cá nhân:** cần đặc tả, nơi lưu, văn bản đồng ý và chống spam trước khi làm (`docs/04-phap-ly-tuan-thu.md`). Chưa có thì nút dẫn tới số điện thoại hoặc Zalo của Omnistock.
- Không gắn pixel quảng cáo hay công cụ theo dõi khi chưa có phần xin đồng ý.

## Hướng dẫn sử dụng

- `/guides` đọc mọi bài ở `docs/huong-dan` trừ bài 8 và hai mục của `README.md` lúc đóng gói (`src/content.config.ts`). Sửa chữ, ảnh ở `docs`, không viết lại trong trang.
- Bài mới: thêm vào `src/guides.ts` (lời giới thiệu, ảnh bìa, vai trò) và `e2e/guide.spec.ts`. Link tới tài liệu nội bộ, thiếu ảnh hay thiếu mục thì đóng gói dừng.
- Trong bài: mỗi ảnh một đoạn, các bước đánh số **ngay sau** ảnh để thành khối hai cột; số bước khớp số đỏ trên ảnh.
- Việc của người vận hành Omnistock để ở bài 8, không lên web.
- Làm xong tính năng mới thì cập nhật luôn danh sách "Đã có gì" ở trang chủ.

## Xong khi

- [ ] Người chưa biết Omnistock xem 5 giây trên điện thoại rồi nói được sản phẩm giúp gì
- [ ] Mọi khẳng định chỉ ra được nguồn: code, tài liệu, hoặc ghi "sắp có"
- [ ] Đạt ngưỡng tốc độ, có số đo kèm trong PR
- [ ] Xem ở 390, 820, 1440 px; dùng được bằng bàn phím; tương phản đạt AA
- [ ] Tắt JavaScript vẫn đọc và liên hệ được

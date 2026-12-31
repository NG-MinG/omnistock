# Trang giới thiệu: kế hoạch và hướng thiết kế

**Ngày:** 25/12/2026, sửa 28/12/2026 (phòng trưng bày, chuyển cảnh bằng ánh sáng). Bản trước: [25/12](ban-truoc-2026-12-25-landing), [máy quay đi dọc phố](ban-truoc-2026-12-28-pho-3d), [đồ vật bay](ban-truoc-2026-12-28-tach-mon), [quầy gỗ và đường gạt](ban-truoc-2026-12-28-duong-gat). Cách dựng ảnh, phim: [ADR-0013](../adr/0013-xuong-dung-phim.md).

## Ý chính
**Phòng trưng bày sáng đèn.** Mỗi nghề một căn phòng cùng tông màu; một món đứng giữa trên bục đá, tên nghề khổng lồ sơn trên tường phía sau. Cuộn trang thì đèn tắt, nắng quét vào phòng mới và từng chữ trồi lên từ sau món hàng. Đây là thứ để người ta nhớ, các phần sau nhẹ hơn.

**Một cái quầy, mọi nghề, một cuốn sổ.** Túi xách, áo len, phin cà phê, trái cây, nước hoa, hộp hàng gửi đi nằm chung một quầy; đơn nào cũng vào máy tính tiền ở giữa. Người xem hiểu "đa lĩnh vực, đa kênh" trước khi đọc chữ.

Người dùng yêu cầu: ảnh mới hoàn toàn, tự nhiên như thật; món hàng đẹp, hiện đại, sang; thêm chuyển động và bố cục theo kiểu MotionSites; trang này theo `frontend-design`, không theo `omnistock-design`.

## Hình thức
| Thứ | Chọn | Vì sao |
|---|---|---|
| Chữ | Plus Jakarta Sans, đậm nhất 600; tiêu đề 500 | Người dùng chê chữ hẹp và đậm (28/12/2026), muốn nét thanh. Archivo chỉ còn trên màn hình máy tính tiền 3D và trong phim |
| Chàm `#323dd1` | Tên Omnistock, nút, căn phòng đầu, phần kênh bán | Thấy chàm là thấy Omnistock |
| Màu khác | Mỗi nghề một màu, tường, bục và món hàng cùng tông | Nhìn màu là biết đã sang nghề khác |
| Vật liệu | Cẩm thạch, đồng, kính, da, len; không gỗ cũ, không nhựa đỏ, không giấy xi măng | Người dùng chê bản cũ chưa sang |
| Kính mờ | Menu, lời mời, ba ý của mỗi nghề; chữ mực trên nền trắng đục 74% | Đọc rõ trên mọi màu tường |
| Chỗ đậm nhất | Tên sáu nghề sơn to lên tường, món hàng đứng che chân chữ, bóng nắng đi ngang qua | Các phần khác giữ yên |

## Phân cảnh
| Phần | Ảnh, phim | Chuyển động |
|---|---|---|
| Đầu trang | **3D**: quầy ban ngày, phòng chàm nhạt | Đơn vào sổ trên máy tính tiền, bill chạy ra |
| Sáu nghề | **3D**: mỗi nghề một tiệm: tạp hóa, quán bún, cà phê, áo quần, mỹ phẩm, tiệm tóc | Đèn tắt 0,4 giây, nắng quét 1,25 giây, máy quay lùi về chỗ trong 2,6 giây rồi chỉ thở nhẹ. Chữ cũ tan trước, chữ mới trồi lên sau. Đồ vật nằm yên, chỉ có hơi nóng và bụi nắng. Rê chuột thì góc nhìn nghiêng theo. Có thanh nhảy tới từng nghề và nút dừng |
| Không chạy được 3D | Ảnh chụp đúng các tiệm đó | Không |
| Kênh bán | Máy in, hộp hàng, túi giấy, tường chàm | Phim nở ra kín màn rồi đứng lại (màn ngang đủ cao); tên nơi bán lật trong tiêu đề, ô sáng trượt sang kênh đang nói. Phim lặp 10 giây, có nút dừng |
| Tiền | Tờ bản chốt ngày, bấm được | Tờ bill nằm ngả rồi dựng thẳng, bút đỏ khoanh khoản lệch, mở dòng lệch |
| Một ngày bán hàng | Năm việc đã xong: lời bên trái, ảnh chụp phần mềm thật bên phải; dưới cùng là ba việc sắp có. Bản lưới tám ô có hình vẽ nhỏ bị người dùng bỏ | Màn hình đứng yên, màn sau kéo lên phủ màn trước. Điện thoại: lời rồi ảnh dọc, không ghim |
| Hướng dẫn | Bốn ảnh lớn chụp phần mềm thật | Chồng thẻ: thẻ sau trượt lên, thẻ trước lùi xuống |
| Hỏi đáp | Sáu câu, trả lời cả điều chưa có. Nguồn: `src/faq.ts` | Mở tại chỗ, mỗi lần một câu |
| Đăng ký, liên hệ | Cảnh kết khi trời tối, rồi form và nơi liên hệ. Chọn ngành là thấy đã có gì, còn thiếu gì (`src/fits.ts`) | Form chỉ soạn tin, người xem tự gửi. Bản lưu vào hệ thống chờ duyệt: [LND-1](../specs/LND-1-luu-dang-ky-chay-thi-diem.md) |
| Liên hệ | Đúng quầy đó khi trời tối | Một lần, 4,5 giây: tắt nắng, đóng ca |

## Luật riêng
- Ảnh dựng thì chỉ là cảnh; màn hình phần mềm thật nằm ở mục hướng dẫn.
- 3D và phim không chạy khi tắt chuyển động, tiết kiệm dữ liệu, mạng yếu, không có JavaScript. Khi đó vẫn đủ ảnh.
- Tên, số tiền trên bill là ví dụ; người dùng không muốn ghi chú trên trang (28/12/2026). Kênh nào ghi tay thì nói là ghi tay.

## Sửa và dựng lại
Ở `apps/studio`: `pnpm assets` (tải mẫu vật), `pnpm shoot` (chụp), `pnpm render` (ghép phim, đưa vào `apps/landing`), `pnpm bake` (nung lại cảnh 3D). Đổi cách bày một tiệm thì phải chụp và nung lại cả hai, để ảnh và 3D khớp nhau. Đổi đơn mẫu ở `src/sales.ts` rồi chỉ cần `pnpm render`.

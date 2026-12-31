# Nghiên cứu giao diện phần mềm bán hàng, F&B, đa kênh

Ngày 23/12/2026. Trạng thái: **đang chờ chọn**, chưa đổi mã sản phẩm. Mẫu mới nhất: [mau-06/index.html](mau-06/index.html); mẫu trước: [mau-05/index.html](mau-05/index.html).

## Các hãng làm gì

| Hãng | Quan sát | Mức tin |
|---|---|---|
| Sapo FnB | Cột nhóm món có biểu tượng bên trái, lưới ảnh món, bill và nút thanh toán bên phải. Danh sách đơn lọc theo loại đơn và trạng thái, đều có số đếm. Phiếu bếp có phút chờ và nút "Trả hết món" [1] | Xem ảnh minh họa của hãng, chưa dùng thử |
| Shopify POS | Từ bản 10: menu là cột biểu tượng hẹp, giỏ hiện được nhiều dòng hơn, tổng tiền nằm trên nút thanh toán [2]. Bố cục máy tính bảng từ 9.12: giỏ luôn thấy [3] | Tài liệu của hãng |
| Toast | Mỗi ô bàn có số khách, giờ mở, tổng tiền, người phục vụ; màu theo trạng thái đơn. Chọn bàn khi ngăn chi tiết đang mở thì xem bill ngay cạnh sơ đồ [4]. Nút gửi bếp cố định dưới bill [5] | Tài liệu của hãng |
| Square | Bàn đổi vàng rồi đỏ khi quá số phút do quán đặt [6] | Tài liệu của hãng |
| Nghiên cứu ĐH Bang Arizona, 2016 | 28 người thử: thực đơn chia nhóm rõ, đặt nhóm bên trái làm giảm thời gian và số lần bấm so với giao diện đối chứng [7] | Luận văn thạc sĩ, đọc qua tóm tắt tìm kiếm |

**Không xem được:** màn hình thật của KiotViet (trang chặn tải), CukCuk và iPOS (trang chủ không có ảnh màn hình rõ), danh sách đơn đa kênh của Sapo. Phải mở bản dùng thử, đã có trong kế hoạch ở `docs/09-giai-phap-nghiep-vu.md`.

## Áp vào Omnistock

| Đang có | Đổi trong mẫu | Học từ |
|---|---|---|
| Món là ô chữ | Ảnh món, tên nằm **dưới** ảnh để luôn đọc được, số đã chọn ở góc | Sapo, Shopify |
| Nhóm món là hàng nút ngang | Cột có biểu tượng bên trái, đầu tiên là "Hay bán" | Sapo, nghiên cứu [7] |
| Bấm bàn phải sang trang khác mới thấy bill | Bill hiện cạnh sơ đồ, thu tiền tại chỗ | Toast |
| Chờ lâu không nổi lên | Ô bàn đổi màu hổ phách khi món chờ quá lâu | Square, Toast |
| Menu rộng khoảng 250 px, chữ là chính | Cột hẹp 88 px, biểu tượng kèm chữ, thêm chỗ cho nội dung | Shopify |
| Tổng quan chỉ có số | Cột bán theo giờ, món bán chạy có ảnh | Suy luận của nhóm, chưa có nguồn |
| Chưa có đơn đa kênh | Một danh sách mọi kênh, hạn giao, chọn nhiều đơn một lượt | Sapo; hành động hàng loạt là suy luận |

Giữ nguyên: tím chủ đạo (từ 23/12/2026 đổi sang xanh chàm theo logo), nền trắng liền khối, bo góc vừa. Không theo Sapo ở chỗ chữ đè lên ảnh và dùng nhiều màu rực.

## Việc cần để thành thật

1. **Chỉ sửa giao diện:** cột menu hẹp, cột nhóm món, bill cạnh sơ đồ bàn.
2. **Cần thêm API:** "Hay bán", bán theo giờ, món bán chạy, số phút món chờ trên sơ đồ bàn và ngưỡng chờ.
3. **Cần đặc tả mức Đỏ trước:** quán tải ảnh món lên (tệp từ ngoài, trang công khai).
4. **Thuộc giai đoạn kết nối kênh:** màn Đơn hàng đa kênh. Trong mẫu chỉ là ý tưởng.

## Nguồn

1. https://www.sapo.vn/app-sapo-fnb-thu-ngan.html
2. https://www.shopify.com/retail/shopify-pos-design-update
3. https://changelog.shopify.com/posts/shopify-pos-split-screen-home-layout-for-tablet
4. https://support.toasttab.com/en/article/New-POS-Managing-Tables
5. https://support.toasttab.com/en/article/New-POS-Experience-Ordering-Screens
6. https://squareup.com/help/us/en/article/8146
7. https://keep.lib.asu.edu/system/files/c265/WangC_201605_HSE_RestaurantPOSInterfacesMenuOrganizationEfficiency.pdf

Ảnh món trong mẫu: [mau-05/anh-mon/NGUON.md](mau-05/anh-mon/NGUON.md).

# Phần 2: chuyển động và nét hiện đại (mẫu 06)

## Đọc từ đâu

Đọc nguyên văn các skill dưới đây, **không cài**. Chỉ lấy nguyên tắc rồi tự viết. Số sao xem trên GitHub ngày 23/12/2026.

| Kho | Sao | Lấy gì |
|---|---|---|
| [emilkowalski/skills](https://github.com/emilkowalski/skills) (`choreograph`, `find-animation-opportunities`, `apple-design`), MIT | 67.000 | Vật rời đi thì chỗ trống khép lại ngay; ngắt giữa chừng phải đi tiếp từ chỗ đang hiện; phiếu kéo bám ngón tay |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`mode-operate`), Apache 2.0 | 130.000 | Khung mang màu thương hiệu; màn hình làm việc chỉ có **một** nét riêng |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill), MIT | 133.000 | Bảng điều hành mở thẳng vào việc; số phải khớp sau khi lọc. Có đoạn mã tự chạy khi phiên kết thúc nên **không nên cài** nếu chưa rà |
| [jakubkrehel/make-interfaces-feel-better](https://github.com/jakubkrehel/make-interfaces-feel-better), MIT | 4.700 | Bóng mảnh thay viền, bo góc đồng tâm, ảnh có nét viền mờ |

Trang về chuyển động, đọc phần đầu mỗi trang: [You Don't Need Animations](https://emilkowal.ski/ui/you-dont-need-animations) và [Great Animations](https://emilkowal.ski/ui/great-animations) (có mục đích, dưới 300 ms, tự nhiên như lò xo), [NumberFlow](https://number-flow.barvian.me/) (chữ số lăn), [Motion](https://motion.dev/docs/react-layout-animations) (vật trượt từ chỗ cũ tới chỗ mới), [Vercel](https://vercel.com/design/guidelines) (cỡ chạm 44 px trên điện thoại).

Đã xem và không lấy: [React Bits](https://www.reactbits.dev/), [Magic UI](https://magicui.design/) tự giới thiệu là dành cho trang quảng bá, hợp với trang giới thiệu hơn màn bán hàng; [60fps.design](https://60fps.design/) là kho video ứng dụng iOS, mới xem danh mục.

## Chuyển động trong mẫu, và để làm gì

| Lúc nào | Thấy gì | Nói với người dùng điều gì |
|---|---|---|
| Thêm món lần đầu | Ảnh bay từ ô món vào phiếu, 360 ms | Món đã vào đúng phiếu |
| Đổi số lượng, tổng tiền | Chỉ chữ số thay đổi mới lăn | Số nào vừa đổi |
| Gửi bếp | Phiếu "Sắp gửi" tan đi, món nằm vào "Đã gọi" | Đã gửi, không còn nằm chờ |
| Bếp bấm xong | Phiếu trượt sang làn kế | Món đang ở bước nào |
| Lọc bàn, đổi mục | Ô trượt tới chỗ mới, nền chọn trượt theo | Vẫn là những bàn đó |
| Thu xong | Dấu tích vẽ ra | Xong việc, khoảnh khắc duy nhất có thêm chút vui |
| Phiếu trên điện thoại | Kéo bám tay, hất nhanh là đóng | Đóng được bằng một ngón |

Đứng yên: bảng số liệu, danh sách khi tải lại, lưới món khi mở. Không chuyển động nào chặn thao tác.

## Đã thử

Ngày 23/12/2026, trên Chromium: đi hết luồng mở bàn, gọi món, bếp, thu tiền, thối tiền; bấm lọc dồn 13 lần không kẹt; thêm 20 món liên tục giữ 16,7 ms mỗi khung (đo trên máy phát triển, **chưa đo trên máy tính bảng rẻ tiền ở quán**); máy bật giảm chuyển động thì đứng yên; axe sạch ở năm màn trên máy tính. Chưa có người thật dùng thử.

## Khi đưa vào sản phẩm

- Ảnh bay vào phiếu trái với luật "chọn món thì không động" trong skill `omnistock-design`. Giữ hay bỏ phải quyết sau khi phục vụ dùng thử; nút "Có động / Đứng yên" trong mẫu để so hai kiểu.
- Bếp nền tối: cần thử ở bếp thật, có ánh sáng và hơi nước.
- Quy tắc nghiệp vụ không đổi: bước thu tiền trong mẫu bỏ qua ca và quyền, sản phẩm vẫn theo PAY-1.

---
name: omnistock-design
description: Nguồn duy nhất về hình thức giao diện Omnistock - ít chữ, ít nút, giới hạn nội dung một màn, tên dài, màu, chữ, khoảng cách, bo góc, chuyển động, bố cục. Đọc TRƯỚC khi vẽ hoặc sửa bất kỳ giao diện nào trong apps/admin, apps/storefront và trang đăng nhập Keycloak. Không áp cho apps/landing.
---

# Hệ thiết kế Omnistock

**Trang này quyết định mọi thứ về hình thức, trừ `apps/landing`** (theo `landing-page`). Skill khác, kể cả plugin cài trên máy (`frontend-design`, `ui-design-review`, `design`), không được đổi màu, chữ, bo góc, bố cục hay số lượng nội dung ghi ở đây. Người dùng nói khác thì theo người dùng, rồi sửa trang này.

## Khi hai luật đụng nhau

Luật đứng trên thắng:

1. Đúng tiền, đúng quyền, hậu quả của việc sắp bấm, đọc được và bấm được (WCAG AA).
2. Người đang vội làm xong **việc chính** của màn hình.
3. Ít thứ hơn.
4. Trực quan hơn: hình, thước, biểu đồ.
5. Đủ công cụ, đủ thông tin phụ.

"Thêm cho trực quan" hay "thêm cho đủ" mà vượt giới hạn dưới đây thì không thêm, hoặc phải bỏ một thứ khác.

## Giới hạn của một màn

Người dùng đã nhiều lần chê rối, nhiều chữ, nhồi nhét, tên dài làm vỡ. Đếm trên ảnh chụp, không ước lượng.

| Thứ | Máy tính | Điện thoại 390×844 |
|---|---|---|
| Từ mép trên tới nội dung đầu tiên (cả tên quán, tên trang, công cụ, lọc) | ≤ 200 px | ≤ 220 px |
| Hàng công cụ | 1 hàng | 1 hàng tìm và nút, 1 hàng lọc cuộn ngang |
| Nút đậm (`primary`) | 1 | 1 |
| Nút phụ hiện cùng lúc, không kể nút trong từng hàng | 2, còn lại vào menu "…" | 1, còn lại vào menu "…" |
| Bộ lọc | 5 | 5, không rớt hàng |
| Một hàng danh sách | 1 dòng chính, 1 dòng phụ | như bên |
| Dữ kiện ở dòng phụ | 3 | 2 |
| Nút trong mỗi hàng | 1, hoặc cả hàng bấm được. Việc chính lặp ở nhiều hàng (duyệt) dùng `soft`, không dùng nút đậm | như bên |
| Con số lớn | 1 số chính, 3 số kèm | 1 số chính, 2 số kèm |
| Biểu đồ, thước | 1 kiểu mỗi màn | như bên |
| Câu văn hiện sẵn | 1, tối đa 15 chữ | như bên |
| Thanh, giỏ dính đáy | – | ≤ 25% chiều cao, phần dài mở ra khi bấm |

Vượt thì làm theo thứ tự: **bỏ → gộp → chuyển vào chi tiết hoặc "…" → tách màn**. Không thu nhỏ chữ, không bóp khoảng cách để nhét vừa.

Mục 1 của phần ưu tiên không tính vào giới hạn câu văn: hậu quả, lỗi, tiền, quyền riêng tư, ghi chú của khách luôn hiện, nhưng viết ngắn.

## Bớt chữ

Trước khi viết một dòng, hỏi lần lượt:

1. Màn hình đã nói điều đó chưa? Rồi thì bỏ.
2. Lặp ở mỗi dòng? Viết một lần ở đầu nhóm. Trạng thái bình thường thì không ghi nhãn; chỉ ghi khi khác thường. Tên nhóm đã nói "Hết" thì hàng trong nhóm không nói lại.
3. Là số liệu viết thành câu? Đổi thành số.
4. Chỉ cần đọc một lần? Cho vào `hint` của `PageHeader`.
5. Chữ dẫn ("lúc", "bởi")? Dùng `Meta`.

- Nút 2–4 chữ, nêu việc: `Gửi bếp`. Việc về tiền thì kèm số: `Thu 125.000 ₫`. Hậu quả viết **cạnh** nút, không nhét vào nút.
- Nhãn trạng thái 1–2 chữ. Mục thanh dưới 1 dòng: "Báo chủ quán" thành "Báo tin".
- Nút chỉ có biểu tượng chỉ dùng cho việc lặp ở từng hàng, và cho nút "…"; luôn có tên cho trình đọc màn hình.

## Hình thay chữ

- Món, nguyên liệu: `FoodTile`, một ô một hình, theo thứ tự ảnh của quán → ảnh mẫu theo tên → biểu tượng. Người dùng đã chê danh sách "toàn là chữ, toàn icon", nên danh sách có món, nguyên liệu, người thì luôn có hình.
- Ảnh mẫu (`lib/sample-photo.ts`) chỉ người trong quán thấy. Khách chỉ thấy ảnh quán tự thêm, hoặc ảnh mẫu chủ quán đã bấm **Dùng ảnh mẫu**. Thêm ảnh mẫu: chỉ giấy phép CC0, xem bằng mắt, không nhãn hiệu, ghi vào `assets/anh-mau/NGUON.md`.
- Người: `PersonIcon`, có ảnh thì hiện ảnh, chưa có thì hai chữ cái đầu trên một trong năm sắc lạnh `who-*`, cố định theo tên.
- Vẽ thước hay biểu đồ **chỉ khi** người xem phải so sánh (tồn với mức tối thiểu, giờ này với giờ khác). Một con số đủ trả lời thì chỉ ghi số. Con số chính luôn nằm cạnh hình.
- Biểu tượng nét 1,5 px (đặt chung ở `palette.css`), màu chữ phụ; màu ngọc chỉ khi đang chọn. Không đặt ở tab, nhãn số liệu.
- Biểu tượng đứng thay chữ hoặc giúp tìm nhanh. Cạnh mọi tiêu đề, mọi dòng là trang trí: bỏ.

## Danh sách

Người dùng đã chê màn danh sách "quá đơn giản, không phân nhóm, không có công cụ". Vì vậy **mọi màn danh sách có `ListToolbar`, kể cả khi ít dữ liệu**; chỉ ẩn khi trống hẳn.

| Phần | Dùng |
|---|---|
| Tìm, lọc nhanh kèm số đếm | `ListToolbar`. Lọc chính là hàng chip không biểu tượng; lọc phụ là `selects`. Hơn 3 chip mà còn ô chọn hay nút cùng hàng thì tấm dưới 896 px tự thu chip thành một ô chọn. Điện thoại: chỉ một lọc phụ thì nó thành nút biểu tượng cạnh ô tìm |
| Mặc định | `DataTable`: hình và tên ở cột đầu, số ở cột cuối, sắp theo cột, gom nhóm (nhóm có `action`, `badge`, `empty`), cả hàng bấm được bằng `ROW_LINK`; tự đo, không đủ chỗ cho cột thì thành hai dòng mỗi mục (`phone`). Từ 6 cột thì thêm `useColumns`. Mẫu: `shared-menu.tsx`, `stock-page.tsx` |
| Việc chạy qua từng chặng | `ViewSwitch` + `Board`, chỉ ở máy tính |
| Người | `Person`, `PersonIcon` |
| Hơn 20 dòng | Phân trang có sẵn trong `DataTable` (truyền `filter` để đổi bộ lọc thì về trang đầu); danh sách khác bọc `Paged`, có nhóm thì `PagedGroups`. Trong phiếu thêm `inset` |
| Chưa có gì | `EmptyState`: hình, một câu, nút bắt đầu nếu người đó làm được |

- Chip có số 0: giữ khi là chặng cố định; bỏ khi là danh mục (vai trò, loại cảnh báo).
- Trong `DataTable`, rê chuột đổi nền cả hàng là đủ, không lặp nút "Sửa" ở từng hàng. Danh sách khác có một dấu hiệu (`RowAction` hoặc mũi tên), không cả hai. Từ việc thứ hai của một hàng: vào màn chi tiết hoặc "…".
- Ở 1280 px phải còn là bảng: cột ít cần thì đặt `extra`, chữ dài đặt `max-w`. `expectNoSidewaysScroll` bắt lỗi khuất cột.

## Mất kết nối

Khung trang tự lo, màn hình không viết riêng: đang có số liệu thì giữ nguyên, một dải `ConnectionBar` nói mất từ lúc nào; chưa có số liệu thì `LoadError` hiện hình, một câu và tự thử lại mỗi 5 giây. Màn hình chỉ báo lỗi toàn trang khi `isError && !data`.

## Báo tin và hỏi lại

Người dùng đã chê cảnh báo "không chuyên nghiệp, không đồng nhất" (28/12/2026). Mỗi việc một khuôn, không tự vẽ khối màu:

| Việc | Dùng |
|---|---|
| Điều phải biết ở đầu trang, đầu tấm | `Notice`: hình, một câu, việc làm được ở cuối dải (`NOTICE_LINK`). Dải của khung thêm `frame`. Trang khách: `Bar` |
| Lỗi, điều phải biết trong phiếu hoặc cạnh nút vừa bấm | `Problem` |
| Đã ghi xong, hoặc hỏng ở nơi không có phiếu | `toast` |
| Sắp mất dữ liệu, mất quyền | `ConfirmDialog`; từ `useBlocker` thì `confirmFirst`. Hai nút nói rõ việc, không "Có", "Không" |
| Phải nhập lý do, số tiền | `ActionDialog` |

Chữ trong khối báo dùng màu chữ thường, chỉ hình mang màu của mức độ. Không gọi `alert`, `confirm`, `prompt` của trình duyệt (`pnpm lint` chặn). Riêng đóng tab hay tải lại trang khi còn dở thì trình duyệt tự hỏi, không thay được.

## Phiếu nhập

Người dùng đã chê phiếu "chắp vá". Mọi phiếu cùng một khuôn:

- `EditorSheet` nền xanh rất nhạt (`background`), bên trong là các khối trắng `FormSection`, khối từ hai ô trở lên thì có tên. Hai cột ở máy tính: trái là thứ phải nhập, phải (`aside`) là ảnh, nhóm, trạng thái.
- Mọi ô chữ, ô số có `placeholder` là một ví dụ thật ("Nguyễn Thị Lan", "45.000"), không lặp lại nhãn. `make preview` đỏ khi thiếu.
- Dấu * ở ô bắt buộc (`required`), không viết "(không bắt buộc)". Báo lỗi khi rời ô (`mode: 'onTouched'`), ngay dưới ô đó.
- Chân phiếu: `Bỏ qua`, `Lưu và thêm tiếp` (chỉ khi tạo mới thứ hay nhập nhiều), rồi nút lưu.

| Nhập | Dùng |
|---|---|
| Chọn một | `PickOne`: tới 8 mục là danh sách, nhiều hơn thì có ô tìm. 2–6 mục cần thấy hết: `ChoiceGrid` |
| Chọn nhiều | `CheckGrid` |
| Gõ tự do, có gợi ý | `SuggestInput`; nhiều giá trị: `TagsInput` |
| Số có đơn vị, mã vạch | `UnitInput`, `BarcodeInput`: đơn vị, nút nằm trong ô. `UnitInput` có nút − + và vẫn gõ được, phím mũi tên cũng tăng giảm; ô hẹp thì hai nút tự ẩn, nên ô có đơn vị cần từ 160 px, ô tiền từ 208 px. `make preview` chặn ô số bị bóp |
| Tiền | `MoneyInput`; giá bán thêm `step` để có nút − +. Tiền thu, tiền đếm thì không, vì bấm nhầm là lệch két |
| Bật tắt, ảnh | `ActiveField`, `PhotoField` |
| Bớt, thêm số lượng | `Stepper`: con số ở giữa **luôn là ô gõ được**, không bao giờ chỉ là chữ. `make preview` chặn nút "Bớt" không có ô gõ đi kèm |

Không dùng `<select>` của trình duyệt.

## Nội dung dài

Thiết kế với tên dài trước. Không khung nào được cao lên, lệch cột hay đẩy mất nút vì một cái tên.

| Nội dung | Trong lưới, bảng, danh sách | Ở màn chi tiết, bếp, phiếu |
|---|---|---|
| Tên món, nguyên liệu | Tối đa 2 dòng rồi `…` (`line-clamp-2`); ô trong lưới cao bằng nhau, giá luôn ở đáy | Hiện đủ |
| Tên bàn, tên người | 1 dòng rồi `…` | Hiện đủ |
| Tên quán ở đầu trang | 1 dòng rồi `…`, bấm vào thấy đủ | Hiện đủ |
| Ghi chú của khách, lý do | 2 dòng rồi `…`. **Dị ứng, ghi chú cho bếp không cắt** | Hiện đủ |
| Tiền, số lượng, giờ | Không cắt, không xuống dòng, thẳng cột phải | Như bên |

- Thứ bị cắt phải xem đủ được khi mở hàng đó. Hai món chỉ khác nhau ở cuối tên thì cho hiện đủ.
- Mỗi cột một loại dữ liệu. Chú thích kiểu "riêng, chung 45.000" xuống dòng phụ, không chen vào cột số.
- Nút, chip không xuống dòng so le: một hàng cuộn ngang, hoặc lưới đều cột, hoặc vào "…".
- Kỹ thuật: con của flex/grid `min-w-0`; lưới `minmax(0,1fr)`; nút, nhãn, biểu tượng `shrink-0`; email `overflow-wrap: anywhere`; giãn dòng từ 1.2 để dấu không cụt. Không chữa tràn bằng `overflow-x: hidden`.

## Khung trang quản trị

Bốn vùng, ở `tenant-shell` (24/12/2026, sau khi người dùng chê thiếu đăng xuất, không tìm được quán, sơ sài):

| Vùng | Máy tính | Điện thoại |
|---|---|---|
| Thanh trên, luôn thấy | Quán, cửa hàng, **Tìm nhanh**, **Tạo đơn**, tài khoản (có **Đăng xuất**) | Quán (chỉ còn logo khi có ô cửa hàng), cửa hàng, tìm, tài khoản |
| Các mục | Thanh khu 96 px nền xanh nhạt, mỗi khu một biểu tượng có tên ở dưới, khu đang mở là viên ngọc đặc. Trên 12 mục (chủ quán, quản lý) thì chia khu: **Hôm nay, Bán hàng, Đa kênh, Hàng hóa, Khách, Tiền, Quản lý**; các trang của khu là hàng tab ở đầu tấm (`nav` tên `Khu …`), cùng hàng với nút của trang. Khu chỉ còn một trang thì mang tên trang đó. Nhân viên ít mục thì mỗi trang nằm thẳng trên thanh. Danh sách khu ở `session/pages.ts` | Thanh dưới 5 mục, **Thêm** mở lưới mọi mục |
| Đầu trang | `PageHeader`, dưới có một đường kẻ. Tab của khu đã ghi tên trang thì `h1` chỉ dành cho trình đọc màn hình, đường dẫn cũng ẩn | Tên trang và nút |
| Việc | **Một mặt trắng** liền với thanh trên, ngăn bằng đường kẻ, không có tấm nổi trên nền màu (người dùng chê nền xám, 28/12/2026); `split`, `fill` thì kéo tới đáy, `hug` thì không | Hết bề ngang |

- Gói sắp hết hạn: từ 1280 px là một nhãn trên thanh trên (`PlanNote`), hẹp hơn mới là dải. Hết hạn, tập huấn, hỗ trợ thì luôn là dải.
- Người dùng đã chê nhiều thẻ rời: mỗi trang một tấm, hàng công cụ là hàng đầu của tấm, sát mép.
- Danh sách chọn có thể dài (quán, khách, món) thì phải có ô tìm, và đường ra như Đăng xuất không được nằm sau danh sách đó.
- Thông báo ngắn: máy tính ở góc dưới phải, điện thoại đè lên thanh trên, không che nút thu tiền.
- Ngăn phần bằng khoảng trắng, rồi đường kẻ (`Section`, `rows`, `split`). Không bọc danh sách hay số liệu vào thẻ, không khung lồng khung.
- Chỉ đóng khung thứ nhặt ra từng cái: ô bàn, ô món, phiếu bếp.
- Nút phụ nền nhạt không viền (`secondary`); `outline` chỉ khi nằm trên nền xanh nhạt.

| Màn hình | Máy tính | Điện thoại |
|---|---|---|
| Gọi món, Quầy | Trái: ô tìm rộng, nhóm, lưới món; quán có ảnh món thì ảnh lên đầu ô (cả điện thoại), chưa có ảnh nào thì ô gọn. Phải: các dòng như hóa đơn (tên, thành tiền, rồi số lượng), tổng, nút | Lưới 2 cột; giỏ thu thành một thanh, bấm mới mở |
| Quầy | Danh sách món tự co theo chiều cao màn hình, nút **Thu** luôn thấy mà không phải cuộn | Giỏ thu thành một thanh |
| Một bàn, một đơn | Trái: mỗi chặng một dải tên như nhóm của danh sách, dòng món có ảnh, nút **Đã ra** có chữ, mỗi nút một chỗ cố định. Phải: bill, số tiền sát mép phải, nút bỏ đứng trước số. Còn tiền phải thu thì **Thu** là nút đậm duy nhất, **Gọi món** là `soft` | Bill dưới danh sách, nút thu dính đáy |
| Sơ đồ bàn | Dải số liệu cả sàn (từ 1024 px), rồi lưới đều; bàn trống chìm, có khách nổi trắng, cần người tới nền `tint` viền ngọc | 2 cột |
| Bếp | 3 làn, chữ lớn | Xếp dọc, món mới trước |
| Trong ngày | Việc cần xem, một số chính, tiền theo kênh (`ChannelMix`, chỉ khi có bán ngoài cửa hàng), rồi ca và món bán chạy hai ngăn. Bán lẻ có thêm đơn web mới, hàng sắp hết, bên trả chậm, và tiền các sàn đang giữ | Cùng thứ tự |
| Đơn hàng của bán lẻ nhiều kênh | Lọc chính là chip kênh có logo, chặng thành ô chọn. Quán ăn thì ngược lại | Như bên |
| Danh sách, thiết lập | Danh sách, hoặc lưới 2–4 cột nếu tên ngắn | Hai dòng mỗi mục |

Máy tính không phải điện thoại phóng to: nửa phải trống trong khi phải cuộn là bố cục sai.

## Trang khách gọi món

Khách mở một lần, trên điện thoại, đang đói. Nhìn thấy món trước, chữ sau.

- Đầu trang trắng 64 px: logo, tên bàn, tên quán, nút **Gọi nhân viên**. Thực đơn và Đã gọi ở thanh dưới; từ 1024 px lên đầu trang và giỏ mở sẵn bên phải.
- Dưới đầu trang là **một** hàng dính: ô tìm và nhóm món. Điện thoại thì ô tìm thu thành nút, chạm vào mới mở hết hàng. Phí ghi đủ chữ ngay dưới, không cắt. Tên lịch giá nằm cùng hàng với tên nhóm, đủ chữ khi mở món.
- Nhóm có ít nhất một ảnh: thẻ ảnh 4:3, 2 cột (3 cột từ 768 px). Nhóm chưa có ảnh nào: hàng gọn với hình theo tên món (`packages/shared/src/food-icon.ts`).
- Chạm vào món là xem kỹ, chạm `+` là thêm ngay; hai việc không đổi chỗ cho nhau. Món có tùy chọn thì `+` mở phần chọn.
- Đã gọi: chia theo đang chờ, đã mang ra, đã hủy; tiến độ là ba vạch kèm chữ; tiền ở khối riêng cuối trang.
- Hộp trượt (`Sheet`): thân cuộn, nút chốt đứng yên ở chân.

## Màu

**Một màu xanh ngọc trên nền trắng.** Người dùng yêu cầu phong cách khác hẳn bản gốc cho nhánh `omnistock` (30/12/2026): ngọc `#0b7a5a`, xanh lá đậm `#06301f`. Bản chàm cũ còn ở `main`. Token ở `packages/shared/src/palette.css`; không viết mã màu trong thành phần.

| Token | Nghĩa |
|---|---|
| `primary` | Hành động chính, mục đang chọn, số việc đang chờ. Không trang trí |
| `accent`, `tint` | Nền ngọc nhạt: đang mở, bàn có khách |
| `primary-strong` | Nút chính khi rê chuột |
| `ink` | Xanh lá rất đậm: trang đăng nhập. Không làm nền trong ứng dụng |
| `warn` | **Cần người làm tiếp**: chờ duyệt, lệch tiền, mất mạng. Chỉ nhãn nhỏ hoặc một dải báo |
| `gone` | Đã hủy. Chỉ nhãn nhỏ. Hết hàng thì xám đi |
| `destructive` | Lỗi, việc không đảo lại được |
| `ch-*` | Kênh bán, mỗi kênh một màu. Chỉ ở `ChannelMark` và thanh của `ChannelMix`; không tô chữ, hàng hay nút |

Viền tiêu điểm `ring` `#2a9674` đạt 3:1 trên trắng và trên nền trang, dùng đặc, không pha `/50` ngoài ô nhập. Thanh, cột biểu đồ dùng `chart`, không mượn `ring`.

Viền ô nhập `input` `#cdd8d2` nhạt hơn mức 3:1 của WCAG 1.4.11: đánh đổi có chủ ý theo người dùng, bù bằng nhãn luôn hiện, nền trắng trên khối, viền đậm khi rê và khi đang gõ. Không làm nhạt thêm.

**Kênh bán có màu riêng** (28/12/2026, người dùng muốn phong cách bán hàng đa kênh): đơn từ sàn, mạng xã hội, web hiện `ChannelMark`, đơn tại chỗ giữ ô ngọc nhạt, để liếc danh sách là thấy đơn nào từ đâu. Kênh của hãng khác hiện **logo thật của hãng**, nguyên màu nguyên hình (người dùng yêu cầu cùng ngày); nguồn và điều kiện từng logo ở `apps/admin/src/assets/logo-kenh/NGUON.md`. Kênh của quán (tại quán, QR, web) và đơn vị giao quán tự gõ tên thì là biểu tượng trắng trên màu kênh, đạt từ 4,5:1. Thêm kênh thì thêm `logo` lấy từ chính hãng và một `--ch-*` cho thanh chia phần, không dùng lại màu của kênh khác.

Ngoài kênh bán, phân biệt bằng độ đậm của ngọc, viền và chữ trước khi thêm màu. Màu luôn đi cùng chữ hoặc hình. Đổi màu thì đo lại tương phản và đổi cả `omnistock.css` của Keycloak, `favicon.ico`, `favicon.svg`, `theme-color`.

## Chữ

Một họ: **Plus Jakarta Sans** (đủ dấu, có số đều, 30/12/2026). Tự phục vụ từ `@fontsource-variable/plus-jakarta-sans`; trang đăng nhập có bản sao riêng. Tối đa 4 cỡ một màn.

| Vai trò | Cỡ | Độ đậm |
|---|---|---|
| Số chính (một mỗi màn), tên trang ở máy tính, món ở bếp | 26 px | 600, `display` |
| Tên trang ở điện thoại, tên phiếu, số phụ, tiền trên ô bàn | 18 px | 600; số phụ 500 |
| Tên nhóm, tên khối | 15 px | 600, `display` |
| Tên của một hàng, số tiền của hàng đó, nút chính | 15 px | 500 |
| Mọi chữ khác: mục menu, tab, chip, nhãn ô, nút phụ | 15 px; 16 px ở ô nhập trên điện thoại | 400 |
| Phụ, nhãn trạng thái | 13 px | 400 |

Người dùng đã chê quá nhiều kiểu chữ, khó tập trung (28/12/2026: có màn 83% chữ đậm). Chữ thường là mặc định; **mỗi hàng nhấn nhiều nhất hai thứ**: tên và tiền. Không thêm cỡ hay độ đậm ngoài bảng. Số tiền luôn `tabular-nums`. Không ép sát hay giãn chữ (`letter-spacing`, `tracking-*`), kể cả tiêu đề; chỉ mã voucher được giãn. Đoạn văn tối đa 70 ký tự một dòng.

## Khoảng cách, cỡ, bo góc

- Thang 4 px. Trong nhóm 4–12, giữa nhóm 24–32.
- Nút, ô nhập cao 40 px bằng chuột, 44 px bằng ngón tay; nút chốt việc 48 px.
- Bo: nhãn 10, ô nhập, ô bàn 12, thẻ và khối trong phiếu 18, hộp nổi 24; nút, nút lọc, tab tròn hẳn. **Không dùng góc vuông**: đã thử hai lần, người dùng bỏ cả hai.

## Bậc nổi

Phân lớp bằng nền và bóng, không bằng viền (24/12/2026, sau khi bản cũ nhìn phẳng và nhạt). Bóng pha xanh lá đậm `ink`, đặt sẵn ở `palette.css`; không tự viết `box-shadow`.

| Bậc | Trông thế nào | Dùng cho |
|---|---|---|
| Chìm | `bg-secondary`, chữ xám | Bàn trống, món hết: chưa có việc gì |
| Nền | `bg-background`; làn bếp `bg-muted` | Phiếu nhập, trang khách: chỗ đặt thẻ trắng. Khung quản trị và trang chọn quán thì trắng. Nền phải thấy rõ sắc xanh, không ngả xám |
| 1 | Trắng, `lift-1` | Thứ bấm được hoặc nhặt ra từng cái: ô món, bàn có khách, phiếu bếp, khối phiếu |
| 2 | `lift-2` | Đang rê tới; `.ticket` của khách |
| 3 | `lift-3`; thanh dính đáy `lift-dock` | Hộp thoại, thanh giỏ, thứ nằm đè lên nội dung |

- Đang chọn, đang cần người: `inset-ring-2 inset-ring-primary`, không đổi viền nên ô không xê dịch.
- Hàng trong bảng, dải số liệu không nổi: chúng thuộc cùng một tấm.
- Thanh dính trên lưới thẻ phải `bleed pad`, nếu không bóng thẻ lòi ra hai bên.

## Chuyển động

Chỉ để cho thấy thứ gì vừa đổi. Dùng `rise`, `rise-list`, `tick` ở `palette.css` và trạng thái bấm có sẵn của `Button`; không tự đặt thời lượng hay đường cong.

- Việc làm hàng trăm lần (chọn món, gửi bếp), dữ liệu tự tải lại: không động, chỉ phản hồi lúc bấm.
- Hộp thoại, menu: dưới 300 ms, đóng được giữa chừng, dùng `transition` với `starting:`, không `@keyframes`.
- Chỉ động `translate`, `scale`, `opacity`, màu. Số đổi thì đặt `key` bằng giá trị để `tick` chạy; chỗ khác không đổi `key` để ép chạy lại.
- Bố cục không nhảy: `LoadingPage` đúng hình màn sắp hiện (`list`, `tiles`, `lanes`, `figures`, `detail` cho một đơn hay một bàn; `rows` khi nằm trong phiếu hoặc dưới đầu trang đã có), nút giữ bề rộng khi đang gửi: đặt `<Spinner />` trong `Button`, nó tự nằm đè lên chữ.
- Rê chuột: thẻ lên `lift-2`, ảnh món phóng 5%. Không thẻ nào nhảy lên hay nghiêng.

## Thành phần dùng lại

`PageHeader` (tiêu đề, một nút chính, một nút phụ, nút "…" luôn đứng cuối, tự có đường dẫn `Breadcrumbs` ở máy tính; chặng giữa đưa vào `between`) · `QuickFind` (⌘K, thêm nguồn tìm ở `session/quick-find.tsx`) · `DayStepper` (có lịch) · `Figures` (dải số liệu; so với kỳ trước ở `change`, tối đa một `note` đi kèm, con số gồm những khoản nào thì để ở `hint` sau nút "i"), `ChannelMark` (dấu kênh), `ChannelMix` ở `features/reports`, `BarChart` (một loại số theo thời gian), `ShareBar` và `PeriodPicker` ở `features/reports` · `SelectMenu` cho thanh công cụ, `PickOne` cho phiếu · `Tip` cho nút chỉ có biểu tượng · `MoreMenu` (nút "…" cho việc còn lại) · `TabsBar` · `InShell` (ô chọn cửa hàng đưa lên khung) · `PhotoField` · `ListToolbar`, `FilterChips`, `SearchBox` · `RowAction` · `FoodTile` · `Section`, `rows`, `split`, `bleed`, `pad` · `StatusPill` · `Meta` · `CountPill` · `Notice` · `IconTile` · `ChoiceGrid` · `.sheet`, `.ticket` chỉ cho trang khách và trang chưa vào quán. Cần kiểu mới ở hai nơi thì đưa vào `components/`.

Muốn thành phần phong phú hơn: tìm trong Base UI và registry chính thức của shadcn/ui trước (`shadcn add`, không ghi đè file đã sửa). Thư viện khác chỉ lấy ý, tự viết trên Base UI. Thêm thành phần thì thêm ảnh ở nhóm `thành phần` của `preview/screens.spec.ts`.

## Không làm

Dải màu chuyển, kính mờ · lưới thẻ giống nhau có biểu tượng · nhãn nhỏ viết hoa trên tiêu đề · vạch màu một bên thẻ · emoji thay biểu tượng · dữ kiện nối bằng dấu chấm giữa · minh họa lấp chỗ trống · số liệu, lời khen bịa.

## Xong khi

Chạy `ui-check`. Đổi token hay nhiều màn cùng lúc thì theo thứ tự ở `ui-revamp`.

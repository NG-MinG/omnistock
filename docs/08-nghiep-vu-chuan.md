# 08. Nghiệp vụ chuẩn

Đây là **nguồn đúng duy nhất** cho quy tắc nghiệp vụ. Tài liệu khác hoặc code nói khác thì file này đúng, hoặc file này phải được sửa trước. Mục có dấu ⚖️ cần kế toán thuế xác nhận.

## 1. Đơn hàng: ba trục trạng thái độc lập

Một trạng thái chung cho cả đơn không mô tả được bàn ăn đang có món đã ra, món đang nấu, và đã trả trước một phần. Vì vậy tách làm ba:

| Trục | Gắn vào | Giá trị |
|---|---|---|
| **Đơn** | Đơn | `DRAFT → OPEN → COMPLETED`, `CANCELLED`, hoặc `MERGED` khi mọi món đã chuyển sang bill khác |
| **Thực hiện** | Từng **dòng món/hàng** | Quán ăn: `NEW → SENT → PREPARING → READY → SERVED`. Bán lẻ: `NEW → PICKED → HANDED_OVER`. Kết thúc khác: `VOIDED` |
| **Tiền** | Đơn, **tính từ sổ giao dịch**, không sửa tay | `UNPAID → PARTIAL → PAID`; hoàn tiền là giao dịch riêng |

Trạng thái món chỉ đi tới. Ngoại lệ duy nhất: bếp bấm nhầm "Nấu xong" thì trong 2 phút (cửa hàng đổi được, tối đa 15) được trả món từ `READY` về `PREPARING`, miễn là món chưa mang ra. Món đã bắt đầu nấu không bao giờ về lại "chưa nấu", nên quy tắc hủy ở mục 2 không đổi.

Giao hàng là một **chuyến giao** riêng (`WAITING → PICKED_UP → DELIVERED` hoặc `FAILED → RETURNED`), vì một đơn có thể giao lại nhiều lần.

Đơn chỉ `COMPLETED` khi mọi dòng đã phục vụ/giao hoặc đã hủy, **và** đã thu đủ hoặc phần còn lại được duyệt thành khách nợ. Đơn đã hoàn tất không mở lại; sửa sai bằng trả hàng hoặc hoàn tiền.

## 2. Bán tại bàn

- **Phiên bàn** là một lượt khách. Phiên có một hoặc nhiều **bill**; mỗi bill có nhiều **lượt gọi**. Bếp nhận theo lượt, khách trả theo bill. Khách về trước thì đóng riêng bill của họ; đóng bill cuối cùng là đóng bàn. Bill đã đóng không mở lại.
- **Chuyển bàn** đổi bàn của phiên. **Gộp bàn** đưa nhiều bàn vào một phiên. **Tách bill** theo món hoặc theo phần; chia đều số tiền là chia cách **thanh toán**, không phải tách bill. Cả hai chỉ dời món, **không đổi tổng**, và ghi nhật ký từng món ở hai đầu ([đặc tả](specs/DIN-1-gop-ban-tach-bill.md)).
- Món đã gửi bếp thì không sửa số lượng. Gọi thêm là lượt mới, bớt là hủy.

### Đặt bàn trước
- Một bàn không giữ cho hai nhóm chồng giờ. Bàn đang giữ vẫn mở được cho khách khác, máy chỉ nhắc.
- Khách tự gửi yêu cầu qua web thì chưa giữ bàn nào; người có quyền ghi đặt bàn trả lời mới giữ. Tới giờ hẹn mà chưa trả lời là hết hạn. Chi tiết: [đặc tả](specs/DIN-4-khach-tu-dat-ban.md).
- Nhận khách thì bàn lấy số khách của lần đặt. Số khách thuộc cả bàn, không bắt buộc, không đi vào tiền phải thu; gộp bàn thì cộng, tách bill không nhân lên. Chi tiết: [DIN-7](specs/DIN-7-so-khach-moi-ban.md).
- **Vé buffet**: mỗi bàn một loại vé, bán kèm số khách. Giờ ăn tính từ lượt bán vé đầu tiên, thêm vé không cộng giờ. Từ giờ ngừng nhận thì không gọi thêm món theo vé, món khác vẫn gọi được. Chỉ gộp hai bàn cùng loại vé, lấy giờ hết sớm hơn; tách bill không cần vé ở từng bill. Vé ít hơn số khách cao nhất từng ghi thì đóng bàn phải có lý do. Chi tiết: [DIN-9](specs/DIN-9-ve-buffet.md).
- Khách tới, hủy, không tới đều là kết quả cuối, không đảo lại; khi đó số điện thoại chỉ còn 3 số cuối. Chi tiết: [DIN-4](specs/DIN-4-dat-ban-truoc.md).
- Lịch hẹn dịch vụ theo cùng cách, nhưng thứ không được trùng giờ là **người làm**. Lịch không giữ giá: tiền tính theo giá lúc bán ở quầy, mỗi lịch chỉ có một đơn chưa hủy. Không ghi được lịch vào ngày nghỉ của người làm. Chi tiết: [SVC-1](specs/SVC-1-lich-hen.md), [SVC-4](specs/SVC-4-tra-hoa-hong-ngay-nghi.md).
- **Báo giá** là lời hứa về giá và số lượng: không trừ kho, không ghi doanh thu. Mỗi chuyến giao là một đơn quầy, hàng trong báo giá bán đúng giá đã hứa, không vượt số đã báo. Chi tiết: [ORD-9](specs/ORD-9-bao-gia-giao-nhieu-lan.md).
- Dòng dịch vụ ghi được **người làm**; mức hoa hồng chụp lúc ghi, tính trên tiền khách thực trả của dòng, trả hàng thì trừ ở ngày hoàn. Đơn đã đóng: chỉ chủ, quản lý đổi, trong 31 ngày, có nhật ký. Có mức riêng theo dịch vụ thì lấy mức riêng. **Chốt hoa hồng**: kỳ sau nối ngay kỳ trước, tới hết hôm qua, số tiền do máy tính; kỳ đã chốt thì không đổi người làm được nữa, chốt nhầm thì hủy lần gần nhất. Chi tiết: [SVC-2](specs/SVC-2-nguoi-lam-hoa-hong.md), [SVC-4](specs/SVC-4-tra-hoa-hong-ngay-nghi.md).

### Bỏ, hủy và hoàn là ba việc khác nhau

| Thời điểm | Nghiệp vụ | Ai làm | Hàng | Tiền |
|---|---|---|---|---|
| Trước khi gửi bếp | **Bỏ dòng** | Người tạo | Không ảnh hưởng | Không |
| Đã gửi, chưa thu tiền | **Hủy món** có lý do | Chưa nấu: **bếp xác nhận**. Đã nấu: quản lý duyệt | Chưa nấu: trả nguyên liệu. Đã nấu: ghi **hao hụt** | Giảm bill |
| Đã thu tiền | **Hoàn tiền** | Cần duyệt | Theo tình trạng thực | Giao dịch hoàn mới |

**Vì sao bếp được xác nhận:** bếp là nguồn độc lập với người thu tiền và luôn có mặt, nên quán không kẹt khi quản lý vắng. Món đã bắt đầu nấu, hoặc bill đã in tạm tính, thì bếp không có quyền này.

**Hủy trước, duyệt sau** (mặc định **tắt**, chủ quán tự bật ở Thiết lập): quá thời gian chờ (gợi ý 2 phút) không ai trả lời thì chính người xin được bớt món khỏi bill, nếu đơn chưa in tạm tính, món dưới mức tiền (gợi ý 100.000đ) và người đó chưa quá số lần trong ngày kinh doanh (gợi ý 2). Khoản đó nằm ở Cần duyệt tới khi chủ hoặc quản lý đồng ý hay không; không đồng ý thì ghi lại, bill không đổi. Không áp dụng cho hoàn tiền.

Món tặng (mời khách, đền món) là món bán với giảm giá 100% và lý do riêng, để giá vốn và hao hụt vẫn đúng. Không dùng hủy món để tặng. ⚖️ Hóa đơn cho món tặng.

## 3. Tính tiền

Thứ tự cố định, mỗi bước làm tròn về đồng:

1. Giá dòng = (giá món + tùy chọn) × số lượng, theo bảng giá tại **lúc gọi**. Có [giá theo lịch](specs/CAT-8-gia-theo-lich.md) thì chỉ đổi giá món, một món một lịch, không cộng dồn; khách quét QR trả giá lúc bấm gửi, kể cả khi nhân viên nhận sau. Đơn nhân viên lập đủ số lượng thì lấy [giá sỉ](specs/CAT-10-gia-si-theo-so-luong.md) nếu nó thấp hơn giá đang áp; đơn sàn và đơn khách tự gọi thì không. Bán ở Quầy cho khách có [nhóm giá](specs/CAT-11-gia-theo-nhom-khach.md) thì lấy giá thấp nhất trong các giá trên và giá nhóm; bill đó không bỏ, không đổi khách. Món [bán theo cân](specs/CAT-12-ban-theo-can.md): mỗi lần cân là một dòng số lượng 1, tiền = giá một kg × số gam ÷ 1000, làm tròn một lần tới đồng, nửa đồng thì lên; tùy chọn không nhân theo cân. Bàn có [vé buffet](specs/DIN-9-ve-buffet.md): món trong vé giá 0 ₫, tùy chọn vẫn tính tiền; máy chủ xét lúc gọi, món gọi trước khi mua vé giữ giá cũ
2. Trừ giảm giá theo dòng
3. Trừ giảm giá toàn đơn, **phân bổ** về từng dòng theo tỷ lệ
4. Cộng phí dịch vụ (phần trăm trên tiền món sau giảm), rồi phụ thu bàn, tiền giờ, phí giao (không giảm, không chịu phí dịch vụ). Tiền giờ = giá một giờ × số phút đã làm tròn lên ÷ 60, giá và các mốc đổi giá chốt lúc mở bàn ([DIN-6](specs/DIN-6-gia-gio-theo-lich.md))
   Phí giao theo khu vực, hoặc theo km ([ORD-5](specs/ORD-5-phi-giao-theo-km.md)): lấy bậc đầu tiên có số km không nhỏ hơn quãng đường, so bằng mét, không làm tròn; xa hơn bậc cuối thì không nhận đơn. Phí chốt lúc khách gửi đơn.
5. Tách thuế từ giá đã gồm thuế, theo thuế suất từng dòng ⚖️
6. Làm tròn tiền mặt (nếu quán bật): luôn làm tròn **xuống**, chỉ ở lần thu trả hết, ghi riêng ở lần thu, không sửa giá món hay tổng bill ([PAY-8](specs/PAY-8-lam-tron-tien-mat.md)) ⚖️

**Ví dụ** (thuế suất 8% và 10% chỉ để minh họa):

| | Giá | Giảm 10% toàn đơn | Sau giảm | Thuế trong giá |
|---|---:|---:|---:|---:|
| 2 phở × 60.000, thuế 8% | 120.000 | −12.000 | 108.000 | 8.000 |
| 1 bia × 30.000, thuế 10% | 30.000 | −3.000 | 27.000 | 2.455 |
| Phí dịch vụ 5% trên 135.000, thuế 8% | | | 6.750 | 500 |
| **Khách trả** | | | **141.750** | **10.955** |

Quy tắc đi kèm:

- Phần lẻ khi phân bổ dồn vào dòng lớn nhất, tổng các dòng luôn đúng bằng tổng đơn.
- Giá niêm yết là giá khách trả, đã gồm thuế. Phí dịch vụ, phụ thu bàn và giá giờ phải hiện trước khi khách gọi món.
- Hạn mức giảm giá tính trên **tổng** mọi khoản giảm của đơn, gồm món tặng; bàn có nhiều bill thì tính trên cả nhóm bill, kể cả bill đã đóng riêng. Vượt mức, hoặc bill đã in tạm tính, thì cần người khác duyệt ([ORD-7](specs/ORD-7-giam-gia-mon-tang.md)).
- Mỗi đơn một voucher **hoặc** một khoản giảm toàn đơn; điểm dùng thêm được, tính sau cùng. Giảm giá không làm dòng âm. Voucher và điểm theo luật chủ quán đặt trước nên không tính vào hạn mức tự giảm của người bấm, nhưng vẫn nằm trong tổng giảm khi xét khoản giảm tay ([CRM-2](specs/CRM-2-diem-hang-voucher.md)). Voucher có giới hạn cửa hàng, giờ, thứ thì xét lúc nhập mã; đã áp thì giữ ([CRM-4](specs/CRM-4-voucher-co-dieu-kien.md)). Voucher chỉ cho một số món thì chỉ các món đó gánh khoản giảm, kể cả lúc hoàn tiền và tính hoa hồng ([CRM-5](specs/CRM-5-voucher-theo-mon-va-kenh.md)).
- Quán nộp thuế theo cách khác nhau thì loại hóa đơn và cách hiện thuế khác nhau. Đây là cấu hình theo quán, có ngày hiệu lực ⚖️.

## 4. Thu tiền và ca

- **Ca gắn với một ngăn tiền**, không gắn với cửa hàng. Hai quầy là hai ca.
- Tiền mặt cuối ca phải có = đầu ca + bán thu tiền mặt (tiền thật nhận, đã trừ phần làm tròn) + khách trả nợ + nhận cọc − trả cọc + **thu khác** − **chi khác** − hoàn tiền mặt − **nộp két**. Ba khoản in đậm có phiếu, lý do và người duyệt (chi nhỏ trong mức chủ đã đặt thì khỏi duyệt); thiếu chúng thì ca nào cũng "lệch".
- Đếm trước, xem số hệ thống sau. Chênh lệch được ghi nhận, không tự bù và không tự trừ lương.
- **Ngày kinh doanh** chốt theo giờ của quán (mặc định 04:00, chủ đổi được từ 00:00 tới 11:00; dòng đã ghi giữ ngày cũ). Bán lúc 01:00 thuộc ngày hôm trước trong báo cáo; hóa đơn vẫn dùng ngày giờ thật ⚖️.
- **Các mức số** trong tài liệu này (phút, ngày, số lần, ngưỡng tiền) là mặc định; chủ quán đổi được trong giới hạn, chung hoặc theo cửa hàng: [TEN-9](specs/TEN-9-cau-hinh.md).
- **Lịch sử cấu hình:** mỗi lần đổi mức nghiệp vụ, phí dịch vụ, mức tự giảm giá, làm tròn, mẫu in, trang đặt hàng đều giữ bản trước và bản sau, chỉ thêm. Trả về bản trước hay chép sang cửa hàng khác là một lần đổi mới, chỉ chủ quán làm, phải xem trước, chỉ có tác dụng từ lúc đó. Hai việc này không bao giờ tự bật nhận đơn hay nhận đặt. Chi tiết: [TEN-18](specs/TEN-18-lich-su-cau-hinh.md), [TEN-17](specs/TEN-17-chep-cau-hinh.md).
- **Tiền cọc** là khoản phải trả khách, chưa phải doanh thu. Thành tiền thanh toán khi dùng, hoặc hoàn/giữ theo chính sách đã báo trước. Trừ cọc là một cách trả bill, không phải giảm giá; trả lại cọc cần người khác duyệt; giữ cọc chỉ chủ hoặc quản lý. Chi tiết: [PAY-7](specs/PAY-7-tien-coc.md).
- **Khách nợ:** chủ hoặc quản lý đặt hạn mức và hạn trả, đó là bước duyệt; mặc định không ai được nợ. Ghi nợ là một cách trả bill, không vào két. Doanh thu ghi lúc bán; thu nợ sau này là tiền vào ca, không phải bán lần hai. Trả khoản cũ nhất trước; hoàn, trả hàng thì trừ nợ trước rồi mới ra tiền mặt. Chi tiết: [PAY-5](specs/PAY-5-khach-no.md).
- **COD:** tiền nằm ở bên giao hàng tới khi họ đối soát. Đơn đã giao nhưng tiền chưa về là khoản phải thu của bên giao hàng, không vào két. Đối soát theo cùng quy tắc với sàn ở dưới. Chi tiết: [PAY-7](specs/PAY-7-don-vi-giao-hang.md).

### Tiền sàn thu hộ
- Đơn Shopee, TikTok Shop, Lazada, GrabFood, ShopeeFood trả bằng **sàn thu hộ**: bill đủ tiền, két không nhận gì, sàn nợ thêm. Không ghi nợ cho khách.
- Hoàn tiền của khoản này trừ vào tiền sàn còn nợ, không lấy từ két. Trả hàng được, không đổi trong một phiếu.
- Đối soát ghi số thật nhận; phần chênh là phí sàn. Sai thì hủy lần đó bằng bản ghi ngược. Đây là ghi chép của quán, không phải xác nhận của ngân hàng.
- Đơn sàn không gắn khách tích điểm, không dùng điểm hay voucher của quán: khách là của sàn. Đơn Zalo, Facebook, web thì như thường.
- Đơn nhập từ file sàn lấy **giá trong file**, vì giá do sàn chốt. Đây là đường duy nhất máy khách gửi giá lên; máy chủ vẫn tự cộng tổng và lưu cả giá kênh lúc nhập để so. Thấp hơn giá kênh từ 30% thì chủ quán nhận cảnh báo R16. Đơn thuộc ngày kinh doanh lúc nhập; thiếu tồn không chặn ([CHN-7](specs/CHN-7-nhap-don-tu-file-san.md)).
- Chi tiết: [CHN-0](specs/CHN-0-ban-qua-kenh.md).

### Hàng bán theo kênh
- Mỗi món bật hoặc tắt riêng ở từng kênh, gồm cả **Tại quán**; mặc định bán ở mọi kênh. Cửa hàng đặt riêng thì theo cửa hàng, không thì theo mức chung.
- Món tắt ở kênh nào thì không hiện và không ghi được đơn ở kênh đó; máy chủ kiểm, không chỉ ẩn. Khác với **hết hàng** (tạm thời) và **ngừng bán** (mọi kênh).

## 5. Trả hàng

- Phải gắn đơn gốc; trả không quá số đã mua trừ số đã trả. Trả không có đơn gốc: chưa làm, vì không biết khách đã trả bao nhiêu.
- Hoàn đúng số tiền khách **thực trả** cho dòng đó sau giảm giá, về đúng phương thức đã trả.
- Người nhận hàng phân loại: bán lại được thì về kho bán; hỏng thì về kho hỏng. Hiện chưa có kho hỏng riêng nên hàng hỏng ghi hao hụt ngay.
- **Đổi hàng** = trả + bán mới trong một thao tác, khách bù hoặc nhận phần chênh.
- Điểm đã tích từ hàng trả bị thu lại, điểm đã dùng được trả lại, theo tỷ lệ. Voucher của bill đã đóng thì không trả lại lượt.
- ⚖️ Cách xử lý hóa đơn khi trả hàng (L4).
- Tiền hoàn trừ vào **ngày duyệt hoàn**, không sửa số của ngày đã bán.
- Chi tiết: [ORD-6](specs/ORD-6-doi-tra-hang.md).

### Serial và bảo hành
Hàng bật ghi serial thì mỗi máy bán ra có một số trong đơn; hạn bảo hành tính từ ngày kinh doanh của đơn, theo số tháng **lúc bán**. Một số của một hàng chỉ nằm ở một đơn còn hiệu lực. Thiếu số không chặn bán. Khách trả máy thì phiếu trả chọn đúng số, duyệt xong số đó bán lại được; dồn bill thì số theo máy. Bỏ số ghi nhầm: sau 15 phút chỉ quản lý, chủ bỏ được, và không dòng nào bị xóa ([INV-11](specs/INV-11-serial-bao-hanh.md)).

## 6. Kho

| Loại số | Nghĩa |
|---|---|
| Tồn thực | Hàng đang có |
| Đang giữ | Đã hứa cho đơn chưa giao |
| Bán được | Tồn thực − đang giữ − đệm |

- **Bán online không được âm.** **Bán tại quầy được phép âm** kèm cảnh báo: hàng đang nằm trên tay khách thì sổ sai chứ không phải khách sai, chặn bán chỉ khiến nhân viên bán ngoài hệ thống.
- Hàng hóa bán tại quán trừ kho khi **tạo đơn**, vì bán ở quầy thì tạo, thu và giao liền nhau; hủy trước khi giao thì về kho, hủy sau khi giao tính là hao hụt. Đơn đặt qua web thì giữ hàng khi khách đặt, trừ khi quán **nhận và bắt đầu soạn**; giữ có hạn, từ chối, hủy, hết hạn thì trả ([ORD-3](specs/ORD-3-web-dat-hang-va-giao.md)). Quán ăn trừ nguyên liệu khi **gửi bếp**, theo định lượng tại thời điểm đó.
- **Dịch vụ** (cắt tóc, công lắp đặt) bán như hàng hóa nhưng không có tồn: không tạo mục kho, trả thì chỉ hoàn tiền ([CAT-9](specs/CAT-9-dich-vu.md)).
- Giá vốn: **bình quân sau mỗi lần nhập**, theo từng kho ⚖️. Giá vốn chụp vào dòng bán, không tính lại quá khứ.
- Nhập hàng: đặt mua → nhận (có thể thiếu/thừa) → ghi nợ nhà cung cấp → trả tiền. Tồn tăng khi **nhận**, không phải khi đặt; nợ và giá vốn đổi khi **ghi giá**, do chủ hoặc quản lý làm. Sổ nợ chỉ ghi thêm. Trả bằng tiền trong két thì phiếu chi được duyệt mới giảm nợ. Hạn trả đặt riêng từng nơi, tính từ ngày nhận hàng; tiền trả trừ vào khoản cũ nhất trước ([INV-10](specs/INV-10-han-tra-nha-cung-cap.md)). Chi tiết: [INV-5](specs/INV-5-nhap-hang-cong-no-gia-von.md).
- Chuyển kho hai bước: xuất đi, nhận về. Ở giữa là hàng đang chuyển, không biến mất. Người gửi không tự nhận; nơi nhận đếm mù, phần lệch ghi thành dòng riêng ở kho nhận; giá vốn đi theo hàng. Chi tiết: [INV-7](specs/INV-7-chuyen-kho.md).
- Kiểm kê: đếm mù từng phần, máy chụp số sổ lúc gửi số đếm. Duyệt thì chỉ cộng phần chênh lệch, nên hàng bán trong lúc chờ không bị mất dấu. Người khác duyệt; chủ quán thì có hiệu lực ngay.
- Xuất ngoài việc bán (hỏng, hết hạn, đổ vỡ, mất, nội bộ) phải có lý do và người khác duyệt mới trừ tồn.
- Hàng có hạn dùng: đợt hết hạn trước ra trước; nhắc khi còn 7 ngày. Số còn của từng đợt là ước tính, không phải sổ. Không tự chặn bán, vì mã vạch không nói lô nào; hàng quá hạn phải xuất hủy qua phiếu có người duyệt. Chi tiết: [INV-4](specs/INV-4-han-dung.md).
- Số lô đi kèm hạn dùng, tùy chọn, ghi rồi không sửa. Tra lô thấy cả đợt đã hết, ở mọi cửa hàng người đó được vào; không nói khách nào đã mua. Hộp, vỉ đều quy về **một** đơn vị nhỏ nhất, không có thùng lồng thùng; sổ chỉ giữ đơn vị đó. Chi tiết: [INV-12](specs/INV-12-so-lo-va-don-vi-nhieu-bac.md).

## 7. Khách hàng thân thiết

- Điểm là **nghĩa vụ** với khách nên cũng là sổ chỉ ghi thêm: tích, dùng, hết hạn, thu lại.
- Tích trên tiền món sau mọi khoản giảm, kể cả phần trừ bằng điểm; không tính phí dịch vụ, phụ thu, tiền giờ, phí giao. Tích khi đơn hoàn tất; với đơn giao thì sau hạn trả hàng.
- Dùng điểm là một **khoản giảm giá**. Thẻ trả trước là **cách thanh toán**. Hai thứ này không trộn vào nhau. Thẻ trả trước chưa làm vì có thể vướng quy định thanh toán (L8).
- Đổi luật hoặc hết hạn điểm phải báo trước; không thu hồi điểm đã tích hợp lệ. Hạn của điểm chốt lúc tích, nên đổi luật không đụng tới điểm cũ.
- **Mức tích của một món:** mức riêng của món → mức riêng của nhóm → mức theo hạng khách; nhân với đợt nhân điểm cao nhất đang chạy lúc bill **đóng**, sau khi nhân không quá 30%. Làm tròn xuống một lần ở tổng bill, rồi mới áp trần mỗi bill. Bill dưới mức mua tối thiểu không tích nhưng vẫn tính vào tiền xét hạng.
- Mức của từng dòng **chụp lại lúc đóng bill**. Trả hàng tính lại theo bản chụp trên phần khách còn giữ, không theo công thức hiện tại. Chi tiết: [CRM-6](specs/CRM-6-cong-thuc-tich-diem.md).
- Hạng tính theo tiền món đã mua trong số ngày quán đặt (mặc định 365), tự lên và xuống. Chi tiết: [CRM-2](specs/CRM-2-diem-hang-voucher.md).

## 8. Số liệu báo cáo

Mọi màn hình dùng chung một định nghĩa:

| Chỉ số | Công thức |
|---|---|
| Doanh số gộp | Tổng giá niêm yết của các dòng đã bán, chưa trừ gì |
| Doanh thu thuần | Doanh số gộp − giảm giá − hàng trả, **chưa gồm thuế** |
| Lãi gộp (ước tính) | Doanh thu thuần − giá vốn. Tiền bán của món chưa biết giá vốn đứng riêng, không tính là lãi |
| Tiền thu | Tiền vào − tiền hoàn, theo phương thức. **Không** bằng doanh thu khi có cọc, nợ, COD |
| Thực nhận từ sàn | Tiền khách trả − phí sàn − voucher người bán chịu − thuế sàn khấu trừ |

Phí dịch vụ, phụ thu bàn, tiền giờ và phí giao hiện riêng. Báo cáo ngày đã chốt không đổi số; điều chỉnh về sau nằm ở ngày phát sinh. Doanh thu cả năm (EIN-5) là tổng "bán được" của mọi cửa hàng, mọi kênh trong năm dương lịch, chưa trừ tiền hoàn, cộng số chủ quán tự nhập cho phần bán trước khi dùng Omnistock; chỉ chủ quán xem.

## 9. Ai được làm gì

Bảng dưới là vai trò có sẵn. Người dùng xem cùng bảng này ở **Nhân viên → Phân quyền**. Ba nơi phải khớp nhau: bảng này, `apps/admin/src/features/people/rights.ts`, quyền thật ở máy chủ. `rights.test.ts` so bảng này với màn hình; `e2e/rights.spec.ts` gọi máy chủ bằng cả bảy vai trò cho từng việc. Xem được gì thì `ReadAccessIT` gọi mọi đường đọc của API: đường nào mở cho nhân viên phải khai tên ở đó.

- **✓** làm được. **có mức** làm được trong giới hạn ghi ở cùng dòng. **của mình** chỉ với việc giao cho chính mình. Trống: máy chủ từ chối.
- Trừ chủ quán, ai cũng chỉ làm ở cửa hàng được giao.
- Việc nào quản lý hay nhân viên làm được thì chủ quán **tắt được** ở [vai trò riêng](specs/TEN-11-vai-tro-rieng.md), từng việc một. Tắt **Thu tiền, mở và đóng ca** thì tắt theo bán tại quầy, xin hoàn tiền, thu chi, ghi nợ, thu nợ, nhận cọc; tắt gọi món thì tắt theo bán tại quầy. Người đang giữ ca vẫn đóng được ca đó.
- Vai trò riêng gộp việc thì lấy mức cao nhất; gộp việc hay bật tắt đều không cho tự duyệt. Tắt quyền duyệt của quản lý thì chủ quán vẫn duyệt được.
- Ngành bán lẻ không có vai trò Phục vụ, Bếp và các dòng về bàn, bếp.

| Bán hàng | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Mở, chuyển, gộp bàn | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Gọi món, tạo đơn | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Bán tại quầy | ✓ | ✓ | ✓ |  |  |  |  |
| In tạm tính, tách và chuyển bill | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Báo đã mang món ra | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Nhận nấu, báo món xong | ✓ | ✓ |  |  | ✓ |  |  |
| Nhận lượt khách gọi qua mã QR | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Nhận, từ chối đơn web, giao tài xế | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Báo đơn đã giao, không giao được. *Phục vụ, tài xế: chỉ đơn mình đi giao* | ✓ | ✓ | ✓ | của mình |  |  | của mình |
| Xem đặt bàn, nhận khách. *Phục vụ không thấy số điện thoại* | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Ghi, hủy đặt bàn | ✓ | ✓ | ✓ |  |  |  |  |
| Ghi, hủy lịch hẹn | ✓ | ✓ | ✓ |  |  |  |  |
| Lập báo giá | ✓ | ✓ | ✓ |  |  |  |  |
| Xin hủy món đã gửi. *Người khác duyệt mới hủy* | ✓ | ✓ | ✓ | ✓ |  |  |  |
| Duyệt hủy món. *Bếp: chỉ món chưa nấu, bill chưa in* | ✓ | ✓ |  |  | có mức |  |  |
| Sửa giờ chơi đã ghi | ✓ | ✓ |  |  |  |  |  |
| Thêm giờ ăn buffet | ✓ | ✓ |  |  |  |  |  |

| Tiền | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Thu tiền, mở và đóng ca của mình | ✓ | ✓ | ✓ |  |  |  |  |
| Xem sổ ngày, đóng ca của người khác | ✓ | ✓ |  |  |  |  |  |
| Giảm giá, tặng món. *Trong mức chủ quán đặt* | ✓ | có mức | có mức |  |  |  |  |
| Duyệt giảm giá vượt mức. *Vượt cả mức của quản lý thì chủ quán duyệt* | ✓ | có mức |  |  |  |  |  |
| Bỏ phụ thu cho một đơn | ✓ | ✓ |  |  |  |  |  |
| Xin hoàn tiền, đổi trả. *Người khác duyệt mới trả tiền* | ✓ | ✓ | ✓ |  |  |  |  |
| Ghi thu chi ngoài bán hàng. *Chờ duyệt, trừ khoản chi nhỏ trong mức* | ✓ | ✓ | ✓ |  |  |  |  |
| Duyệt hoàn tiền, đổi trả, thu chi. *Không tự duyệt việc mình xin* | ✓ | ✓ |  |  |  |  |  |
| Ghi nợ cho khách. *Thu ngân: chỉ khi khách không có nợ quá hạn* | ✓ | ✓ | có mức |  |  |  |  |
| Thu nợ của khách | ✓ | ✓ | ✓ |  |  |  |  |
| Nhận cọc, trừ cọc, xin trả cọc | ✓ | ✓ | ✓ |  |  |  |  |
| Giữ cọc của khách bỏ hẹn | ✓ | ✓ |  |  |  |  |  |
| Thêm, sửa ngăn tiền | ✓ | ✓ |  |  |  |  |  |
| Đối soát tiền với sàn | ✓ | ✓ |  |  |  |  |  |
| Nhập đơn từ file sàn | ✓ | ✓ |  |  |  |  |  |
| Ghi yêu cầu xuất hóa đơn | ✓ | ✓ | ✓ |  |  |  |  |
| Xem danh sách, ghi số hóa đơn | ✓ | ✓ |  |  |  |  |  |
| Đặt mức giảm giá, làm tròn, phí phục vụ | ✓ |  |  |  |  |  |  |

| Hàng và kho | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Báo hết món | ✓ | ✓ | ✓ |  | ✓ |  |  |
| Sửa thực đơn, giá chung. *Quản lý: phải phụ trách mọi cửa hàng* | ✓ | có mức |  |  |  |  |  |
| Đặt giá riêng của cửa hàng. *Chủ quán tắt được ở Thiết lập* | ✓ | ✓ |  |  |  |  |  |
| Nhập hàng, kiểm kê, chuyển kho. *Kho không thấy số tồn* | ✓ | ✓ |  |  |  | ✓ |  |
| Lập phiếu xuất hỏng, mất, dùng nội bộ. *Chờ duyệt, trừ khi chủ quán lập* | ✓ | ✓ |  |  | ✓ | ✓ |  |
| Xem số tồn, thẻ kho | ✓ | ✓ |  |  |  |  |  |
| Duyệt phiếu xuất, kiểm kê. *Không tự duyệt phiếu mình lập* | ✓ | ✓ |  |  |  |  |  |
| Đặt hàng, ghi giá nhập, trả nhà cung cấp | ✓ | ✓ |  |  |  |  |  |
| Sửa công thức, giá vốn. *Quản lý: phải phụ trách mọi cửa hàng* | ✓ | có mức |  |  |  |  |  |
| Điều chỉnh nợ nhà cung cấp | ✓ |  |  |  |  |  |  |

| Khách hàng | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Tra khách theo số điện thoại | ✓ | ✓ | ✓ |  |  |  |  |
| Xem danh sách khách, đặt mức được nợ | ✓ | ✓ |  |  |  |  |  |
| Điều chỉnh nợ, xóa thông tin khách | ✓ |  |  |  |  |  |  |
| Tạo voucher, đặt chương trình điểm | ✓ |  |  |  |  |  |  |

| Quản lý | Chủ quán | Quản lý | Thu ngân | Phục vụ | Bếp | Kho | Tài xế |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Xem báo cáo doanh thu, lãi | ✓ | ✓ |  |  |  |  |  |
| Xem, kết luận cảnh báo. *Quản lý không thấy cảnh báo về mình, tin nhân viên báo* | ✓ | ✓ |  |  |  |  |  |
| Mời, sửa, ngừng nhân viên. *Quản lý: chỉ vai trò dưới mình* | ✓ | có mức |  |  |  |  |  |
| Chốt hoa hồng người làm | ✓ | ✓ |  |  |  |  |  |
| Sắp bàn, đổi mã QR | ✓ | ✓ |  |  |  |  |  |
| Mở trang đặt hàng, đặt phí giao | ✓ | ✓ |  |  |  |  |  |
| Sửa mẫu in | ✓ | ✓ |  |  |  |  |  |
| Xem nhật ký | ✓ |  |  |  |  |  |  |
| Đổi thiết lập, thêm cửa hàng, logo | ✓ |  |  |  |  |  |  |
| Đặt vai trò riêng | ✓ |  |  |  |  |  |  |

**In phiếu** đi theo việc sinh ra phiếu đó, không có dòng riêng: in tạm tính được thì in được phiếu thanh toán; phiếu bếp là người gọi món hoặc bếp; phiếu ca là người giữ ca hoặc người xem sổ ngày. Mỗi lần in một dòng sổ, ghi trước khi mở hộp in; từ lần hai có dấu in lại ([PRN-1](specs/PRN-1-quan-ly-phieu-in.md)).

**Hóa đơn** ([EIN-1](specs/EIN-1-quan-ly-hoa-don.md)): Omnistock chưa phát hành, chỉ ghi yêu cầu và số đã xuất ở nơi khác. Mỗi đơn nhiều nhất một yêu cầu đang hiệu lực; đơn đóng thì yêu cầu mới vào chờ xuất, số tiền chép từ đơn đúng lúc đó. Hoàn tiền sau đó thì báo "Đơn đã đổi", không tự sửa. Số đã ghi không sửa, không xóa, chỉ đính chính. Đơn đã bán = đơn có yêu cầu + đơn chưa có hóa đơn, không loại đơn nào ra được.

Chưa làm: đổi tài khoản nhận tiền, thuế, kết nối sàn. Khi làm thì chỉ chủ quán có quyền.

**Đang chờ quyết:** bản trước của bảng ghi phục vụ được *xin duyệt* hoàn tiền, còn máy chủ từ chối. Bảng trên ghi theo máy chủ.

Chủ quán đổi được ba dòng của bảng này ở Thiết lập ([TEN-9](specs/TEN-9-cau-hinh.md), quy tắc 11): bếp xác nhận hủy, quản lý đặt giá, và mức thu ngân tự chi không chờ duyệt.

**Tài xế** chỉ thấy đơn đang giao của mình, báo đã giao hoặc không giao được; không ghi được khoản thu nào. Đã giao chưa phải là đã thu: đơn mở tới khi thu ngân nhận tiền vào ca.

**Người xin không tự duyệt.** Ngoại lệ: quán chỉ có một chủ và không có quản lý thì chủ tự duyệt được, nhưng vẫn có nhật ký.

**Hồ sơ** khách, nhà cung cấp (địa chỉ, mã số thuế, ngày sinh, ghi chú) chỉ chủ và quản lý thấy; của nhân viên thì chỉ người quản lý được họ ([TEN-13](specs/TEN-13-ho-so-day-du.md)).

**Đại lý** mặc định không thấy gì ngoài tiến độ và người liên hệ chủ quán đã ghi. Chủ quán cho phép thì xem được thực đơn, cửa hàng, thiết lập trong 1, 4 hoặc 24 giờ, không sửa được gì ([PAR-2](specs/PAR-2-dai-ly-ho-tro.md)).

**Hoa hồng đại lý** chỉ tính trên tiền thuê bao đã thu, giữ 45 ngày, chỉ trả khi quán còn bán; quán được hoàn tiền thì trừ lại ([PAR-3](specs/PAR-3-hoa-hong-dai-ly.md)).

**Mẫu quán của đại lý** chỉ ghi vào quán trong chính lúc tạo, khi chưa có chủ; không có đường chép dữ liệu từ quán này sang quán khác. **Ghi chú của đại lý** về quán chỉ thêm, không sửa, không xóa; ngày hẹn là của ghi chú mới nhất ([PAR-4](specs/PAR-4-trien-khai-quan.md)).

**Quán quá hạn gói** hơn 7 ngày thì không mở việc mới, nhưng vẫn xem, tải dữ liệu và làm xong việc dở, gồm mọi việc về tiền của khách ([TEN-4](specs/TEN-4-goi-cuoc.md)).

## 10. Đưa một quán vào sử dụng

Mọi quán, dù trước đó dùng sổ tay hay phần mềm nào, đi cùng một quy trình:

1. Người vận hành mở quán, chủ quán nhận lời mời.
2. Nhập thực đơn/hàng hóa, và nếu muốn thì khách, điểm, nợ, tồn đầu kỳ bằng **file mẫu chung**. Hệ thống kiểm tra và cho xem trước; chủ quán xác nhận từng tổng số. Số dư vào sổ dưới dạng "số dư đầu kỳ".
3. Cài POS, in thử, tập huấn, bán thử ở **chế độ tập huấn** (không sinh doanh thu, không xuất hóa đơn, bill in chữ "TẬP HUẤN"): một quán riêng chép từ quán thật, không phải cờ trên đơn ([TEN-5](specs/TEN-5-tap-huan.md)).
4. Bắt đầu vào đầu một ngày kinh doanh, có người trực ngày đầu.
5. Sau 7 ngày rà soát lệch ca, đơn treo và hóa đơn lỗi.

Danh sách khách nhập vào phải là dữ liệu quán có quyền dùng; đồng ý nhận quảng cáo không tự chuyển theo (L9).

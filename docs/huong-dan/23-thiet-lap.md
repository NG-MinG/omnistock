# 23. Thiết lập theo quán, theo cửa hàng

Quán cà phê, quán nhậu, tiệm quần áo làm việc khác nhau. Màn **Thiết lập** gom mọi mức đổi được vào một chỗ, để máy chạy theo cách của quán bạn.

## Quy trình

| Bước | Ai làm |
|---|---|
| Đặt mức chung cho mọi cửa hàng | Chủ quán |
| Đặt riêng cho một cửa hàng, nếu khác | Chủ quán |
| Trả về bản trước, chép sang cửa hàng khác | Chủ quán |
| Xem các mức đang áp | Chủ quán, quản lý |

**Quy tắc**
- Chưa đổi gì thì máy chạy theo mức mặc định.
- Cửa hàng có mức riêng thì theo mức riêng, không có thì theo mức chung.
- Mức mới áp cho việc xảy ra từ lúc lưu. Số đã ghi không đổi.
- Mỗi lần đổi đều vào nhật ký: ai đổi, từ bao nhiêu thành bao nhiêu.
- Quản lý không thấy phần **Cảnh báo**, vì có thể chính họ là người được báo.
- Có ba thứ không tắt được: người xin không tự duyệt, đếm két trước khi thấy số máy, và nhật ký.

## 1. Quán mới: làm theo danh sách
Chưa bán đơn nào thì màn **Trong ngày** có danh sách việc cần làm. Chỉ chủ quán thấy.

![Việc cần làm để mở bán](anh/23-16-viec-can-lam.png)

1. Việc đã xong tự có dấu tích, không phải tự đánh dấu.
2. Bấm vào việc chưa xong để mở đúng màn.
3. Mở **Trợ lý** để đặt thiết lập bằng vài câu hỏi.
4. Không cần danh sách thì bấm **…** rồi **Ẩn trên máy này**.

Bán xong đơn đầu tiên thì danh sách tự biến mất.

## 2. Để trợ lý đặt giúp
Không cần xem từng mức. Bấm **Trợ lý** ở đầu trang Thiết lập, lúc nào cũng mở lại được.

![Trả lời vài câu](anh/23-8-tro-ly.png)

1. Trả lời câu nào chắc, câu khác bỏ qua. Bỏ qua thì mức của câu đó giữ nguyên.
2. Bấm **Xem thay đổi**. Lúc này chưa có gì đổi.

![Xem rồi mới áp](anh/23-9-xem-thay-doi.png)

1. Bỏ dấu ở dòng không muốn đổi.
2. Quay lại sửa câu trả lời.
3. Bấm **Áp dụng**. Mức áp cho cả quán; cửa hàng nào đặt riêng thì vẫn giữ mức riêng, có ghi tên dưới dòng đó.

Câu "Mấy người làm một ca?" chọn cách làm việc:

| Trả lời | Khác gì |
|---|---|
| **1–3 người** | Không có màn hình bếp. Hủy món không phải đợi, chi vặt tới 200.000 ₫ khỏi chờ duyệt |
| **4–9 người** | Bếp báo từng phiếu, thu đủ thì bàn tự đóng |
| **Có quản lý trực** | Phải ghi đã mang ra, đóng bàn bằng tay, việc nào cũng chờ duyệt |

Quán thu tiền trước khi khách ngồi thì tắt thêm **Thu đủ thì tự đóng bàn** ở phần **Bàn và bếp**.

## 3. Tìm và xem lại mức đã đổi

![Tìm một ô ra hết](anh/23-11-tim.png)

1. Gõ tên hoặc từ hay gọi, không cần dấu: "ship", "bill", "hoan tac".
2. Thứ không nằm ở Thiết lập hiện dưới **Ở màn khác**. Bấm là mở đúng chỗ.

**Tìm nhanh** ở thanh trên cùng cũng ra các thiết lập này, từ bất cứ màn nào.

![Các mức đã chỉnh](anh/23-10-da-chinh.png)

1. **Đã chỉnh** gom mọi mức đang khác mặc định.
2. Bấm **Về mặc định** rồi lưu nếu không cần nữa.

## 4. Tắt phần không dùng

![Phần đang dùng](anh/23-1-phan-dang-dung.png)

1. Ô trên cùng cho biết đang đặt cho mọi cửa hàng hay một cửa hàng.
2. Tìm nhanh, không cần gõ dấu: "hoan tac", "het han".
3. Tắt phần quán không dùng, ví dụ **Đặt bàn**.
4. Bấm **Lưu thiết lập**. Mục đó rời khỏi menu của mọi người.

Dữ liệu cũ còn nguyên, bật lại là thấy. Tắt để gọn màn hình, không phải để cấm ai xem.

## 5. Đặt riêng cho một cửa hàng

![Đặt riêng cho một cửa hàng](anh/23-2-rieng-cua-hang.png)

1. Chọn cửa hàng.
2. Gõ số mới hoặc bấm − +, rồi lưu. Gõ ngoài giới hạn thì ô báo mức cho phép.
3. Muốn thôi đặt riêng thì bấm **Theo mức chung**.

Phần **Khách hàng** chủ yếu dùng chung cả quán, nên chỉ đổi khi đang chọn **Mọi cửa hàng**.

## 6. Đổi giờ chốt ngày

Quán bán tới 5 giờ sáng thì đơn lúc 4 giờ rưỡi vẫn nên tính cho hôm trước. Ở **Tiền và ngày bán**, bấm vào giờ đang ghi:

![Giờ chốt ngày](anh/23-3-gio-chot-ngay.png)

1. Chọn giờ bắt đầu ngày mới, từ 00:00 tới 11:00.
2. Bấm **Lưu giờ chốt ngày**.

Đổi lúc quán đã đóng cửa và các ca đã đóng. Đơn cũ giữ nguyên ngày đã ghi.

Mức giảm giá, phí dịch vụ và làm tròn tiền mặt cũng ở phần này; có nhiều cửa hàng thì chọn cửa hàng trước.

## 7. Cho hủy trước, duyệt sau

Khách đứng chờ bill mà quản lý chưa kịp duyệt khoản hủy. Bật mức này thì người xin được bớt món khỏi bill trước, quản lý xem lại sau. Ban đầu đang tắt.

![Cho hủy trước, duyệt sau](anh/23-4-huy-truoc.png)

1. Bật công tắc.
2. Quản lý có ít nhất chừng này thời gian để trả lời.
3. Món đắt hơn mức này vẫn phải chờ duyệt.
4. Quá số lần này trong ngày thì phải chờ duyệt.

Lúc bán: xin hủy như thường, hết giờ chờ thì món có nút **Hủy trước, duyệt sau**. Khoản đó vẫn nằm ở **Cần duyệt** với nhãn **Đã hủy trước** tới khi quản lý đồng ý hoặc không. Đơn đã in tạm tính không dùng được.

Quản lý không đồng ý thì món vẫn ngoài bill, vì khách có thể đã về. Tổng tiền các món đó hiện ở **Trong ngày**, cạnh **Hủy món**, để chủ quán hỏi lại người hủy.

## 8. Giao quyền cho nhân viên

![Quyền nhân viên](anh/23-6-quyen-nhan-vien.png)

1. Người giữ ca tự chi tới mức này mà không phải chờ, ví dụ mua đá, mua chanh. Để 0 thì khoản nào cũng chờ duyệt.
2. Tổng các khoản như vậy trong một ca. Quá mức thì chờ duyệt, nên không chia nhỏ một khoản lớn được.
3. Tắt thì bếp không duyệt hủy món được nữa, chủ hoặc quản lý duyệt.
4. Tắt thì chỉ chủ quán đặt giá, kể cả giá của món mới. Quản lý vẫn sửa tên, ảnh, báo hết món.

Khoản tự chi vẫn trừ vào tiền của ca, vẫn ghi tên và lý do, và chủ quán thấy từng khoản ở **Trong ngày**. Trả nhà cung cấp, nộp két và thu khác luôn chờ duyệt.

## 9. Chỉnh cảnh báo

![Ngưỡng cảnh báo](anh/23-5-canh-bao.png)

1. Tắt loại không hợp với quán.
2. Nâng mức tiền khi bị báo quá nhiều, hạ khi muốn xem kỹ hơn.

Khách báo bill sai và nhân viên báo tin thì luôn báo.

## 10. Thêm lý do của quán
Lý do nào nhân viên hay phải gõ tay thì thêm vào đây, để lúc bán chỉ bấm chọn. Vào **Lý do**, bấm con số cạnh **Hủy món**, **Giảm giá**, **Trả hàng**, **Xuất kho** hoặc **Chi tiền từ két**.

![Thêm lý do](anh/23-7-ly-do.png)

1. Gõ lý do rồi bấm Enter. Mỗi việc tối đa 6 lý do.
2. Bấm **×** để bỏ. Bấm vào chữ để sửa.
3. Bấm **Lưu lý do**. Mọi cửa hàng dùng chung.

Lý do mới hiện cạnh các lý do có sẵn; ở **Chi khác** thì hiện khi bấm vào ô **Lý do**. Cách duyệt không đổi. Hàng xuất kho theo lý do của quán luôn tính là hao hụt. Phiếu cũ giữ chữ cũ. Đừng ghi tên khách hay tên nhân viên vào đây.

## 11. Đặt sai thì trả về bản trước
Bấm **…** ở đầu trang, chọn **Lịch sử**.

![Lịch sử thiết lập](anh/23-12-lich-su.png)

1. Lọc theo phần. Có nhiều cửa hàng thì chọn thêm cửa hàng ở thanh trên cùng.
2. Bấm vào một lần đổi để xem cũ và mới, rồi **Trả về bản trước**.

![Trả về bản trước](anh/23-13-tra-ve.png)

1. Đọc những gì sẽ đổi so với bây giờ. Với mức nghiệp vụ thì bỏ chọn được từng dòng.
2. Bấm **Trả về**.

- Trả về cũng là một lần đổi, nên trả về nhầm thì trả về lại được. Không có gì bị xóa.
- Bill đang mở và giao dịch đã ghi giữ nguyên.
- Trang đặt hàng: đang tắt nhận đơn thì vẫn tắt, đường dẫn của khách không đổi.
- Giá món, voucher, tích điểm, bàn và nhân viên không có trong lịch sử này.

## 12. Mở thêm cửa hàng: chép thiết lập sang
Vừa thêm cửa hàng thì trang **Cửa hàng** có dải **Chép thiết lập**. Lúc khác thì vào **Thiết lập**, bấm **…** rồi **Chép sang cửa hàng khác**.

![Chọn nơi lấy và nơi nhận](anh/23-14-chep-chon.png)

1. Chọn cửa hàng làm mẫu.
2. Chọn nơi nhận, tối đa 10 cửa hàng một lần.
3. Bỏ phần không muốn chép.
4. Bấm **Xem trước**.

![Xem chỗ khác nhau](anh/23-15-chep-xem.png)

1. Đọc cũ và mới ở từng cửa hàng nhận.
2. Muốn chọn khác thì bấm **Chọn lại**.
3. Bấm **Chép sang 1 cửa hàng**. Hỏng ở đâu thì không cửa hàng nào bị đổi.

- Nên chép lúc vắng khách, vì màn hình của nhân viên ở nơi nhận đổi theo.
- Nơi nhận đã có bàn khác thì không chép bàn được: bấm **Bỏ phần này**.
- Trang đặt hàng chép sang luôn giữ công tắc nhận đơn của nơi nhận. Trang mới tạo thì đang tắt, tự bật khi sẵn sàng.
- Mẫu in có số tài khoản thì xem kỹ lại: chép nhầm là khách chuyển tiền nhầm nơi.
- Không chép giá riêng, món hết, nhân viên, ngăn tiền, kho và mã QR của bàn.

## Hay gặp
- **Bấm Trả về hay Chép mà báo thiết lập vừa đổi:** có người lưu trong lúc bạn đang xem. Đọc lại chỗ khác nhau rồi bấm lần nữa.
- **Tắt rồi mà nhân viên vẫn thấy mục:** người đó tải lại trang.
- **Không thấy nút lưu:** chưa có gì thay đổi, hoặc bạn không phải chủ quán.
- **Đổi giờ hết hạn đơn web mà đơn cũ vẫn theo giờ cũ:** đúng vậy, khách đã được báo giờ đó.

*Đặc tả: [TEN-9](../specs/TEN-9-cau-hinh.md), [TEN-12](../specs/TEN-12-nhip-lam-viec.md), [TEN-15](../specs/TEN-15-trung-tam-cau-hinh.md), [TEN-16](../specs/TEN-16-tro-ly-dung-quan.md), [TEN-17](../specs/TEN-17-chep-cau-hinh.md), [TEN-18](../specs/TEN-18-lich-su-cau-hinh.md) · [Kết quả kiểm thử](../kiem-thu/51-thiet-lap.md), [phần 68](../kiem-thu/68-nhip-lam-viec.md), [phần 82](../kiem-thu/82-cau-hinh-quan.md)*

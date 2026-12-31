# 29. In phiếu

## Quy trình

| Phiếu | Bấm in ở đâu | Ai in |
|---|---|---|
| Tạm tính | Bill chưa thu đủ | Chủ, quản lý, thu ngân, phục vụ |
| Thanh toán | Đơn đã thu đủ | Như trên |
| Bếp, bar | Màn **Bếp**, hoặc **…** trên bill | Người gọi món, bếp |
| Giao hàng | **Đơn web**, hoặc **…** trên đơn giao | Người nhận đơn |
| Trả, đổi hàng | Phiếu trả trong đơn | Người xin hoàn tiền |
| Thu, chi | Từng khoản ở **Tiền và ca** | Người thu chi |
| Đóng ca | Ca đã đếm tiền xong | Người giữ ca, quản lý, chủ |
| Nhập, xuất, chuyển kho | Mở phiếu trong **Kho** | Người lập được phiếu đó |
| Báo giá | **…** trong báo giá | Người lập báo giá |

**Quy tắc**
- Mỗi lần bấm in là một dòng trong sổ. Từ lần thứ hai, giấy có dòng **BẢN IN LẠI, LẦN 2**, không tắt được.
- Các phiếu này **không phải hóa đơn**.
- Phiếu thanh toán chỉ in được khi đơn đã thu đủ tiền.
- Phiếu bếp không có giá.

Phiếu ra qua hộp in của trình duyệt, nên máy in phải cài sẵn trên máy đang dùng. Phiếu bếp chưa tự ra giấy khi khách gọi món, phải bấm in.

## 1. In bill và phiếu bếp

![Nút in trên bill](anh/29-1-nut-in.png)

1. **In tạm tính** đưa khách xem. Đã in rồi thì nút ghi in lại lần mấy. Thu đủ tiền thì nút đổi thành **In phiếu thanh toán**.
2. Bấm **…** để in phiếu bếp, chọn lượt gọi món cần in.

**Bản in lại**

<img src="anh/29-2-in-lai.png" alt="Phiếu tạm tính có dòng bản in lại, lần 2" width="300">

**Phiếu thanh toán**

<img src="anh/29-4-thanh-toan.png" alt="Phiếu thanh toán có số tiền đã thu" width="300">

## 2. In ở màn Bếp

![Nút in phiếu bếp](anh/29-3-bep.png)

1. In cả lượt gọi đó. Đang xem một khu thì chỉ in món của khu đó. Dị ứng, ghi chú của khách được đóng khung.

## 3. Xem đã in những gì
Chủ quán, quản lý vào **Quản lý**, chọn **Phiếu in**.

![Sổ phiếu đã in](anh/29-5-da-in.png)

1. Lọc theo loại phiếu.
2. Chọn **In lại** để chỉ xem phiếu in từ lần thứ hai.
3. Số lần in. Bấm vào dòng để mở đơn hoặc phiếu gốc.

Bấm in rồi hủy ở hộp in thì vẫn tính một lần: máy không biết giấy đã ra hay chưa.

## 4. Tự sắp mẫu in
Cũng ở **Phiếu in**, chọn **Mẫu in**. Mỗi cửa hàng đặt riêng. Bốn phiếu đưa khách (tạm tính, thanh toán, giao hàng, báo giá) sắp được từng khối; phiếu nội bộ chỉ bật tắt được từng dòng.

![Mẫu in](anh/29-6-mau-in.png)

1. Chọn loại phiếu.
2. Chọn khổ giấy của máy in: cuộn 58 mm, 80 mm, hoặc A5, A4.
3. **Thêm khối**: dòng chữ, đường kẻ, khoảng trống, hoặc khối đã bỏ trước đó.
4. Kéo để dời khối. Bấm vào tên khối để mở các nút **Lên**, **Xuống**, **Bỏ khối**.
5. Đổi dữ liệu mẫu để xem phiếu của khách quen, khách lẻ, tên món dài. Bấm vào tờ phiếu thì mở đúng khối đó.
6. Bấm **Lưu mẫu**. Lần in sau dùng mẫu mới.
7. **In thử** để xem giấy ra thế nào. Phiếu có chữ IN THỬ, không ghi vào sổ.

Khối có hình ổ khóa luôn có trên phiếu: tên quán, số đơn, giờ, món, giảm giá, tổng tiền, tiền đã thu. Lời cuối phiếu sửa ở [thông tin cửa hàng](1-mo-quan-nhan-su.md).

**Bấm "…" để**
- Dùng mẫu có sẵn: Gọn, Đầy đủ, Có lời cảm ơn.
- Chép mẫu sang cửa hàng khác. Mẫu của cửa hàng nhận bị thay.
- Về mặc định.

## 5. Dòng chữ có thông tin của đơn

![Dòng chữ có tên khách](anh/29-7-dong-chu.png)

1. Gõ câu muốn in.
2. Đặt con trỏ vào chỗ cần, bấm **Chèn biến** rồi chọn: tên khách, số đơn, tổng tiền, tên quán… Lúc in, máy thay bằng thông tin của đơn đó.
3. Chọn cỡ chữ. Hàng nút phía trên để căn trái, giữa, phải và in đậm.
4. Dời dòng lên hoặc xuống.

**Quy tắc**
- Đơn không có thông tin đó thì **cả dòng không in**. Khách lẻ sẽ không thấy dòng "Cảm ơn [Tên khách]".
- Dòng chữ có số dài từ 8 chữ số, trừ điện thoại cửa hàng, chỉ **chủ quán** lưu được. Số tài khoản lạ không lên phiếu khi chủ chưa biết.
- Không ghi được "hóa đơn GTGT", "hóa đơn VAT": đây là phiếu của quán, không phải hóa đơn thuế.

*Đặc tả: [PRN-1](../specs/PRN-1-quan-ly-phieu-in.md), [PRN-3](../specs/PRN-3-tuy-chinh-mau-in.md) · Kết quả kiểm thử: [phần 77](../kiem-thu/77-phieu-in.md), [phần 79](../kiem-thu/79-tuy-chinh-mau-in.md)*

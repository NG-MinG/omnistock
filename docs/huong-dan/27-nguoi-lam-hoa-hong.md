# 27. Ai làm dịch vụ, hoa hồng bao nhiêu

## Quy trình

| Bước | Ai làm |
|---|---|
| Đặt mức hoa hồng cho từng người | Chủ, quản lý |
| Chọn người làm khi tính tiền | Thu ngân |
| Tính hoa hồng | Máy tự làm |
| Xem lại, ghi bù người còn thiếu | Chủ, quản lý |
| Chốt kỳ, ghi đã trả | Chủ, quản lý |

**Quy tắc**
- Mỗi người một mức chung, từ 0 tới 100%, thêm được mức riêng cho từng dịch vụ. Thu ngân **không thấy** mức này.
- Hoa hồng tính trên tiền khách **thực trả** cho dịch vụ, sau khi giảm giá. Dịch vụ tặng thì hoa hồng bằng 0.
- Đổi mức chỉ áp cho đơn ghi sau đó. Đơn cũ giữ mức cũ.
- Hoàn tiền thì hoa hồng bị trừ vào ngày hoàn. Có phiếu trả thì trừ đúng dịch vụ đó; không có thì chia theo tiền của từng dòng trong đơn.
- Chỉ dịch vụ mới có người làm. Hàng hóa bán kèm không tính.
- Chốt tới hết hôm qua. Kỳ sau nối ngay kỳ trước, nên không ngày nào bị trả hai lần hay bị sót.

## 1. Đặt mức hoa hồng
Vào **Lịch hẹn**, bấm **Người làm**. Không thấy mục Lịch hẹn thì bật ở [Thiết lập](23-thiet-lap.md).

![Mức hoa hồng của từng người](anh/27-1-muc-hoa-hong.png)

1. Gõ mức của từng người. Để trống là 0%.
2. Bấm **Lưu**.

### Mức riêng và ngày nghỉ

![Ngày nghỉ và mức riêng của một người](anh/27-7-muc-rieng.png)

1. Bấm dòng chữ dưới tên để mở phần của người đó.
2. Chọn thứ nghỉ hằng tuần.
3. Thêm ngày nghỉ lẻ, như nghỉ phép.
4. Mức riêng cho một dịch vụ. Gõ 0 là dịch vụ đó không có hoa hồng.
5. Chọn dịch vụ khác cần mức riêng.

Ngày thợ nghỉ thì không ghi được lịch hẹn cho người đó; bán ở Quầy vẫn chọn được. Thợ đang có khách hẹn thì đổi lịch của khách trước, rồi mới đặt ngày nghỉ.

## 2. Chọn người làm ở Quầy

![Chọn người làm từng dịch vụ](anh/27-2-chon-nguoi.png)

1. Dưới mỗi dịch vụ, chọn người đã làm.
2. Chưa biết ai làm thì cứ để trống, ghi bù sau được.
3. Thu tiền như thường.

Bấm **Tính tiền** từ [lịch hẹn](25-lich-hen.md) thì người làm được điền sẵn. Hai người cùng làm một loại dịch vụ thì chọn người cho dòng thứ nhất, rồi bấm dịch vụ đó lần nữa để có dòng thứ hai.

## 3. Xem hoa hồng
Vào **Báo cáo → Nhân viên**.

![Người làm dịch vụ trong báo cáo](anh/27-3-bao-cao.png)

1. Số lần làm, tiền khách trả sau khi trừ phần trả lại, và hoa hồng. Bấm vào để xem từng lần.
2. Các dịch vụ chưa ghi ai làm.

## 4. Ghi bù, đổi người
Bấm **Chưa ghi người làm** trong báo cáo.

![Từng lần làm](anh/27-4-tung-lan-lam.png)

1. Bấm tên đơn để mở đơn đó.

![Đơn đã đóng](anh/27-5-don-da-dong.png)

1. Bấm **Ghi người làm**. Dòng đã có người thì nút là **Đổi người**.

![Chọn người làm](anh/27-6-ghi-bu.png)

1. Chọn người. Máy lấy mức hoa hồng đang đặt lúc này.
2. Bấm **Lưu người làm**.

Đơn đã đóng thì chỉ chủ, quản lý đổi được, trong 31 ngày. Mỗi lần đổi đều có nhật ký.

## 5. Chốt hoa hồng, ghi đã trả
Vào **Báo cáo → Nhân viên**, bấm tên người làm.

![Các lần làm của một người](anh/27-8-tung-lan-cua-mot-nguoi.png)

1. Bấm **Chốt hoa hồng**.

![Chốt hoa hồng một kỳ](anh/27-9-chot-hoa-hong.png)

1. Ngày bắt đầu. Chỉ chọn được ở lần đầu, các lần sau máy tự nối tiếp.
2. Ngày cuối của kỳ, muộn nhất là hôm qua.
3. Đưa tiền cho thợ rồi bấm **Đã trả**. Số tiền do máy tính, không gõ được.

Lấy tiền trong két để trả thì ghi thêm [Chi khác ở ca](5-thu-tien-ca.md), nếu không cuối ca két sẽ thiếu.

Chốt nhầm: mở lại phiếu này, bấm **…** ở lần gần nhất rồi **Hủy lần chốt này**. Dòng cũ vẫn còn, ghi là đã hủy.

## Hay gặp

| Gặp | Làm |
|---|---|
| Không thấy ô "Ai làm?" | Món chưa đánh dấu là dịch vụ, hoặc chưa khai người làm nào |
| Hoa hồng thấp hơn giá nhân phần trăm | Đơn có giảm giá, điểm hoặc voucher: tính trên tiền khách thực trả |
| Vừa tăng mức mà số cũ không đổi | Đúng như vậy. Mức mới chỉ áp cho đơn ghi sau |
| Hoàn tiền một dịch vụ mà người làm dịch vụ khác cũng bị trừ | Hoàn bằng nút **Hoàn tiền** thì máy chia đều theo tiền từng dòng. Muốn trừ đúng dịch vụ thì lập **phiếu trả hàng** |
| Báo "Còn đơn chưa đóng" khi chốt | Đóng đơn được nêu tên, vì số của kỳ đó còn đổi |
| Báo "Hoàn tiền nhiều hơn hoa hồng" | Chọn ngày cuối muộn hơn, để phần làm bù phần hoàn |
| Không đổi được người làm của đơn cũ | Kỳ đó đã chốt. Hủy lần chốt gần nhất rồi đổi |
| Khách trả dịch vụ sau khi đã chốt | Máy trừ vào kỳ sau |
| Dùng thay bảng lương được không | Không. Chưa có lương cứng, thưởng, thuế |

*Đặc tả: [SVC-2](../specs/SVC-2-nguoi-lam-hoa-hong.md), [SVC-4](../specs/SVC-4-tra-hoa-hong-ngay-nghi.md) · Kết quả kiểm thử: [phần 63](../kiem-thu/63-nguoi-lam-hoa-hong.md), [phần 71](../kiem-thu/71-tra-hoa-hong-ngay-nghi.md)*

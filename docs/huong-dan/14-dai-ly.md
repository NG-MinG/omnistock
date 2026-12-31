# 14. Đại lý: mở cửa hàng, theo dõi cửa hàng

Dành cho đại lý giới thiệu và cài đặt Omnistock cho cửa hàng.

## Quy trình

| Bước | Ai làm | Kết quả |
|---|---|---|
| Mở tài khoản đại lý | Omnistock | Người phụ trách nhận liên kết mời |
| Nhận lời mời, cài hai lớp | Người của đại lý | Vào được trang Cửa hàng |
| Soạn mẫu cửa hàng, một lần cho mỗi loại cửa hàng | Đại lý | Có sẵn mặt hàng, giá để dùng lại |
| Mở cửa hàng theo mẫu, gửi liên kết | Đại lý | Chủ cửa hàng nhận được cửa hàng đã có danh sách hàng |
| Thêm hàng, mở ca, bán đơn đầu | Cửa hàng | Đại lý thấy cửa hàng tới bước nào |
| Gọi hỏi cửa hàng đang dừng, ghi chú, hẹn lại | Đại lý | Cửa hàng bán được, không sót hẹn |

**Quy tắc**
- Đại lý chỉ thấy tên cửa hàng, ngày mở, bước đã tới, ngày bán gần nhất, cửa hàng có đang bị tạm khóa không, và người liên hệ chủ cửa hàng ghi. **Không thấy** doanh thu, đơn, danh sách hàng, nhân viên hay khách của cửa hàng.
- Muốn xem danh sách hàng để giúp thì chủ cửa hàng phải [cho phép](14-dai-ly.md#6-vào-xem-để-hỗ-trợ), có hạn giờ, và biết ai đã xem.
- Chủ cửa hàng biết đại lý nào mở cửa hàng cho mình và đại lý thấy được gì.
- Các bước do máy tự ghi khi cửa hàng làm thật. Không ai bấm tay được.
- Mỗi đại lý có tối đa 20 cửa hàng đang chờ chủ nhận.
- Mẫu chỉ dùng lúc mở cửa hàng. Sửa mẫu không đổi cửa hàng đã mở, và không lấy được danh sách hàng của cửa hàng này làm mẫu cho cửa hàng khác.
- Ghi chú chỉ người của đại lý thấy. Lưu rồi không sửa, không xóa được.

## 1. Nhận lời mời
Mở liên kết Omnistock gửi, đăng nhập bằng đúng email được mời, bấm **Nhận lời mời**, rồi cài đăng nhập hai lớp. Các bước giống [chủ cửa hàng nhận lời mời](1-mo-cua-hang-nhan-vien.md#1-chủ-cửa-hàng-nhận-lời-mời).

## 2. Theo dõi cửa hàng
Vào **Cửa hàng**.

![Danh sách cửa hàng của đại lý](anh/14-1-danh-sach.png)

1. **Mở cửa hàng**: thêm một cửa hàng mới.
2. Tìm theo tên. Các nút bên cạnh lọc theo bước, ví dụ **Chưa có hàng bán**. Cửa hàng đã đến ngày hẹn nằm ở **Tới hẹn**.
3. Cửa hàng đã xong mấy bước trên bốn.
4. Nút **…** có ở cửa hàng chưa có chủ, để tạo lại lời mời.

Bấm vào tên cửa hàng để xem chi tiết và ghi chú.

| Đang hiện | Nên làm |
|---|---|
| Chờ chủ cửa hàng nhận | Nhắc chủ cửa hàng mở liên kết. Quá 72 giờ thì tạo lại lời mời |
| Chưa có hàng bán | Giúp cửa hàng [nhập danh sách hàng](2-hang-hoa.md) |
| Chưa mở ca | Chỉ thu ngân [mở ca](5-thu-tien-ca.md) |
| Chưa bán đơn nào | Cùng cửa hàng bán thử một đơn |
| Đang bán | Không cần làm gì |
| Nghỉ bán | Hơn 7 ngày chưa bán, gọi hỏi thăm |
| Đang tạm khóa | Chủ cửa hàng liên hệ Omnistock |

### Chi tiết một cửa hàng

![Chi tiết cửa hàng và ghi chú](anh/14-10-chi-tiet.png)

1. Bấm số để gọi. Chủ cửa hàng tự sửa người liên hệ ở trang **Chi nhánh**.
2. Việc nào xong thì máy tự đánh dấu và ghi ngày.
3. Ghi lại đã gọi ai, nói gì. Đừng ghi chuyện riêng không liên quan việc của cửa hàng.
4. Bật **Hẹn gọi lại** rồi chọn ngày. Ngày hẹn của ghi chú mới nhất thay ngày cũ; ghi chú mới không có ngày là hết hẹn.

## 3. Soạn mẫu cửa hàng
Vào **Mẫu cửa hàng**, bấm **Thêm mẫu**. Soạn một lần cho mỗi loại cửa hàng hay gặp: tạp hóa, thời trang, vật liệu.

![Soạn mẫu cửa hàng](anh/14-9-mau-quan.png)

1. Tên mẫu để đại lý tự nhận ra. Chủ cửa hàng không thấy tên này.
2. **Dán bảng**: chép bốn cột Nhóm, Tên, Giá, Đơn vị trong Excel. Dán lại mặt hàng đã có thì thay giá.
3. Giá gợi ý, sửa được ngay tại dòng. Chủ cửa hàng đổi giá sau khi nhận.
4. Kiểu cửa hàng đặt sẵn [nhịp làm việc](23-thiet-lap.md): đơn có tự đóng không, việc nào phải chờ duyệt.

Dòng nào cũng cần **Đơn vị**, như chai, gói, cái: đó là đơn vị đếm tồn kho.

## 4. Mở cửa hàng cho khách
Hỏi trước tên cửa hàng, mã số thuế và email của **chính chủ cửa hàng**.

![Mở cửa hàng](anh/14-2-mo-quan.png)

1. Chọn mẫu thì ngành hàng tự theo mẫu. Đổi sang ngành khác là bỏ mẫu. Chưa soạn mẫu nào thì không có ô này.
2. Tên cửa hàng.
3. Mã số thuế. Mỗi mã số thuế chỉ mở được một cửa hàng.
4. Email chủ cửa hàng. Người này có toàn quyền với cửa hàng, nên đừng nhập email của bạn.
5. Tên chi nhánh đầu tiên.
6. Bấm **Mở cửa hàng và tạo lời mời**.

![Liên kết mời chủ cửa hàng](anh/14-3-lien-ket.png)

1. Liên kết chỉ hiện một lần, dùng được trong 72 giờ.
2. Bấm **Chép** rồi gửi cho chủ cửa hàng. Omnistock chưa tự gửi email.

## 5. Tạo lại lời mời
Dùng khi liên kết hết hạn, thất lạc hoặc nhập sai email. Ở dòng của cửa hàng, bấm **…**, chọn **Tạo lại lời mời**.

![Tạo lại lời mời](anh/14-4-tao-lai.png)

1. Nhập email đúng của chủ cửa hàng.
2. Bấm **Tạo lời mời**, rồi chép liên kết mới. Liên kết cũ hết dùng được ngay.

Cửa hàng đã có chủ thì đại lý không mời thêm chủ được. Chủ cửa hàng tự mời ở trang **Nhân viên**.

## 6. Vào xem để hỗ trợ
Khi cửa hàng nhờ kiểm tra danh sách hàng, giá hay thiết lập, bảo chủ cửa hàng vào **Chi nhánh**, bấm **Cho xem**. Đừng xin mật khẩu của cửa hàng.

![Cửa hàng đang cho xem](anh/14-6-vao-xem.png)

Cửa hàng đang cho phép có nút **Vào xem** (1).

![Đang xem cửa hàng](anh/14-7-dang-xem.png)

1. Dải trên cùng ghi xem được tới mấy giờ. Hết giờ hoặc chủ cửa hàng tắt là không vào được nữa.
2. Xem được **Hàng hóa** và **Chi nhánh**. Không sửa được: chỉ cho chủ cửa hàng chỗ cần sửa.

Chủ cửa hàng thấy email của bạn, phần đã xem và giờ xem.

## 7. Hoa hồng
Vào **Hoa hồng**. Hoa hồng tính theo phần trăm số tiền cửa hàng đóng cho Omnistock, theo mức hai bên đã thỏa thuận.

![Hoa hồng của đại lý](anh/14-8-hoa-hong.png)

1. Số Omnistock sẽ chuyển ở lần trả tới.
2. Số chưa tới hạn.
3. Khoản này giữ tới ngày nào. Mỗi khoản giữ 45 ngày.
4. Cách tính từng khoản.

| Trạng thái | Nghĩa là |
|---|---|
| Đang giữ | Chưa đủ 45 ngày |
| Chờ cửa hàng bán | Đủ ngày rồi, nhưng cửa hàng chưa bán đơn nào từ lúc đóng tiền |
| Cửa hàng bị khóa | Chờ cửa hàng được mở lại |
| Chờ trả | Có trong lần trả tới |
| Đã trả | Omnistock đã chuyển. Mã giao dịch ở **Các lần đã nhận** |
| Đã hủy | Cửa hàng được hoàn tiền trước khi trả hoa hồng |
| Sẽ trừ lại, Đã trừ lại | Cửa hàng được hoàn tiền sau khi đã trả. Trừ vào lần trả tới |

Đổi mức chỉ áp cho lần đóng tiền sau. Số trên màn hình là trước thuế. Cửa hàng dùng thử thì chưa có hoa hồng.

## 8. Người của đại lý
Vào **Nhân viên** để mời đồng nghiệp hoặc ngừng quyền người nghỉ việc. Ghi người liên hệ của đại lý ở trang **Chi nhánh**, nút **…**, để Omnistock gọi khi cần. Mọi người của đại lý có quyền như nhau và đều phải đăng nhập hai lớp.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Báo mã số thuế đã có trên Omnistock | Kiểm tra lại số. Số đúng thì cửa hàng đã được mở, hỏi Omnistock |
| Báo quá nhiều cửa hàng chờ chủ nhận | Nhắc các chủ cửa hàng đang chờ nhận lời mời, rồi mở tiếp |
| Muốn xem số liệu để giúp cửa hàng | Nhờ chủ cửa hàng mở màn hình cho xem. Kể cả khi được cho phép, đại lý cũng không thấy doanh thu |
| Cửa hàng đóng tiền mà không có hoa hồng | Xem **Mức** ở trang Hoa hồng. Lần đóng tiền trước khi đặt mức không được tính |
| Cửa hàng mở rồi mới soạn mẫu | Không áp mẫu cho cửa hàng đã mở. Giúp cửa hàng [nhập danh sách hàng từ Excel](2-hang-hoa.md) |
| Mở cửa hàng báo mẫu không còn | Đồng nghiệp vừa tắt mẫu. Chọn mẫu khác |
| Cửa hàng muốn đổi đại lý | Chưa làm được trên phần mềm, liên hệ Omnistock |

*Đặc tả: [PAR-1](../specs/PAR-1-cong-dai-ly.md), [PAR-2](../specs/PAR-2-dai-ly-ho-tro.md), [PAR-3](../specs/PAR-3-hoa-hong-dai-ly.md), [PAR-4](../specs/PAR-4-trien-khai-quan.md) · Kết quả kiểm thử: [phần 24](../kiem-thu/24-dai-ly.md), [phần 42](../kiem-thu/42-dai-ly-ho-tro.md), [phần 44](../kiem-thu/44-hoa-hong.md), [phần 70](../kiem-thu/70-dai-ly-trien-khai.md)*

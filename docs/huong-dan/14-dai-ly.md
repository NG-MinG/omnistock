# 14. Đại lý: mở quán, theo dõi quán

Dành cho đại lý giới thiệu và cài đặt Omnistock cho quán.

## Quy trình

| Bước | Ai làm | Kết quả |
|---|---|---|
| Mở tài khoản đại lý | Omnistock | Người phụ trách nhận liên kết mời |
| Nhận lời mời, cài hai lớp | Người của đại lý | Vào được trang Quán |
| Soạn mẫu quán, một lần cho mỗi loại quán | Đại lý | Có sẵn món, giá, bàn để dùng lại |
| Mở quán theo mẫu, gửi liên kết | Đại lý | Chủ quán nhận được quán đã có thực đơn và bàn |
| Thêm món, mở ca, bán đơn đầu | Quán | Đại lý thấy quán tới bước nào |
| Gọi hỏi quán đang dừng, ghi chú, hẹn lại | Đại lý | Quán bán được, không sót hẹn |

**Quy tắc**
- Đại lý chỉ thấy tên quán, ngày mở, bước đã tới, ngày bán gần nhất, quán có đang bị tạm khóa không, và người liên hệ chủ quán ghi. **Không thấy** doanh thu, đơn, thực đơn, nhân viên hay khách của quán.
- Muốn xem thực đơn để giúp thì chủ quán phải [cho phép](14-dai-ly.md#6-vào-xem-để-hỗ-trợ), có hạn giờ, và biết ai đã xem.
- Chủ quán biết đại lý nào mở quán cho mình và đại lý thấy được gì.
- Các bước do máy tự ghi khi quán làm thật. Không ai bấm tay được.
- Mỗi đại lý có tối đa 20 quán đang chờ chủ nhận.
- Mẫu chỉ dùng lúc mở quán. Sửa mẫu không đổi quán đã mở, và không lấy được thực đơn của quán này làm mẫu cho quán khác.
- Ghi chú chỉ người của đại lý thấy. Lưu rồi không sửa, không xóa được.

## 1. Nhận lời mời
Mở liên kết Omnistock gửi, đăng nhập bằng đúng email được mời, bấm **Nhận lời mời**, rồi cài đăng nhập hai lớp. Các bước giống [chủ quán nhận lời mời](1-mo-quan-nhan-su.md#1-chủ-quán-nhận-lời-mời).

## 2. Theo dõi quán
Vào **Cửa hàng**.

![Danh sách quán của đại lý](anh/14-1-danh-sach.png)

1. **Mở cửa hàng**: thêm quán hoặc cửa hàng mới.
2. Tìm theo tên. Các nút bên cạnh lọc theo bước, ví dụ **Chưa có hàng bán**. Quán đã đến ngày hẹn nằm ở **Tới hẹn**.
3. Quán đã xong mấy bước trên bốn.
4. Nút **…** có ở quán chưa có chủ, để tạo lại lời mời.

Bấm vào tên quán để xem chi tiết và ghi chú.

| Đang hiện | Nên làm |
|---|---|
| Chờ chủ quán nhận | Nhắc chủ quán mở liên kết. Quá 72 giờ thì tạo lại lời mời |
| Chưa có hàng bán | Giúp quán [nhập thực đơn](2-thuc-don.md) |
| Chưa mở ca | Chỉ thu ngân [mở ca](5-thu-tien-ca.md) |
| Chưa bán đơn nào | Cùng quán bán thử một đơn |
| Đang bán | Không cần làm gì |
| Nghỉ bán | Hơn 7 ngày chưa bán, gọi hỏi thăm |
| Đang tạm khóa | Chủ quán liên hệ Omnistock |

### Chi tiết một quán

![Chi tiết quán và ghi chú](anh/14-10-chi-tiet.png)

1. Bấm số để gọi. Chủ quán tự sửa người liên hệ ở trang **Cửa hàng**.
2. Việc nào xong thì máy tự đánh dấu và ghi ngày. Quán bán lẻ không có việc xếp bàn.
3. Ghi lại đã gọi ai, nói gì. Đừng ghi chuyện riêng không liên quan việc của quán.
4. Bật **Hẹn gọi lại** rồi chọn ngày. Ngày hẹn của ghi chú mới nhất thay ngày cũ; ghi chú mới không có ngày là hết hẹn.

## 3. Soạn mẫu quán
Vào **Mẫu quán**, bấm **Thêm mẫu**. Soạn một lần cho mỗi loại quán hay gặp: cà phê, quán ăn, tạp hóa.

![Soạn mẫu quán](anh/14-9-mau-quan.png)

1. Tên mẫu để đại lý tự nhận ra. Chủ quán không thấy tên này.
2. **Dán bảng**: chép bốn cột Nhóm, Tên, Giá, Đơn vị trong Excel. Dán lại món đã có thì thay giá.
3. Giá gợi ý, sửa được ngay tại dòng. Chủ quán đổi giá sau khi nhận.
4. Khu và số bàn. Bàn đánh số chạy tiếp từ khu này sang khu kia. Bán lẻ không có phần này.
5. Kiểu quán đặt sẵn [nhịp làm việc](23-thiet-lap.md): có màn hình bếp không, việc nào phải chờ duyệt.

Chỉ ghi **Đơn vị** cho hàng bán nguyên món như chai nước, gói thuốc: những dòng đó có đếm tồn kho.

## 4. Mở quán cho khách
Hỏi trước tên cửa hàng, mã số thuế và email của **chính chủ quán**.

![Mở quán](anh/14-2-mo-quan.png)

1. Chọn mẫu thì ngành hàng tự theo mẫu. Đổi sang ngành khác là bỏ mẫu. Chưa soạn mẫu nào thì không có ô này.
2. Tên quán.
3. Mã số thuế. Mỗi mã số thuế chỉ mở được một quán.
4. Email chủ quán. Người này có toàn quyền với quán, nên đừng nhập email của bạn.
5. Tên chi nhánh đầu tiên.
6. Bấm **Mở cửa hàng và tạo lời mời**.

![Liên kết mời chủ quán](anh/14-3-lien-ket.png)

1. Liên kết chỉ hiện một lần, dùng được trong 72 giờ.
2. Bấm **Chép** rồi gửi cho chủ quán. Omnistock chưa tự gửi email.

## 5. Tạo lại lời mời
Dùng khi liên kết hết hạn, thất lạc hoặc nhập sai email. Ở dòng của quán, bấm **…**, chọn **Tạo lại lời mời**.

![Tạo lại lời mời](anh/14-4-tao-lai.png)

1. Nhập email đúng của chủ quán.
2. Bấm **Tạo lời mời**, rồi chép liên kết mới. Liên kết cũ hết dùng được ngay.

Quán đã có chủ thì đại lý không mời thêm chủ được. Chủ quán tự mời ở trang **Nhân viên**.

## 6. Vào xem để hỗ trợ
Khi quán nhờ kiểm tra thực đơn, giá hay thiết lập, bảo chủ quán vào **Cửa hàng**, bấm **Cho xem**. Đừng xin mật khẩu của quán.

![Quán đang cho xem](anh/14-6-vao-xem.png)

Quán đang cho phép có nút **Vào xem** (1).

![Đang xem quán](anh/14-7-dang-xem.png)

1. Dải trên cùng ghi xem được tới mấy giờ. Hết giờ hoặc chủ quán tắt là không vào được nữa.
2. Xem được **Thực đơn** và **Cửa hàng**. Không sửa được: chỉ cho chủ quán chỗ cần sửa.

Chủ quán thấy email của bạn, phần đã xem và giờ xem.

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
Vào **Nhân viên** để mời đồng nghiệp hoặc ngừng quyền người nghỉ việc. Ghi người liên hệ của đại lý ở trang **Cửa hàng**, nút **…**, để Omnistock gọi khi cần. Mọi người của đại lý có quyền như nhau và đều phải đăng nhập hai lớp.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Báo mã số thuế đã có trên Omnistock | Kiểm tra lại số. Số đúng thì quán đã được mở, hỏi Omnistock |
| Báo quá nhiều quán chờ chủ nhận | Nhắc các chủ quán đang chờ nhận lời mời, rồi mở tiếp |
| Muốn xem số liệu để giúp quán | Nhờ chủ quán mở màn hình cho xem. Kể cả khi được cho phép, đại lý cũng không thấy doanh thu |
| Cửa hàng đóng tiền mà không có hoa hồng | Xem **Mức** ở trang Hoa hồng. Lần đóng tiền trước khi đặt mức không được tính |
| Quán mở rồi mới soạn mẫu | Không áp mẫu cho quán đã mở. Giúp quán [nhập thực đơn từ Excel](2-thuc-don.md) |
| Mở quán báo mẫu không còn | Đồng nghiệp vừa tắt mẫu. Chọn mẫu khác |
| Quán muốn đổi đại lý | Chưa làm được trên phần mềm, liên hệ Omnistock |

*Đặc tả: [PAR-1](../specs/PAR-1-cong-dai-ly.md), [PAR-2](../specs/PAR-2-dai-ly-ho-tro.md), [PAR-3](../specs/PAR-3-hoa-hong-dai-ly.md), [PAR-4](../specs/PAR-4-trien-khai-quan.md) · Kết quả kiểm thử: [phần 24](../kiem-thu/24-dai-ly.md), [phần 42](../kiem-thu/42-dai-ly-ho-tro.md), [phần 44](../kiem-thu/44-hoa-hong.md), [phần 70](../kiem-thu/70-dai-ly-trien-khai.md)*

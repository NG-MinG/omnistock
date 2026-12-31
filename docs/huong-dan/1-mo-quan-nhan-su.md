# 1. Mở quán, đăng nhập hai lớp, nhân viên

## Quy trình

| Bước | Ai làm | Kết quả |
|---|---|---|
| Mở quán, gửi liên kết mời | Omnistock | Có quán và cửa hàng đầu tiên |
| Nhận lời mời, cài hai lớp | Chủ quán | Chủ quán vào được quán |
| Chọn ngành: ăn uống, bán lẻ, cả hai | Omnistock lúc mở; chủ quán đổi được | Phần mềm chỉ hiện mục cần dùng |
| Đặt logo, địa chỉ, số điện thoại | Chủ quán | Khách biết đúng quán, biết gọi số nào |
| Mời nhân viên | Chủ quán, quản lý | Mỗi người một tài khoản, đúng việc |
| Đổi quyền, ngừng | Chủ quán, quản lý | Có hiệu lực ngay |
| Làm theo [danh sách việc cần làm](23-thiet-lap.md#1-quán-mới-làm-theo-danh-sách) ở **Trong ngày** | Chủ quán | Bán được đơn đầu tiên |

**Quy tắc**
- Liên kết mời dùng một lần, trong 72 giờ, và chỉ đúng email được mời mới dùng được.
- Chủ quán bắt buộc đăng nhập hai lớp: mật khẩu và mã trên điện thoại. Nhân viên chỉ cần mật khẩu.
- Quán luôn còn ít nhất một chủ quán. Quản lý không mời được chủ quán và không tự nâng quyền mình.
- Mỗi người một tài khoản. Dùng chung thì không biết ai đã làm gì.

## 1. Chủ quán nhận lời mời
Mở liên kết, đăng nhập bằng đúng email được mời, rồi bấm **Nhận lời mời**.

<img src="anh/1-3-nhan-loi-moi.png" alt="Nhận lời mời" width="300">

Lần đầu, màn hình yêu cầu bật hai lớp. Cài Google Authenticator hoặc Microsoft Authenticator trên điện thoại, rồi bấm **Bật xác thực hai lớp**.

<img src="anh/1-4-bat-hai-lop.png" alt="Bật xác thực hai lớp" width="300">

**Cài mã trên điện thoại**

<img src="anh/1-5-quet-ma.png" alt="Quét mã để cài hai lớp" width="300">

1. Mở ứng dụng, quét mã QR này.
2. Nhập 6 số ứng dụng đang hiện.
3. Đặt tên điện thoại, ví dụ "Điện thoại của Lan".
4. Bấm **Gửi**.

**Cất mã dự phòng**

<img src="anh/1-6-ma-du-phong.png" alt="Mã dự phòng" width="300">

1. Chép hoặc in 12 mã ra giấy và cất đi. Rời trang này là không xem lại được.
2. Đánh dấu là đã lưu.
3. Bấm **Xong**.

> Không gửi mã 6 số hay mã dự phòng cho bất kỳ ai, kể cả người tự xưng là Omnistock.

## 2. Mời nhân viên
Vào **Nhân viên**.

![Danh sách nhân viên](anh/1-7-nhan-vien.png)

1. **Mời nhân viên**: thêm người mới.
2. Nút **…** của từng người:
   - **Sửa tên, quyền**: đổi ảnh, tên hiện ở quán, vai trò hoặc cửa hàng.
   - **Ngừng quyền**: người nghỉ việc mất quyền ngay, kể cả khi đang mở máy. Tài khoản của chính họ và những việc họ đã làm vẫn còn trong sổ.

**Thêm ảnh nhân viên:** mở **Sửa tên, quyền**, bấm **Thêm ảnh**, chọn ảnh rồi lưu. Hỏi người đó trước. Chỉ chủ quán và quản lý của họ xem được; khi ngừng quyền, ảnh tự bỏ. Chưa có ảnh thì hiện hai chữ cái đầu của tên.

![Mời nhân viên](anh/1-8-moi-nhan-vien.png)

1. Đặt tên dễ nhận ra, ví dụ "Lan ca sáng". Tên này hiện ở ca, phiếu duyệt và cảnh báo. Bỏ trống thì hiện phần trước chữ @ của email.
2. Nhập email của nhân viên.
3. Chọn vai trò theo bảng dưới, rồi chọn cửa hàng họ làm.
4. Bấm **Tạo lời mời**, chép liên kết và gửi cho họ.

**Đã mời mà chưa thấy vào?** Người chưa nhận nằm ở đầu danh sách.

![Lời mời đang chờ nhận](anh/1-29-dang-cho-nhan.png)

1. **Đang chờ nhận**: ai được mời, làm vai trò gì, liên kết còn dùng được bao lâu. Bấm vào tên để xem thêm. Họ nhận xong thì tự chuyển xuống danh sách nhân viên.

![Một lời mời](anh/1-30-mot-loi-moi.png)

1. **Tạo lại liên kết** khi làm mất hoặc đã hết hạn, rồi chép liên kết mới gửi đi. Liên kết cũ hết hiệu lực ngay. Không xem lại được liên kết cũ.
2. **Hủy lời mời** khi gõ nhầm email hoặc đổi ý. Muốn đổi vai trò, cửa hàng thì cũng hủy rồi mời lại.

Quản lý chỉ thấy lời mời của người mình được quản lý.

| Vai trò | Làm được |
|---|---|
| Chủ quán | Mọi việc ở mọi cửa hàng |
| Quản lý | Duyệt hủy món, hoàn tiền; quản lý nhân viên, giá ở cửa hàng được giao |
| Thu ngân | Bán tại bàn, thu tiền, giữ ca, báo hết món |
| Phục vụ | Mở bàn, gọi món, xin hủy món. Không thu tiền |
| Bếp | Nhận và nấu món, báo hết món |
| Kho | Nhập, xuất, [kiểm kê](7-kho.md#3-thủ-kho-nhập-và-đếm). Không thấy số tồn |
| Tài xế | Thấy đơn được giao, báo [đã giao hay không giao được](19-dat-hang-qua-web.md#5-tài-xế) |

### Xem ai được làm gì
Bảng trên chỉ là tóm tắt. Muốn biết chắc một vai trò làm được từng việc nào thì mở **Nhân viên**, chọn **Phân quyền**.

![Bảng phân quyền](anh/1-28-phan-quyen.png)

1. Chọn **Phân quyền**.
2. Chọn nhóm việc: bán hàng, tiền, hàng và kho, khách hàng, quản lý.
3. Muốn xem riêng một vai trò, kể cả vai trò riêng của quán, thì chọn ở đây.

- Dấu tích là làm được, gạch ngang là không.
- **Có mức**: làm được trong giới hạn ghi dưới tên việc. **Của mình**: chỉ với đơn giao cho chính người đó.
- Bảng này để xem. Muốn bớt quyền của ai thì đặt vai trò riêng (mục **Vai trò riêng của quán** ở dưới) rồi giao cho họ.

### Số điện thoại của nhân viên
Để gọi được khi thiếu người. Bấm **…** ở dòng nhân viên, chọn **Sửa tên, quyền**, kéo xuống **Liên hệ**.

![Liên hệ của nhân viên](anh/1-25-lien-he-nhan-vien.png)

1. Số điện thoại. Lưu xong, nút **…** có thêm **Gọi** kèm số.
2. Ngày vào làm.
3. Ghi chú về ca làm. Đừng ghi chuyện sức khỏe hay đời tư.
4. Bấm **Lưu**.

Chỉ người quản lý được họ mới thấy. Cho nghỉ thì số và ghi chú tự xóa.

### Vai trò riêng của quán
Quán nhỏ hay có người làm hai việc, hoặc có thu ngân mới chưa nên cho giảm giá. Chủ quán đặt vai trò riêng, bật tắt được từng việc: vào **Nhân viên**, bấm **…** ở đầu trang, chọn **Vai trò riêng**, rồi **Thêm**.

![Thêm vai trò](anh/1-23-vai-tro-rieng.png)

1. Đặt tên, ví dụ "Thu ngân kiêm kho".
2. Đánh dấu các việc người này làm.
3. Mỗi nhóm ghi số việc đang bật. Bấm vào nhóm để xem từng việc.
4. Tắt việc không muốn giao. **Bật hết**, **Tắt hết** đổi cả nhóm.
5. Bấm **Lưu**.

![Giao vai trò](anh/1-24-giao-vai-tro.png)

1. Khi mời hoặc sửa nhân viên, vai trò mới nằm trong danh sách **Vai trò**.
2. Bấm nút cuối để giao.

- Sửa vai trò thì mọi người đang giữ đổi theo ngay.
- Tắt việc nào thì nút của việc đó biến mất. Mục không còn việc nào thì ẩn khỏi menu.
- Tắt **Thu tiền, mở và đóng ca** thì bán tại quầy, hoàn tiền, thu chi, ghi nợ, thu nợ, nhận cọc tắt theo. Ca đang mở vẫn đóng được.
- Tắt quyền duyệt của một quản lý thì còn chủ quán và quản lý khác duyệt.
- Gộp việc không có nghĩa là tự duyệt cho mình: người xin vẫn cần người khác đồng ý.
- Vừa thu tiền vừa giữ kho thì nên để người khác kiểm kê.

## 3. Logo, địa chỉ, số điện thoại
Hiện trên phiếu tạm tính và trang gọi món của khách. Chỉ chủ quán sửa được, phần nào không muốn hiện thì để trống.

Vào **Cửa hàng**.

![Trang Cửa hàng](anh/1-11-cua-hang.png)

1. Nút **…** ở đầu trang, chọn **Thêm logo**: một logo dùng cho mọi cửa hàng. **Đổi ngành hàng** và **Người liên hệ** cũng nằm trong nút này.
2. Nút **…** của từng cửa hàng, chọn **Sửa thông tin**: địa chỉ, số điện thoại và dòng cuối phiếu riêng của cửa hàng đó.

![Chọn logo](anh/1-12-logo.png)

1. Xem thử. Chưa ưng thì bấm **Đổi ảnh**. Nền trong suốt sẽ thành nền trắng.
2. Bấm **Lưu logo**.

![Địa chỉ và số điện thoại](anh/1-13-thong-tin.png)

1. Địa chỉ, viết trên một dòng.
2. Số điện thoại khách gọi tới quán.
3. In dưới mỗi phiếu, tối đa 4 dòng: Wi-Fi, giờ mở cửa, lời cảm ơn.
4. Bấm **Lưu cửa hàng**.

**Trên phiếu tạm tính**

<img src="anh/1-14-phieu.png" alt="Phiếu tạm tính có logo, địa chỉ, số điện thoại" width="300">

**Trên điện thoại của khách**

<img src="anh/1-15-khach-thay.png" alt="Trang khách có logo và nút gọi quán" width="300">

1. Logo ở đầu trang.
2. Khách bấm vào số là gọi được.

> Khách nào quét mã cũng thấy địa chỉ và số này. Đừng nhập số riêng nếu không muốn khách gọi.

## 4. Đại lý của quán
Quán do đại lý mở thì trang **Cửa hàng** có dòng **Đại lý** kèm tên. Bấm nút chữ i bên cạnh để xem đại lý thấy được gì. Đại lý chỉ biết quán đã làm tới bước nào, ngày bán gần nhất và tiền quán đóng cho Omnistock, không thấy doanh thu hay đơn hàng.

**Người liên hệ.** Để đại lý và Omnistock biết gọi ai khi cần. Bấm **…** ở đầu trang, chọn **Người liên hệ**.

![Người liên hệ của quán](anh/1-26-nguoi-lien-he.png)

1. Tên người nhận cuộc gọi.
2. Số của người đó. Khác với số khách thấy trên phiếu.
3. Bấm **Lưu liên hệ**. Muốn thôi thì xóa trống rồi lưu.

**Cho đại lý vào xem.** Khi cần nhờ kiểm tra thực đơn hay giá, đừng đưa mật khẩu. Chủ quán vào **Cửa hàng**, phần **Gói và hỗ trợ**, bấm **Cho xem** ở dòng đại lý.

![Cho đại lý vào xem](anh/1-21-cho-xem.png)

1. Chọn 1, 4 hoặc 24 giờ.
2. Bấm **Cho xem**. Hết giờ thì tự đóng; muốn đóng sớm thì bấm **Tắt ngay**.

Đại lý chỉ xem được thực đơn, giá, cửa hàng và thiết lập. Họ không thấy đơn, tiền, kho, khách, nhân viên, và không sửa được gì.

![Các lần đã xem](anh/1-22-da-xem.png)

Bấm hình đồng hồ ở dòng đại lý để xem lại (1): ai cho phép, ai đã xem phần nào, lúc mấy giờ.

## 5. Đổi quán, tìm nhanh, đăng xuất

![Thanh trên cùng](anh/1-16-khung.png)

1. Tên quán đang mở. Làm ở nhiều quán thì bấm vào để đổi.
2. **Tìm nhanh**: gõ tên bàn, số đơn, tên khách hay tên mục.
3. **Tạo đơn**: bắt đầu bán từ bất kỳ trang nào.
4. Tài khoản của bạn.

Muốn rộng chỗ thì bấm **Ẩn tên mục** ở cuối cột bên trái, cột chỉ còn biểu tượng.

Trên máy tính, các mục nằm ở thanh bên trái. Chủ quán và quản lý có nhiều mục, nên việc cần xem trong ngày nằm trên cùng, còn lại chia thành **Bán hàng**, **Tiền**, **Hàng hóa**, **Khách**, **Quản lý**. Bấm tên nhóm để mở hoặc gập, lần sau máy vẫn nhớ. Trên điện thoại, các mục nằm ở thanh dưới; bấm **Thêm** để thấy tất cả. Quán có nhiều cửa hàng thì chỗ tên quán chỉ còn logo, bấm vào đó để đổi quán.

**Đổi quán**

![Tìm và đổi quán](anh/1-17-doi-quan.png)

1. Gõ vài chữ, không cần dấu, rồi Enter là mở quán đầu tiên.
2. Hoặc bấm vào quán trong danh sách. Quán mở gần đây nằm trên cùng.
3. **Xem chi tiết mọi cửa hàng**: về trang chọn quán, có lọc và sắp xếp.

**Trang chọn quán**

![Trang chọn quán](anh/1-27-chon-quan.png)

1. Tìm theo tên, không cần dấu. Enter là mở quán đầu tiên.
2. **Lĩnh vực**: chỉ xem quán ăn, cà phê, tạp hóa… Con số là số quán. Trên điện thoại đây là một ô chọn. Mọi quán cùng một lĩnh vực thì không có phần này.
3. **Sắp xếp**: theo tên, theo lần mở gần đây hoặc theo lĩnh vực. Máy nhớ cách bạn chọn.
4. **Mở gần đây**: ba quán vừa mở trên máy này, mới nhất trước. Đang tìm hoặc lọc thì phần này ẩn đi.

**Đăng xuất**

![Tài khoản và đăng xuất](anh/1-18-tai-khoan.png)

1. Dùng khi sắp đổi điện thoại (chỉ chủ quán có).
2. **Đăng xuất**: mọi tab đang mở trên máy này cũng ra theo.

> Dùng chung máy ở quầy thì đăng xuất khi hết ca, để việc của người sau không ghi tên bạn.

## 6. Chọn ngành
Ngành được chọn lúc mở. Chủ quán đổi lại được ở trang **Cửa hàng**, bấm **…** ở đầu trang, chọn **Đổi ngành hàng**.

![Đổi ngành hàng](anh/1-19-nganh-hang.png)

1. Chọn ngành đúng nhất với mình:
   - Quán ăn, cà phê, karaoke: có Bàn, Bếp, Thực đơn.
   - Các ngành bán lẻ: bỏ Bàn, Bếp, đưa Quầy lên đầu và gọi là Hàng hóa.
   - Vừa ăn uống vừa bán hàng: có đủ.
2. Bấm **Lưu ngành hàng**. Mọi người trong quán thấy cách gọi mới ở lần tải trang sau.

Ngành nào ít dùng phần nào thì phần đó tắt sẵn, ví dụ tạp hóa không thấy **Kênh bán** và **Đơn web**. Cần thì bật lại ở [Thiết lập](23-thiet-lap.md). Nút thêm mới cũng theo ngành: tiệm tóc là **Thêm dịch vụ**, shop áo mở thẳng phiếu nhiều cỡ, màu.

> Đổi ngành không xóa gì. Đơn bàn cũ vẫn ở **Đơn hàng** và báo cáo; đổi lại là thấy lại như trước.

**Đường dẫn trên đầu trang** (máy tính), ví dụ *Bán hàng › Đơn hàng › Quầy 52*: cho biết đang ở đâu, bấm chặng trước để quay lên. Trên điện thoại dùng nút mũi tên quay lại.

## 7. Gói Omnistock của quán
Phần **Gói và hỗ trợ** ở trang **Cửa hàng** chỉ hiện khi quán đã có gói. Chưa có gói thì quán không bị giới hạn gì.

![Gói và hỗ trợ](anh/1-20-goi-ho-tro.png)

1. Còn 14 ngày thì đầu trang nhắc. Chỉ chủ quán và quản lý thấy, nhân viên không thấy.
2. Ngày hết hạn, số cửa hàng và nhân viên đang dùng trên mức của gói.
3. **Đã đóng**: các lần đóng tiền, chỉ chủ quán thấy.
4. **Cho xem**: cho đại lý vào xem, ở [mục 4](1-mo-quan-nhan-su.md#4-đại-lý-của-quán).

**Quá hạn thì sao?** Quán làm bình thường thêm 7 ngày. Sau đó:

| Vẫn làm được | Chưa làm được |
|---|---|
| Xem mọi thứ, tải file | Mở bàn, bán mới, thêm món |
| Thu tiền, hoàn tiền, đóng bàn, giao đơn đang dở | Sửa thực đơn, nhập kho |
| Đóng ca, duyệt, ngừng nhân viên | Mời người, thêm cửa hàng |

Đóng tiền xong là làm tiếp được ngay, không mất gì.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Lời mời không dùng được | Kiểm tra đang đăng nhập đúng email được mời. Nếu đã quá 72 giờ thì nhân viên nhờ chủ quán bấm **Tạo lại liên kết**, chủ quán xin Omnistock hoặc đại lý lời mời mới |
| Màn hình báo "Quán đang tạm khóa" | Chủ quán liên hệ Omnistock |
| Mã 6 số báo sai | Bật giờ tự động trên điện thoại, chờ mã mới rồi nhập lại |
| Báo "Gói Omnistock đã hết hạn" | Chủ quán liên hệ Omnistock để đóng tiền. Bàn đang mở vẫn thu tiền được |
| Không thêm được cửa hàng, nhân viên | Đã đủ mức của gói. Lời mời còn hạn cũng tính là một người, hủy lời mời không dùng nữa thì được trả lại chỗ |
| Logo quá nhỏ trên phiếu | Cắt bớt khoảng trống quanh logo rồi tải lại |
| Đổi điện thoại | Khi còn điện thoại cũ: bấm hình tròn ở góc trên bên phải, chọn **Thêm điện thoại nhận mã** |
| Không ngừng được vai trò riêng | Còn người đang giữ hoặc còn lời mời chưa nhận. Đổi vai trò của họ, hoặc hủy lời mời, trước |
| Không thấy nút Đăng xuất | Bấm hình tròn ở góc trên bên phải |
| Mất điện thoại | Đăng nhập bằng một mã dự phòng, rồi thêm điện thoại mới |
| Mất cả điện thoại lẫn mã dự phòng | Liên hệ Omnistock để xác minh danh tính |

*Đặc tả: [TEN-1](../specs/TEN-1-dang-ky-va-dang-nhap.md), [TEN-2](../specs/TEN-2-loi-tenant-va-cua-hang.md), [TEN-6](../specs/TEN-6-logo-thong-tin-quan.md), [TEN-4](../specs/TEN-4-goi-cuoc.md), [TEN-11](../specs/TEN-11-vai-tro-rieng.md), [TEN-13](../specs/TEN-13-ho-so-day-du.md), [PAR-2](../specs/PAR-2-dai-ly-ho-tro.md) · Kết quả kiểm thử: [phần 1](../kiem-thu/1-mo-quan-nhan-su.md), [phần 20](../kiem-thu/20-thong-tin-quan.md), [phần 42](../kiem-thu/42-dai-ly-ho-tro.md), [phần 43](../kiem-thu/43-goi-cuoc.md), [phần 67](../kiem-thu/67-vai-tro-rieng.md), [phần 69](../kiem-thu/69-ho-so-day-du.md)*

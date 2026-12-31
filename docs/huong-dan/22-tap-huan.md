# 22. Tập huấn nhân viên

Nhân viên mới tập bán hàng, thu tiền, đóng ca ở một chỗ riêng. Tập sai thoải mái: doanh thu, kho và ca của cửa hàng thật không đổi.

## Quy trình

| Bước | Ai làm |
|---|---|
| Tạo chỗ tập | Chủ cửa hàng |
| Vào tập | Mọi nhân viên, đúng vai trò đang có |
| Làm mới, dừng | Chủ cửa hàng |

**Quy tắc**
- Chỗ tập có sẵn danh sách hàng, két và nhân viên của cửa hàng. Không có khách hàng, đơn, tiền hay số tồn kho.
- Phiếu in ghi **TẬP HUẤN, KHÔNG PHẢI HÓA ĐƠN**. Trang đặt hàng của khách cũng báo đơn không có thật.
- Chỗ tập tự đóng sau 30 ngày. Người đã ngừng ở cửa hàng thật thì không vào tập được nữa.
- Đừng nhập tên, số điện thoại khách thật vào chỗ tập.

## 1. Tạo chỗ tập

![Tạo chỗ tập](anh/22-1-tao-cho-tap.png)

1. Vào **Chi nhánh**, tới phần **Gói và hỗ trợ**, bấm **Tạo chỗ tập**, rồi xác nhận.

Nhân viên mở lại Omnistock sẽ thấy thêm "Tập huấn: tên cửa hàng" trong danh sách.

## 2. Vào tập

![Đang tập huấn](anh/22-3-dang-tap.png)

1. Dải ở đầu trang luôn nhắc đây là chỗ tập. Không thấy dải này là đang ở cửa hàng thật.

Bấm vào tên cửa hàng ở góc trái trên để đổi giữa cửa hàng thật và chỗ tập. Nên tập đủ một vòng: mở ca, bán ở quầy, lập đơn giao, thu tiền, trả hàng, đếm tiền đóng ca.

## 3. Làm mới, dừng

![Làm mới và dừng](anh/22-2-lam-moi-dung.png)

1. **Vào tập** đưa bạn sang chỗ tập.
2. **Làm mới** khi muốn bắt đầu lại từ trống, khi vừa đổi danh sách hàng, hoặc vừa có nhân viên mới. Đơn đã tập không xem lại được. Một ngày làm mới tối đa 5 lần.
3. **Dừng tập huấn** khi đã xong.

## Hay gặp
- **Nhân viên mới không thấy chỗ tập:** người đó vào cửa hàng sau khi tạo chỗ tập. Bấm **Làm mới**.
- **Mặt hàng vừa thêm không có ở chỗ tập:** chỗ tập chép danh sách hàng lúc tạo. Bấm **Làm mới**.
- **Lỡ bán thật ở chỗ tập:** đơn không chuyển sang cửa hàng thật được. Ghi lại đơn đó ở cửa hàng thật.

*Đặc tả: [TEN-5](../specs/TEN-5-tap-huan.md) · [Kết quả kiểm thử](../kiem-thu/47-tap-huan.md)*

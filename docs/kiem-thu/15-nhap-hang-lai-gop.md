# Phần 15: Nhập hàng, công nợ, giá vốn, lãi gộp

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [INV-5](../specs/INV-5-nhap-hang-cong-no-gia-von.md) · **Kết luận: đạt, chưa có người review mã nguồn**

## Quy trình đã thử
Đặt 10 kg bò → thủ kho nhận 8 kg → quản lý ghi giá, ghi sai rồi sửa → bán phở → giá bò tăng, so lãi món đã bán và giá vốn lúc này → trả lại hàng → trả tiền từ két và chuyển khoản → chủ quán điều chỉnh về hết nợ → người không có quyền thử mở.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/13-nhap-hang.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Gửi lại đơn đặt do mạng | 204 | 204 | Đạt |
| 2 | Đặt hàng: chưa thành nợ | 0 | 0 | Đạt |
| 3 | Thủ kho thấy đơn chờ, không thấy giá | ["OPEN",null,null] | ["OPEN",null,null] | Đạt |
| 4 | Đặt 10 kg nhận 8 kg: vẫn chưa nợ, chưa có giá vốn | [0,null] | [0,null] | Đạt |
| 5 | Nhận đơn đó lần nữa | 409 | 409 | Đạt |
| 6 | Thủ kho ghi giá | 403 | 403 | Đạt |
| 7 | Giá gợi ý theo số thực nhận | 2000000 | 2000000 | Đạt |
| 8 | Ghi giá 2.000.000 (gửi đúp): nợ, giá vốn 250 đ/g | [2000000,250000] | [2000000,250000] | Đạt |
| 9 | Gõ thừa số 0: nợ 26.000.000 | 26000000 | 26000000 | Đạt |
| 10 | Sửa còn 2.400.000: nợ 4.400.000, giá vốn (250 + 300) / 2 | [4400000,275000] | [4400000,275000] | Đạt |
| 11 | Ghi giá đè lên bản đã cũ | 409 | 409 | Đạt |
| 12 | Phở 100 g × 275 đ + 3.000 đ chi phí nhỏ = 30.500; 10 phần lãi 295.000 | [30500,295000] | [30500,295000] | Đạt |
| 13 | Bia chưa có định lượng: 60.000 nằm riêng, không tính là lãi | [660000,60000,305000,295000] | [660000,60000,305000,295000] | Đạt |
| 14 | Bò tăng lên 375 đ/g: bình quân 325, món đã bán giữ 30.500, bán lúc này 35.500 | [325000,30500,35500] | [325000,30500,35500] | Đạt |
| 15 | Trả hàng chưa duyệt: chưa ghi giá được | 409 | 409 | Đạt |
| 16 | Trả 2 kg giá 750.000: nợ còn 9.275.000, bình quân giữ nguyên | [9275000,325000] | [9275000,325000] | Đạt |
| 17 | Thu ngân chi két trả nhà cung cấp, chưa duyệt: nợ chưa giảm | 9275000 | 9275000 | Đạt |
| 18 | Quản lý và chủ quán duyệt cùng lúc | [204,204] | [204,204] | Đạt |
| 19 | Nợ chỉ giảm một lần | 8275000 | 8275000 | Đạt |
| 20 | Từ chối phiếu chi: nợ giữ nguyên | 8275000 | 8275000 | Đạt |
| 21 | Chuyển khoản 8.000.000 (gửi đúp): còn 275.000 | 275000 | 275000 | Đạt |
| 22 | Cùng mã, khác số tiền | 409 | 409 | Đạt |
| 23 | Trả dư: thành trả trước 225.000 | -225000 | -225000 | Đạt |
| 24 | Quản lý điều chỉnh nợ | 403 | 403 | Đạt |
| 25 | Chủ quán điều chỉnh: hết nợ, sổ đủ 9 dòng | [0,9] | [0,9] | Đạt |
| 26 | Thủ kho, thu ngân, bếp mở lãi gộp, sổ nợ, ghi trả tiền | [403,403,403,403,403,403,403,403,403] | [403,403,403,403,403,403,403,403,403] | Đạt |
| 27 | Thủ kho chỉ thấy tên nhà cung cấp | ["Lò bò cô Hoa",null,null] | ["Lò bò cô Hoa",null,null] | Đạt |
| 28 | Thủ kho không thấy giá vốn, giá phiếu | [null,null,null] | [null,null,null] | Đạt |
| 29 | Quán khác mở sổ nợ của quán này | 404 | 404 | Đạt |
| 30 | Database: không cho sửa, xóa sổ nợ và giá đã ghi | f/f/f/f | f/f/f/f | Đạt |

30/30 đạt.

## Trình duyệt
`e2e/purchasing.spec.ts`, máy tính và điện thoại, đạt: đặt hàng bỏ sót nhà cung cấp thì được nhắc; thủ kho nhận theo đơn mà không thấy số tiền nào; ghi giá gợi ý đúng theo số thực nhận; trả bằng chuyển khoản; lãi gộp đúng số tính tay; thu ngân chi từ két, duyệt xong nợ mới giảm.

Lỗi tìm ra khi thử trên trình duyệt, đã sửa:
- Thủ kho gõ thẳng địa chỉ Nhập hàng thì thấy "Hết nợ", trong khi đúng ra là không được biết. Nay báo không có quyền.
- Chưa trả trước ai thì hiện "−0 ₫".
- Tên nhà cung cấp dài đè lên số tiền và đẩy rộng trang trên điện thoại.

Test tự động: `PurchasingIT` (17 test), gồm quán khác, thiếu quyền, hai người cùng nhận một đơn, cùng ghi giá, ghi giá khi đã bán bớt hoặc tồn âm, số câu lệnh của danh sách.

## Tốc độ
Đo câu tính giá vốn trên máy dev với 92 ngày, 300 đơn mỗi ngày, 5 món mỗi đơn, 3 nguyên liệu mỗi món (414.000 dòng sổ kho): 0,45 giây. Báo cáo chạy câu này hai lần (kỳ này và kỳ trước). Đây là mức nặng nhất API cho phép. Chưa đo trên máy chủ thật.

## Giới hạn cần biết
- Giá vốn là ước tính. Bình quân gia quyền có dùng được cho sổ kế toán hay không: **chưa xác minh**, cần kế toán.
- Trả ngoài két là lời khai của chủ hoặc quản lý, chưa đối chiếu ngân hàng.
- Quản lý vừa đặt, vừa nhận, vừa ghi giá thì phần mềm không chặn được khai khống, chỉ có nhật ký.
- Ngưỡng nhắc giá vốn tăng 5% là tạm chọn.

## Chưa có, chưa thử
- Một đơn nhận nhiều lần; hạn trả nợ; hóa đơn đầu vào; phân bổ phí chở hàng; chuyển kho giữa cửa hàng.
- Chủ quán thật tự nhập một tuần hàng.

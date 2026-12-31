# PRN-1: Quản lý phiếu in

**Trạng thái:** chủ dự án duyệt ngày 29/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (migration, quyền, chống in bill cũ) · **Người duyệt:** chủ dự án

## Vấn đề
Hiện chỉ in được bốn thứ, đều qua hộp in của trình duyệt: tạm tính, báo giá, tem mã vạch, mã QR bàn. Quán chưa có:
- phiếu thanh toán sau khi thu tiền, phiếu bếp, phiếu đóng ca, thu chi, trả hàng, giao hàng, nhập xuất kho;
- chỗ chọn khổ giấy và nội dung phiếu;
- danh sách đã in phiếu nào, ai in, in lại mấy lần. Máy chỉ đếm số lần in tạm tính.

## Phạm vi
**Làm:** chín loại phiếu, mẫu in theo cửa hàng, sổ phiếu đã in, in lại có đánh dấu.

**Không làm đợt này:** in thẳng ra máy in nhiệt không qua hộp in, tự cắt giấy, tự mở két. Cần máy thật để thử (P0-12). Phiếu bếp vì vậy phải bấm in, chưa tự ra giấy khi khách gọi món.

**Phiếu thanh toán không phải hóa đơn điện tử.** Hóa đơn ở [EIN-1](EIN-1-quan-ly-hoa-don.md).

## Chín loại phiếu

| Phiếu | In ở đâu | Ai in |
|---|---|---|
| Tạm tính | Đơn chưa thu đủ | Người có việc "In tạm tính" |
| Thanh toán | Đơn đã thu đủ | Người có việc "In tạm tính" |
| Bếp, bar | Màn Bếp và lượt gọi món, tách theo khu | Người có việc nấu hoặc gọi món |
| Giao hàng | Đơn giao | Người có việc nhận đơn web hoặc tạo đơn |
| Trả hàng | Phiếu trả, đổi | Người có việc xin hoàn tiền |
| Thu, chi | Khoản thu chi trong ca | Người có việc thu chi |
| Đóng ca | Ca đã đóng | Người giữ ca đó, hoặc người xem sổ ngày |
| Nhập, xuất, chuyển kho | Phiếu kho | Người lập được phiếu đó |
| Báo giá | Báo giá | Người lập báo giá |

## Quy tắc
1. Mỗi cửa hàng chọn khổ giấy cho từng loại: 58 mm, 80 mm, A5 hoặc A4. Ban đầu: 80 mm; phiếu kho và báo giá là A4.
2. Mẫu in bật tắt được: logo, địa chỉ, điện thoại, tên người in, tên khách, dòng cuối phiếu. **Không tắt được:** tên quán, số đơn, giờ, từng món, giảm giá, tổng tiền, đã thu.
3. Mỗi lần bấm in ghi một dòng vào sổ **trước** khi mở hộp in. Trình duyệt không cho biết giấy đã ra hay chưa, nên sổ ghi "đã gửi in", không ghi "đã in xong".
4. Từ lần thứ hai, phiếu có dòng **BẢN IN LẠI, LẦN n**. Không tắt được.
5. Tạm tính ghi rõ "Chưa thanh toán". Phiếu thanh toán chỉ in được khi đơn đã thu đủ.
6. Phiếu bếp không có giá tiền. Dị ứng và ghi chú của khách in đậm, không cắt.
7. Phiếu đóng ca chỉ in được sau khi đếm tiền xong.
8. Số tiền trên phiếu lấy từ máy chủ, trình duyệt không tự cộng.
9. Quán tập huấn: mọi phiếu có dòng "TẬP HUẤN, KHÔNG PHẢI HÓA ĐƠN".
10. Sổ phiếu in không sửa, không xóa.
11. Sửa mẫu in là của chủ quán và quản lý được giao, thêm một công tắc "Sửa mẫu in" ở vai trò riêng. Sổ phiếu in xem được khi có việc "Xem sổ ngày".

## Màn hình
**Phiếu in** nằm ở nhóm Quản lý, hai phần:
- **Đã in**: giờ, loại phiếu, số đơn hoặc số phiếu, người in, lần thứ mấy. Lọc theo loại, theo người, "In lại". Bấm vào thì mở đơn hoặc phiếu gốc.
- **Mẫu in**: chọn loại phiếu, khổ giấy, bật tắt từng dòng; bên cạnh là bản xem trước đúng khổ. Có nút **In thử**, không ghi vào sổ.

## Tiêu chí chấp nhận
- AC1. In mỗi loại trong chín loại → đúng một dòng sổ, đủ loại, người in, số lần.
- AC2. Gửi trùng một lệnh in → một dòng.
- AC3. Hai người in cùng một đơn cùng lúc → lần 1 và lần 2, không trùng số.
- AC4. Lần thứ hai có dòng "BẢN IN LẠI, LẦN 2".
- AC5. In phiếu thanh toán khi còn thiếu tiền → từ chối.
- AC6. In phiếu đóng ca khi ca còn mở → từ chối.
- AC7. Bản in phiếu bếp không có số tiền nào.
- AC8. Phiếu ở 58 mm và 80 mm với tên món dài: không tràn, không mất cột tiền.
- AC9. Mỗi loại phiếu: người không có việc tương ứng → 403.
- AC10. Quán khác không đọc được sổ, mẫu in.
- AC11. Đang đếm số lần in tạm tính cũ → giữ nguyên số sau khi nâng cấp. Các luật cảnh báo dựa trên "đã in tạm tính" chạy như trước.

## Ca lỗi
Bấm in rồi hủy hộp in: sổ vẫn có một dòng, lần sau là lần 2. Mất mạng: không in, báo rõ. Không có in lậu ngoài sổ từ nút của phần mềm; người dùng tự bấm in của trình duyệt thì ra trang không có nội dung phiếu.

## Lạm dụng
1. **Nhân viên** in bill cũ đưa khách mới (F-05): dòng in lại, số lần, tên người in ở sổ.
2. **Nhân viên** in phiếu thanh toán khi chưa thu: máy chủ chặn.
3. **Quản lý** tắt bớt dòng để giấu giảm giá: các dòng ở quy tắc 2 không tắt được.
4. **Khách, đại lý, quán khác:** không gọi được.

## Dữ liệu và API
Bảng `print_log` (chỉ thêm) và `print_template` (có phiên bản), đều có `tenant_id`, RLS ép buộc, khóa ngoại ghép. Khóa duy nhất trên loại, chứng từ, lần in. Đặt trong module mới `printing`; module này không đọc bảng của module khác mà nhận dữ liệu phiếu qua interface.

## Dữ liệu cá nhân và pháp lý
Phiếu giao có tên, điện thoại, địa chỉ người nhận. Sổ chỉ lưu mã chứng từ, không chép thông tin khách.

## Phát hành
Một migration. Lùi bản được: bản cũ bỏ qua hai bảng mới.

## Giả định đã chọn
- Dùng hộp in của trình duyệt trước, vì chạy được với mọi máy in đã cài. In thẳng ra máy nhiệt là đợt sau.
- Người in được tạm tính thì in được phiếu thanh toán.
- Trên phiếu ghi tên **người in**, không ghi "thu ngân": người in lại phiếu cũ có thể không phải người đã thu.

## Đã bỏ khi làm
**Mã QR báo bill sai** trên phiếu (có trong bản duyệt ngày 29/12/2026). Chỉ điện thoại đã được nhân viên xác nhận lúc gọi món mới xem và báo được bill (RSK-3, quy tắc 1). Khách cầm tờ giấy quét mã bàn sẽ chỉ thấy thực đơn, còn mã bàn thì theo tờ giấy ra khỏi quán. Muốn có thì cần một mã riêng cho từng bill và một trang công khai mới, tức là một đặc tả khác.

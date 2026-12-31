# EIN-1: Quản lý hóa đơn

**Trạng thái:** chủ dự án duyệt ngày 29/12/2026, đợt 1 đã làm, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (thuế, tiền, dữ liệu cá nhân) · **Người duyệt:** chủ dự án · **Gồm:** EIN-1, EIN-2, EIN-3 trong [yêu cầu](../01-yeu-cau.md)

## Vấn đề
Phần mềm chưa có chỗ nào quản lý hóa đơn. Khách xin hóa đơn thì thu ngân ghi ra giấy, tối kế toán gõ lại sang phần mềm khác. Không ai biết đơn nào đã có hóa đơn, đơn nào sót.

## Chia hai đợt
Việc phát hành hóa đơn có giá trị pháp lý phải qua nhà cung cấp được công nhận ([tài liệu 04, mục 3](../04-phap-ly-tuan-thu.md)). Dự án **chưa chọn nhà cung cấp** (P0-14), và các câu hỏi L3, L4, L6 chưa có trả lời.

| Đợt | Làm gì | Chờ gì |
|---|---|---|
| **1** | Ghi yêu cầu xuất hóa đơn, danh sách, theo dõi đơn thiếu, ghi số hóa đơn đã xuất ở nơi khác, tải bảng kê | Duyệt đặc tả này |
| **2** | Phát hành thẳng, hóa đơn thay thế, gửi lại khi lỗi, in bản thể hiện | Nhà cung cấp, L3, L4, L6 |

Đợt 1 **không phát hành** hóa đơn. Không màn hình nào của đợt 1 dùng chữ "đã phát hành" hay in ra thứ trông giống hóa đơn.

## Phạm vi đợt 1
**Làm:**
- Nút **Lấy hóa đơn** trên đơn: loại người mua, tên đơn vị, mã số thuế, địa chỉ, email. Lấy sẵn từ hồ sơ khách nếu có.
- Khách tự điền qua mã QR trên phiếu (EIN-2), trong thời hạn quán đặt.
- Mục **Hóa đơn** trên menu.
- Kế toán ghi ký hiệu, số, ngày của hóa đơn đã xuất bên ngoài.
- Tải bảng kê CSV để nhập sang phần mềm hóa đơn.

**Không làm:** tính thuế GTGT theo món (chờ kế toán), hóa đơn khi khách trả hàng (L4), hóa đơn lúc nhận cọc (L3).

## Quy tắc
1. Trạng thái của một yêu cầu: **Chờ xuất**, **Đã ghi số**, **Đã hủy yêu cầu**.
2. Một đơn có nhiều nhất một yêu cầu đang hiệu lực. Bill tách thì mỗi bill một yêu cầu.
3. Chỉ đơn đã thu đủ hoặc đã ghi nợ mới chuyển sang chờ xuất. Khách điền trước khi trả tiền thì giữ lại tới lúc đó.
4. Số tiền chép từ đơn lúc chuyển sang chờ xuất, do máy chủ tính. Đơn hoàn tiền sau đó thì hiện nhãn "Đơn đã đổi", không tự sửa số.
5. Ghi số xong thì không sửa, không xóa. Ghi sai thì thêm bản đính chính có lý do, giữ cả hai.
6. Cặp ký hiệu và số không trùng trong một quán.
7. **Đơn chưa có hóa đơn** luôn thấy được: số đơn, tổng tiền theo ngày. Không có nút ẩn hay loại đơn khỏi danh sách này (F-30).
8. Mã số thuế kiểm đúng số chữ số, không tra cứu bên ngoài. Quy cách và nguồn ở [tài liệu 04, mục 3](../04-phap-ly-tuan-thu.md); nguồn là bài tổng hợp, chưa đối chiếu văn bản gốc.
9. Hai công tắc mới ở vai trò riêng: "Ghi yêu cầu hóa đơn" (chủ, quản lý, thu ngân) và "Quản lý hóa đơn" (chủ, quản lý).

## Quyết định khi làm
- "Đã thu đủ" ở quy tắc 3 được hiểu là đơn đã đóng: thu đủ thì màn bán hàng tự đóng, quán tắt tự đóng thì phải bấm đóng. Trước đó yêu cầu có trạng thái "Chờ đóng đơn".
- Khách tự điền **mặc định tắt**; bật thì điền được 24 giờ sau khi trả tiền, chỉnh từ 1 tới 72 giờ.
- Mã trên phiếu dài 256 bit, mỗi đơn một mã. Mã nằm sau dấu `#` nên không vào nhật ký máy chủ web.
- Khách sửa được thông tin mình đã gửi, chỉ trên cùng điện thoại, và phải điền lại từ đầu: trang không bao giờ trả lại thông tin đã điền.
- Không lấy được mã thì phiếu vẫn in, chỉ thiếu mã QR.
- Gộp bill thì yêu cầu của bill bị gộp chuyển theo sang bill còn lại.

## Màn hình
Mục **Hóa đơn**, nhóm Tiền. Ba lọc: Chờ xuất, Đã ghi số, Đơn chưa có hóa đơn. Mỗi hàng: người mua, số đơn, số tiền, ngày. Bấm vào thì thấy đủ thông tin, nút **Ghi số hóa đơn**. Chọn kỳ và cửa hàng, tải bảng kê.

## Tiêu chí chấp nhận
- AC1. Gửi hai lần hoặc hai người cùng ghi cho một đơn → một yêu cầu.
- AC2. Đơn chưa thu đủ → chưa vào "Chờ xuất"; thu đủ thì tự vào.
- AC3. Sửa số tiền từ trình duyệt → không có tác dụng.
- AC4. Trùng ký hiệu và số → từ chối.
- AC5. Sửa, xóa hóa đơn đã ghi số → không có đường nào; đính chính thì còn cả hai bản.
- AC6. Hoàn tiền sau khi ghi yêu cầu → hiện "Đơn đã đổi".
- AC7. Tổng đơn có yêu cầu + đơn chưa có = tổng đơn đã bán của kỳ.
- AC8. Khách chỉ điền được cho bill của chính mã QR đó, trong thời hạn; vượt giới hạn tần suất → 429.
- AC9. Khách mở lại đường dẫn → không đọc được mã số thuế, email người trước đã điền.
- AC10. Thu ngân ghi được yêu cầu, không ghi được số hóa đơn. Quán khác → 404.
- AC11. Ô bảng kê bắt đầu bằng `=`, `+`, `-`, `@` không chạy thành công thức.
- AC12. Khách yêu cầu xóa thông tin: phần đã ghi số giữ hay xóa theo trả lời của luật sư, ban đầu giữ.

## Ca lỗi
Hai người cùng ghi số cho một yêu cầu: người sau nhận báo đã ghi. Mất mạng khi khách điền: giữ chữ đã gõ, gửi lại an toàn.

## Lạm dụng
1. **Chủ quán** muốn giấu doanh thu: quy tắc 7, không có ngoại lệ.
2. **Nhân viên** xuất hóa đơn khống: chỉ gắn được với đơn thật, số tiền theo đơn.
3. **Khách** điền bừa cho bàn khác: mã ngẫu nhiên theo bill, có hạn, giới hạn tần suất.
4. **Đại lý, quán khác:** không thấy.

## Dữ liệu và API
Module `einvoice` đã có tên trong kiến trúc. Bảng `invoice_request`, `invoice_record` (chỉ thêm), `invoice_code` (V87), có `tenant_id`, RLS ép buộc, khóa ngoại ghép. Đợt 2 thêm một lớp trung gian để đổi được nhà cung cấp, và bảng việc chờ gửi (P0-10).

## Dữ liệu cá nhân và pháp lý
Tên, mã số thuế, địa chỉ, email người mua. Mục đích: xuất hóa đơn. Thời hạn lưu: **chưa xác minh**, hỏi kế toán và luật sư.

## Phát hành
Ẩn được mục Hóa đơn ở Thiết lập, nhưng số "Đơn chưa có hóa đơn" vẫn có trong sổ ngày.

## Câu hỏi còn mở
- Chọn nhà cung cấp hóa đơn nào cho đợt 2 (Q5).
- L3, L4, L6 ở tài liệu 04.

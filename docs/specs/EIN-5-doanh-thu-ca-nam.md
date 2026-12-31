# EIN-5: Doanh thu cả năm và mức cần nhắc

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review** · **Mức rủi ro:** Vàng (đọc số tiền, bảng cài đặt mới, liên quan thuế)

## Vấn đề
Có nghĩa vụ hóa đơn, thuế tính theo doanh thu **cả năm**, cộng mọi cửa hàng và mọi kênh (`docs/04` mục 3). Báo cáo hiện chỉ xem một cửa hàng, tối đa 92 ngày, nên chủ quán không biết mình đã tới đâu và thường biết muộn.

## Phạm vi
Làm: tổng bán được từ 01/01, theo tháng và theo cửa hàng; chủ quán tự nhập **mức cần nhắc** và số đã bán trước khi dùng Omnistock; nhắc ở 80% và khi đã tới mức.

Không làm: tự đưa ra mức của luật, tính thuế, kết luận quán có phải xuất hóa đơn hay không, tách doanh thu theo từng loại thuế, gửi số cho cơ quan thuế.

## Quy tắc
1. **Omnistock không đề xuất con số nào.** Các nguồn về ngưỡng đang mâu thuẫn, chờ câu hỏi L5. Ô để trống, có lời dặn hỏi kế toán. Bỏ trống là không nhắc.
2. Số đem so = **bán được** (định nghĩa ở RPT-1) của **mọi cửa hàng, mọi kênh**, kể cả cửa hàng đã ngừng, cộng số nhập tay "đã bán trước khi dùng Omnistock". Theo ngày kinh doanh, năm dương lịch.
3. Chưa trừ tiền hoàn; tiền hoàn hiện riêng. Thà nhắc sớm còn hơn nhắc muộn.
4. Từ 80% là "sắp tới mức", từ 100% là "đã tới mức". Nhắc ở màn Trong ngày của hôm nay, chỉ với chủ quán. Không chặn bán.
5. Mỗi năm một dòng cài đặt. Năm mới chưa đặt thì dùng mức của năm gần nhất trước đó, còn số đã bán trước về 0.
6. Chỉ chủ quán xem và sửa. Mỗi lần sửa ghi nhật ký số cũ, số mới.
7. Chỗ tập huấn là quán riêng nên không lẫn vào.

## Tiêu chí chấp nhận
- AC1. Tổng năm = tổng các tháng = tổng các cửa hàng = tổng bán được của báo cáo từng cửa hàng trong cùng khoảng.
- AC2. Có phí dịch vụ, phụ thu, giảm giá, đơn kênh ngoài; không có đơn đang mở, đã hủy. Đơn lúc 01:00 ngày 01/01 thuộc năm trước.
- AC3. 79,99% chưa nhắc; đúng 80% nhắc; đúng 100% đổi câu.
- AC4. Số nhập tay được cộng vào, hiện thành dòng riêng.
- AC5. Năm sau tự lấy mức năm trước, không lấy số nhập tay.
- AC6. Quản lý và vai trò khác nhận 403. Quán khác không thấy.
- AC7. Hai người cùng sửa: người sau nhận 409. Gửi lại y hệt: không thêm nhật ký.
- AC8. Số câu lệnh không tăng theo số đơn, số cửa hàng.

## Lạm dụng
- **Dùng để né nghĩa vụ (F-30):** màn hình không gợi ý dừng bán, tách quán hay bỏ bớt đơn; không có cách loại đơn khỏi tổng. Số nhập tay chỉ được từ 0 trở lên, nên không kéo tổng xuống được.
- **Nhân viên dò doanh thu:** chỉ chủ quán.
- **Tắt nhắc rồi nói không biết:** việc đổi hay bỏ mức nằm trong nhật ký.

## Dữ liệu và API
Bảng `revenue_mark(tenant_id, year, mark, sold_before, version)`, RLS ép buộc (V47). `GET /api/v1/revenue-years/{year}` · `PUT /api/v1/revenue-years/{year}`. Nhận năm nay và năm trước, năm sau.

Truy vấn cộng cả năm; web giữ kết quả một giờ. Chưa đo với quán nhiều trăm nghìn đơn; chậm thì làm bảng tổng theo ngày.

## Câu hỏi còn mở
- Mức nào, tính trước hay sau tiền hoàn, có gồm phí dịch vụ không: kế toán (L5). Giả định theo quy tắc 2 và 3.
- Doanh nghiệp có năm tài chính khác năm dương lịch: chưa làm.

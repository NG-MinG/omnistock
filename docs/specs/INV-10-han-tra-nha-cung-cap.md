# INV-10: Hạn trả tiền nhà cung cấp

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Vàng (số tiền chỉ để xem, migration)

## Vấn đề
Lò mổ cho nợ 7 ngày, đại lý bia cho nợ 30 ngày, chợ thì trả ngay. Sổ công nợ ([INV-5](INV-5-nhap-hang-cong-no-gia-von.md)) chỉ có một con số "đang nợ", nên chủ quán vẫn phải nhớ tuần này phải trả ai.

## Phạm vi
**Làm:** đặt số ngày được nợ riêng cho từng nhà cung cấp; tính phần đã quá hạn và hạn gần nhất; nhắc ở **Trong ngày** và danh sách công nợ.

**Không làm:** hạn riêng từng phiếu nhập · trả đích danh một phiếu · tự trả tiền · chặn nhập hàng khi quá hạn · nhập số ngày từ Excel · lãi trả chậm.

## Quy tắc
1. Số ngày được nợ từ 0 đến 365, **để trống là không theo dõi hạn**. 0 là phải trả trong ngày nhận hàng.
2. Hạn của một khoản = ngày nhận hàng + số ngày. Tính từ ngày **nhận**, không phải ngày ghi giá, vì ghi giá muộn không làm hạn lùi lại. Khoản điều chỉnh tay (nợ đầu kỳ) tính từ ngày ghi.
3. **Tiền trả trừ vào khoản cũ nhất trước.** Hàng trả lại cũng vậy.
4. Sửa giá một phiếu thì tính lại **chính phiếu đó** theo giá mới, không trừ sang phiếu khác.
5. Quá hạn khi hôm nay **sau** ngày hạn. Sắp tới hạn khi còn trong số ngày đặt ở **Thiết lập → Kho** (mặc định 3, riêng từng cửa hàng được).
6. Đổi số ngày thì tính lại ngay cho mọi khoản chưa trả: đây là lời nhắc, không phải chứng từ.
7. Tính riêng từng cửa hàng, như công nợ.

## Quyền
Chủ quán, quản lý đặt và xem. Kho, thu ngân chỉ thấy tên như cũ; API không trả số ngày, hạn hay số tiền cho họ.

## Tiêu chí chấp nhận
- AC1. Được nợ 7 ngày. Phiếu nhận 10 ngày trước 1.000.000, phiếu nhận hôm nay 500.000 → quá hạn 1.000.000, hạn là 3 ngày trước.
- AC2. Trả 400.000 → quá hạn còn 600.000. Trả thêm 700.000 → không quá hạn, hạn kế là 7 ngày nữa.
- AC3. Phiếu cũ còn nợ 1.000.000, phiếu mới ghi nhầm 2.500.000 rồi sửa thành 250.000 → quá hạn vẫn 1.000.000.
- AC4. Nhận hàng 10 ngày trước, hôm nay mới ghi giá → đã quá hạn.
- AC5. Đúng ngày hạn: "sắp tới hạn", chưa quá hạn. Ngày sau: quá hạn.
- AC6. Để trống số ngày, hết nợ, hoặc đang trả trước → không có hạn.
- AC7. Nợ ở cửa hàng khác không tính vào cửa hàng này. Quán khác không thấy gì.
- AC8. Kho, thu ngân không nhận được số ngày, hạn, số tiền.
- AC9. Danh sách không tăng số câu lệnh theo số nhà cung cấp.

## Lạm dụng
- **Quản lý tăng số ngày để giấu khoản quá hạn:** nhật ký ghi số ngày trước và sau khi đổi; tổng nợ không đổi.
- Không có đường nào tạo hay xóa nợ mới trong phần này.

## Dữ liệu và API
V56: `supplier.term_days`. `PUT /suppliers/{id}` nhận thêm `termDays`; `GET /stores/{s}/suppliers` trả thêm `termDays`, `due` (`on`, `overdue`, `soon`). Mức mới: `SUPPLIER_DUE_SOON`.

## Phát hành
Chỉ thêm một cột cho phép trống. Lùi về bản cũ được, chỉ mất lời nhắc.

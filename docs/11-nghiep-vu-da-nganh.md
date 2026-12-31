# 11. Nghiệp vụ đa ngành

> **Viết ngày 25/12/2026**, trả lời câu hỏi: Omnistock phục vụ được ngành nào, ngành nào còn thiếu gì, làm gì trước.
>
> **Độ tin cậy của nguồn thấp.** Phần lớn là trang bán hàng và trang trợ giúp của các hãng phần mềm, đọc qua kết quả tìm kiếm. Chúng cho biết hãng nào *nói* mình có gì, không cho biết cửa hàng thật dùng gì. Thứ tự ưu tiên ở mục 4 là phán đoán của AI, cần hỏi lại chủ cửa hàng thật trước khi làm phần lớn.

## 1. Kết luận

1. **Mọi ngành dùng chung một lõi**: đơn, tiền, ca, kho, khách, quyền, nhật ký. Khác nhau ở *thứ được bán* và *cách định giá*. Vì vậy không tách phần mềm theo ngành; thêm loại hàng, cách giá, rồi cho ngành quyết định mục nào hiện sẵn.
2. **Đã thêm bốn thứ nhiều ngành cùng cần**: dịch vụ không có tồn ([CAT-9](specs/CAT-9-dich-vu.md)), giá sỉ theo số lượng ([CAT-10](specs/CAT-10-gia-si-theo-so-luong.md)), chọn ngành cụ thể ([TEN-8](specs/TEN-8-nganh-hang.md#ngành-cụ-thể-bổ-sung-25122026)), số serial và bảo hành ([INV-11](specs/INV-11-serial-bao-hanh.md)).
3. **Chưa mời nhà thuốc.** Thiếu đơn thuốc và liên thông dữ liệu dược; làm sai là rủi ro cho người mua thuốc.
4. **Bán theo cân, theo mét đã có** ([CAT-12](specs/CAT-12-ban-theo-can.md)). **Lịch hẹn theo người làm đã có** ([SVC-1](specs/SVC-1-lich-hen.md)). **Giá theo nhóm khách đã có** ([CAT-11](specs/CAT-11-gia-theo-nhom-khach.md)). **Ai làm dịch vụ, hoa hồng đã có** ([SVC-2](specs/SVC-2-nguoi-lam-hoa-hong.md)). **Báo giá, giao nhiều chuyến đã có** ([ORD-9](specs/ORD-9-bao-gia-giao-nhieu-lan.md)).

## 2. Ngành nào dùng được tới đâu

**Đủ dùng**: việc bán hằng ngày làm trọn trong phần mềm. **Dùng được**: bán được, nhưng có một việc đặc thù phải ghi ngoài. **Chưa hợp**: thiếu thứ mà ngành đó không thể thiếu.

| Ngành | Mức | Có sẵn cho ngành | Còn thiếu |
|---|---|---|---|
| Quán ăn, nhà hàng | Đủ dùng | Bàn, QR, bếp theo khu, gộp bàn, tách bill, định lượng, đặt bàn, cọc | In phiếu bếp (chờ máy thật) |
| Nhà hàng buffet | Dùng được | Bàn, QR, bếp, đặt bàn, cọc, giá theo lịch; vé theo đầu người, món theo vé, đối chiếu số vé với số khách, giờ ăn ([DIN-9](specs/DIN-9-ve-buffet.md)) | Giới hạn số phần theo đầu người, phụ thu đồ thừa, giá vốn mỗi khách (DIN-10); chưa thử ở quán thật |
| Cà phê, trà sữa | Đủ dùng | Tùy chọn cỡ, topping, giờ vàng, mang đi, tích điểm | In tem ly |
| Karaoke, bida | Đủ dùng | Tính giờ, giá theo khung giờ và ngày lễ, phụ thu, món gọi thêm | – |
| Tạp hóa, siêu thị nhỏ | Dùng được | Mã vạch, tem cân, bán theo kg, thùng và lẻ, giá sỉ, khách nợ, hạn dùng | Bán khi mất mạng; nối thẳng với cân |
| Thời trang, giày dép | Đủ dùng | Cỡ, màu, in tem, đổi trả, giá sỉ cộng chung các cỡ, ghi đơn sàn | Kết nối sàn tự động |
| Mỹ phẩm, mẹ và bé | Đủ dùng | Hạn dùng và số lô theo đợt, tra lô khi thu hồi, giá sỉ, giá theo nhóm khách, hạng khách, voucher | – |
| Điện thoại, điện máy | Dùng được | Biến thể, serial và hạn bảo hành theo đơn, tiền cọc, khách nợ, công lắp đặt là dịch vụ | Serial lúc nhập kho; phiếu nhận máy bảo hành, sửa chữa |
| Vật liệu, nội thất | Dùng được | Giá sỉ, giá thợ và đại lý, bán theo mét và kg, khách nợ có hạn mức, nhà cung cấp, công vận chuyển là dịch vụ, báo giá và giao nhiều chuyến | Đơn vị m², m³; tổng nợ theo công trình |
| Salon, spa, sửa chữa | Dùng được | Dịch vụ, bán kèm hàng, lịch hẹn theo người làm và ngày nghỉ, hoa hồng theo người và dịch vụ, chốt hoa hồng, hạng khách, voucher | Thẻ nhiều buổi |
| Nhà thuốc | **Chưa hợp** | Hạn dùng, số lô (chưa bắt buộc), hộp–vỉ–viên | Bắt buộc ghi lô, đơn thuốc, liên thông dược |

## 3. Các hãng khác làm gì

| Nghiệp vụ | Bằng chứng | Hệ quả cho Omnistock |
|---|---|---|
| Serial, IMEI | [Sapo](https://www.sapo.vn/quan-ly-cua-hang-dien-thoai-dien-may.html) ghi serial lúc xuất kho để tra bảo hành; [Nhanh.vn](https://manual.nhanh.vn/pos/san-pham-v2/danh-sach-san-pham-v2/y-nghia-cac-loai-sp-v2) có loại sản phẩm IMEI riêng, cạnh loại theo lô và combo | Đã làm phần ghi lúc bán: là một ô của hàng hóa, bật lúc nào cũng được, không phải loại hàng riêng |
| Giá sỉ | [Sapo](https://www.sapo.vn/cap-nhat-tinh-nang/quan-ly-bang-gia) theo nhóm khách; [Shopline](https://help.shopline.com/hc/vi/articles/4415757807897) theo bậc số lượng | Đã làm cả hai. Theo nhóm thì thu ngân chọn khách, không chọn nhóm, và báo cáo ghi tiền bớt theo người bán |
| Nhiều đơn vị, công nợ theo công trình | [Sapo vật liệu](https://www.sapo.vn/quan-ly-cua-hang-vat-lieu-xay-dung.html), [MISA](https://helpact.misa.vn/kb/thuong-mai-vat-lieu-xay-dung-moi/) | Cần số lượng lẻ trước, vì hiện mọi số lượng bán là số nguyên |
| Lịch hẹn, thẻ liệu trình, hoa hồng | [Sapo salon](https://www.sapo.vn/blog/phan-mem-quan-ly-salon), [ứng dụng KiotViet Salon](https://apps.apple.com/vn/app/id1593051989) | KiotViet tách hẳn thành ứng dụng riêng: đây là một mảng lớn, không phải một nút |
| Cân điện tử | [Sapo](https://www.sapo.vn/blog/phan-mem-ket-noi-can-dien-tu-voi-may-tinh) | Đã đọc tem cân in sẵn mã vạch và cho gõ số cân; chưa nối thẳng với cân |
| Dược | [Sapo nhà thuốc](https://www.sapo.vn/phan-mem-quan-ly-nha-thuoc.html) nói có lô, hạn, liên thông | Các trang nêu văn bản không khớp nhau, nên **quy định chưa xác minh** |

## 4. Làm gì tiếp, theo thứ tự

| Mã | Việc | Ngành cần | Cỡ | Mức | Vì sao ở vị trí này |
|---|---|---|---|---|---|
| SVC-3 | Thẻ nhiều buổi trả trước | Salon, spa | Lớn | Đỏ | Tiền trả trước là nợ dịch vụ với khách, chờ kế toán |

Mỗi việc cần đặc tả riêng trước khi viết code. CAT-11, CAT-12, SVC-1, SVC-2, SVC-4, ORD-9, INV-12 đã làm nên không còn ở bảng.

## 5. Cách thêm một ngành mới

1. Ngành đó bán *thứ gì* và *định giá thế nào*? Khớp với món, hàng hóa, hàng nhiều loại, dịch vụ, combo thì chỉ cần thêm một dòng ở `BusinessLine` và ở `trade-choice.tsx`.
2. Không khớp thì thêm loại hàng hoặc cách giá **dùng được cho mọi ngành**, không viết nhánh "nếu là ngành X".
3. Ngành chỉ đổi mục hiện sẵn, câu chữ và nút thêm mới. **Không** đổi quyền, cách tính tiền hay kho: hai cửa hàng khác ngành làm cùng một việc phải ra cùng một số.
4. Chưa phục vụ đúng thì chưa đưa vào danh sách chọn, và không nói trên trang giới thiệu.

## 6. Cần hỏi người thật

- Cửa hàng điện thoại: có cần quét IMEI cả lúc nhập? Hiện chỉ ghi lúc bán. Bảo hành theo hãng hay của cửa hàng?
- Tạp hóa: bao nhiêu phần doanh thu là hàng cân? Có cân in tem không?
- Bán sỉ: giá theo số lượng, theo khách quen, hay mặc cả từng đơn?
- Salon: khách đặt trước bao nhiêu phần trăm, và chia tiền cho thợ thế nào?

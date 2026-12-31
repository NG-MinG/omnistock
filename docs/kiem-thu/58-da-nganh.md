# 58. Đa ngành: dịch vụ, giá sỉ, ngành cụ thể

**Ngày thử:** 25/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CAT-9](../specs/CAT-9-dich-vu.md), [CAT-10](../specs/CAT-10-gia-si-theo-so-luong.md), [TEN-8](../specs/TEN-8-nganh-hang.md) · **Cách dùng:** [bài 12](../huong-dan/12-ban-le.md), [bài 1](../huong-dan/1-mo-cua-hang-nhan-vien.md#6-chọn-ngành) · **Kết luận: đạt 13 tiêu chí, chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ chọn ngành → phần ít dùng tắt sẵn, nút thêm mới đúng thứ ngành đó bán → tạo dịch vụ, đặt mức giá sỉ → thu ngân bán chung một đơn, máy tự ra giá sỉ khi đủ số lượng.

## Đã thử

| Việc | Kết quả |
|---|---|
| Tạo, bán, giao dịch vụ | Không có mục kho, không có dòng sổ kho |
| Đổi hàng thành dịch vụ và ngược lại | Từ chối |
| Trả dịch vụ, ghi "bán lại được" | Từ chối; ghi "không có hàng về" thì hoàn được tiền |
| Mức từ 10: mua 9, 10, 12 | 9 cái giá lẻ; từ cái thứ 10 thì cả dòng giá sỉ |
| 3 áo đỏ và 3 áo xanh, mức từ 6 | Cả 6 giá sỉ |
| Đang giảm giá, hoặc cửa hàng có giá riêng, rẻ hơn giá sỉ | Giữ giá rẻ hơn, không giảm hai lần |
| Đơn Shopee, khách tự gọi qua QR | Giá thường |
| Mức sai: số lượng không tăng, giá không giảm, cao hơn giá bán, quá 5 mức | Từ chối, phiếu nói rõ sai gì |
| Quản lý khi quán đặt "chỉ chủ đổi giá" | Từ chối |
| Bán 9 rồi 10 chai ở Quầy | Tổng trên màn đổi đúng như máy chủ tính, thu được ngay |
| Sửa mô tả của hàng đã có giá sỉ | Mức giá còn nguyên |
| Chọn tiệm tóc | Kênh bán, Đơn web tắt sẵn ở Thiết lập; nút chính là Thêm dịch vụ |
| Chủ đã tự bật một phần, rồi đổi ngành | Mức chủ đặt được giữ |
| Ngành cụ thể không thuộc nhóm đã gửi | Từ chối |
| Quán chưa chọn ngành cụ thể | Như trước |

Kết quả: `WholesaleIT` 7/7, thêm 1 ca ở `ReturnIT`, 2 ca ở `TradeIT`; `wholesale.test.ts`, `tiers.test.ts`; `e2e/wholesale.spec.ts`, `e2e/trade.spec.ts` ở hai cỡ màn.

## Lỗi tìm được và đã sửa
- Tên kiểu dữ liệu của mức giá sỉ trùng với hạng khách, làm client web sinh sai kiểu. `OpenApiIT` bắt được.
- Dịch vụ hiện hình thùng hàng ở Quầy; ba hàng số của giá sỉ không có tiêu đề cột.

## Chưa thử, chưa làm
- Chưa có chủ cửa hàng của ngành nào ngoài quán ăn dùng thử.
- Nhập từ Excel chưa đánh dấu được dịch vụ, chưa nhập được mức giá sỉ.
- Báo cáo chưa tách doanh thu dịch vụ với hàng hóa.
- Việc còn thiếu của từng ngành: [11](../11-nghiep-vu-da-nganh.md).

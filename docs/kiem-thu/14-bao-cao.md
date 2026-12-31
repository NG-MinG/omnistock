# Phần 14: Báo cáo bán hàng

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [RPT-1](../specs/RPT-1-bao-cao-ban-hang.md) · **Kết luận: đạt, chưa có người review mã nguồn**

## Quy trình đã thử
Bán, giảm giá, tặng món, hủy, hoàn tiền → lùi vài đơn về các ngày trước → xem báo cáo ngày và tuần, so với số tính tay và với màn Trong ngày → đóng ca thiếu tiền → người không có quyền thử mở.

Các đơn được lùi ngày thẳng trong database của máy dev, vì phần mềm không có và không được có cách sửa ngày bán.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/12-bao-cao.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Hôm nay: 2 đơn, bán 120.000 + 81.000, giảm 9.000, hủy 30.000 | [2,201000,9000,30000] | [2,201000,9000,30000] | Đạt |
| 2 | Khớp từng số với màn Trong ngày | [2,201000,9000,0,30000] | [2,201000,9000,0,30000] | Đạt |
| 3 | 7 ngày: 4 đơn, 201.000 + 45.000 + 60.000; giảm 9.000 + tặng 30.000 | [4,306000,39000] | [4,306000,39000] | Đạt |
| 4 | Theo ngày | [60000,45000,201000] | [60000,45000,201000] | Đạt |
| 5 | Đơn 01:30 sáng nằm ở giờ 1h của ngày hôm trước | 45000 | 45000 | Đạt |
| 6 | Phục vụ mở 3 đơn 225.000, thu ngân 1 đơn 81.000 | [[3,225000],[1,81000]] | [[3,225000],[1,81000]] | Đạt |
| 7 | Theo món: phở 3 phần, bia 3 phần và tặng 1, trà sữa 1 | [["Phở bò",3,180000,0],["Bia",3,90000,1],["Trà sữa",1,45000,0]] | [["Phở bò",3,180000,0],["Bia",3,90000,1],["Trà sữa",1,45000,0]] | Đạt |
| 8 | Cộng theo ngày, giờ, loại đơn, người đều ra số bán được | [306000,306000,306000,306000] | [306000,306000,306000,306000] | Đạt |
| 9 | Tiền món + món tặng = bán được + giảm giá | 345000 | 345000 | Đạt |
| 10 | Kỳ trước chỉ tính tới cùng giờ: có 10 bia, chưa có đơn phở đóng sau đó | [true,1,300000] | [true,1,300000] | Đạt |
| 11 | Hoàn 20.000: ghi riêng, số bán không đổi | [20000,201000] | [20000,201000] | Đạt |
| 12 | Ca đang mở chưa hiện con số nào | [] | [] | Đạt |
| 13 | Đóng ca đếm 640.000: phải có 646.000, thiếu 6.000 | [646000,-6000] | [646000,-6000] | Đạt |
| 14 | Thu ngân, phục vụ, thủ kho mở báo cáo | [403,403,403,403,403,403] | [403,403,403,403,403,403] | Đạt |
| 15 | Chủ quán khác mở báo cáo của quán này | 404 | 404 | Đạt |
| 16 | Chủ quán xem được | 200 | 200 | Đạt |
| 17 | Xem 94 ngày một lần | 409 BAD_PERIOD | 409 BAD_PERIOD | Đạt |

17/17 đạt.

## Trình duyệt
`e2e/reports.spec.ts`, máy tính và điện thoại, đạt: số tổng đúng; lọc món chưa ai gọi; tệp tải về đúng tên và nội dung; ca chỉ hiện sau khi đóng; bấm cột ngày thì sang đúng ngày; chọn một ngày bằng lịch; thu ngân gọi thẳng địa chỉ thì bị từ chối.

Test tự động: `SalesReportIT` (8 test), gồm quán khác, thiếu quyền, đơn sau nửa đêm, món đổi tên, kỳ chưa hết và số câu lệnh khi nhiều đơn.

## Tốc độ
Đo câu truy vấn trên máy dev với 92 ngày, 300 đơn mỗi ngày (27.600 đơn, 138.000 dòng món): câu tính tổng 0,66 giây, câu theo món 0,21 giây. Đây là mức nặng nhất API cho phép; 7 ngày thì nhẹ hơn nhiều. Chưa đo trên máy chủ thật.

## Chưa có, chưa thử
- Gộp nhiều cửa hàng; doanh thu theo kênh online. Lãi gộp: [phần 15](15-nhap-hang-lai-gop.md).
- Tự gửi báo cáo mỗi sáng.
- Mở tệp CSV bằng Excel trên Windows.

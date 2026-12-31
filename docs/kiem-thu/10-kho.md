# Phần 10: Kho: xuất, nhập, kiểm kê, định lượng

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [INV-1](../specs/INV-1-xuat-nhap-ton.md) · **Kết luận: đạt đủ 17 tiêu chí, chưa có người review mã nguồn (mức Đỏ)**

## Quy trình đã thử
Nhập hàng → khai định lượng → gọi món, máy tự trừ → hủy món chưa nấu và đã nấu → bán vượt tồn → thủ kho xuất hàng hỏng, hai người duyệt cùng lúc → kiểm kê hai lần chồng nhau, bán thêm trong lúc chờ → xem thẻ kho và bảng trong ngày.

## Số tính tay, thịt bò

| Việc | Thay đổi | Còn (g) |
|---|---:|---:|
| Nhập 5 kg | +5.000 | 5.000 |
| Bán 3 phở × 100 g | −300 | 4.700 |
| Đổi định lượng thành 120 g rồi hủy 1 phở chưa nấu: vẫn trả 100 g | +100 | 4.800 |
| Hủy 1 phở đã nấu: không trả, chuyển thành hao hụt | 0 | 4.800 |
| Xuất hỏng 400 g, đã duyệt | −400 | 4.400 |
| Đếm được 4.300 g khi sổ 4.400; bán thêm 1 phở trong lúc chờ | −100 | 4.300 |
| Duyệt kiểm kê, chỉ cộng phần lệch | −100 | **4.200** |

Trong ngày: nhập 5.000, bán 200, hủy hỏng 100 + 400 = 500, lệch kiểm kê −100. 5.000 − 200 − 500 − 100 = 4.200.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/9-kho.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Thủ kho nhập 5 kg bò: có hiệu lực ngay | APPROVED | APPROVED | Đạt |
| 2 | Gửi lại phiếu do mạng: vẫn 5.000 g | 5000 | 5000 | Đạt |
| 3 | Cùng mã phiếu, khác số lượng | 409 DOCUMENT_REUSED | 409 DOCUMENT_REUSED | Đạt |
| 4 | Bếp lập phiếu nhập | 403 | 403 | Đạt |
| 5 | Gửi bếp 3 phở × 100 g (gửi đúp): bò còn | 4700 | 4700 | Đạt |
| 6 | 1 trà sữa lớn 100 + 50 ml: sữa còn | 1850 | 1850 | Đạt |
| 7 | Hủy 1 phở chưa nấu, sau khi đổi định lượng: trả đúng 100 g | 4800 | 4800 | Đạt |
| 8 | Hủy 1 phở đã nấu: không trả lại | 4800 | 4800 | Đạt |
| 9 | Bán 2 bia khi sổ đang 0: vẫn bán, tồn âm | -2 | -2 | Đạt |
| 10 | Thủ kho xuất 400 g hỏng | PENDING | PENDING | Đạt |
| 11 | Chưa duyệt thì tồn chưa đổi | 4800 | 4800 | Đạt |
| 12 | Thủ kho tự duyệt | 403 | 403 | Đạt |
| 13 | Quản lý và chủ quán duyệt cùng lúc | [204,204] | [204,204] | Đạt |
| 14 | Chỉ trừ một lần | 4400 | 4400 | Đạt |
| 15 | Quản lý duyệt phiếu của mình | 409 OWN_REQUEST | 409 OWN_REQUEST | Đạt |
| 16 | Chủ quán từ chối: không trừ | 4400 | 4400 | Đạt |
| 17 | Xuất không ghi lý do | 400 | 400 | Đạt |
| 18 | Thủ kho không thấy số tồn | [null,null,null] | [null,null,null] | Đạt |
| 19 | Thủ kho mở thẻ kho | 403 | 403 | Đạt |
| 20 | Thủ kho không thấy số sổ trong phiếu đếm | null | null | Đạt |
| 21 | Người duyệt thấy sổ 4.400, đếm 4.300 | [4400,4300] | [4400,4300] | Đạt |
| 22 | Bán thêm 1 phở trong lúc chờ rồi mới duyệt | 4200 | 4200 | Đạt |
| 23 | Duyệt phiếu đếm trùng | 409 COUNT_OUTDATED | 409 COUNT_OUTDATED | Đạt |
| 24 | Dưới mức nhắc 4.300 g | LOW | LOW | Đạt |
| 25 | Thẻ kho: tồn sau dòng mới nhất | 4200 | 4200 | Đạt |
| 26 | Bảng ngày: nhập / bán / hủy hỏng / kiểm kê | [5000,200,500,-100] | [5000,200,500,-100] | Đạt |
| 27 | Database: tổng sổ kho bằng tồn | 4200/4200 | 4200/4200 | Đạt |
| 28 | Phục vụ mở kho | 403 | 403 | Đạt |
| 29 | Bếp gửi phiếu hỏng kèm ảnh | PENDING | PENDING | Đạt |
| 30 | Bếp, quản lý / thủ kho, phục vụ xem ảnh | [200,200,404,403] | [200,200,404,403] | Đạt |
| 31 | Xem ảnh đó qua đường công khai | 404 | 404 | Đạt |
| 32 | Dùng lại ảnh cho phiếu khác | 409 PHOTO_REUSED | 409 PHOTO_REUSED | Đạt |
| 33 | Phục vụ tải ảnh hàng hỏng | 403 | 403 | Đạt |

33/33 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Test tự động (`StockIT`) | Kết quả |
|---|---|---|
| AC1 Trừ theo định lượng, gửi lại không trừ hai lần | `sendingToTheKitchen…` | Đạt |
| AC2, AC3 Hủy món chưa nấu, đã nấu | `cancellingUncooked…`, `cancellingCooked…` | Đạt |
| AC4 Hết sổ vẫn bán được | `guestsOrderingMore…` | Đạt |
| AC5, AC6 Chờ duyệt, có hiệu lực ngay, gửi lại | `issuesWaitForSomeoneElse`, `theOwnersIssue…` | Đạt |
| AC7 Người đếm không thấy số | `peopleWhoCount…` | Đạt |
| AC8, AC9 Bán trong lúc chờ, hai phiếu chồng nhau | `salesWhileACount…`, `twoCounts…` | Đạt |
| AC10 45 bước ngẫu nhiên, tồn bằng tổng sổ | `balanceAlwaysEquals…` | Đạt |
| AC11 Hai bàn gọi cùng lúc | `twoTablesOrdering…` | Đạt |
| AC12 Không sửa sổ, cách ly, quyền | `theLedgerCannot…`, `othersCannotReach…` | Đạt |
| AC13 Số câu lệnh không tăng theo dòng | `listsDoNotQuery…` | Đạt |
| AC14 Nhập sai bị từ chối | `badInputIsRefused` | Đạt |
| AC15–AC17 Ảnh hàng hỏng: ai xem được, không dùng lại ảnh, không công khai | `StockPhotoIT` | Đạt |

Trình duyệt (`e2e/stock.spec.ts`), máy tính và điện thoại: cả vòng định lượng → bán → xuất → duyệt, thủ kho không thấy số, hai người sửa cùng định lượng. Đạt.

## Chưa có, chưa thử
- So hao hụt theo từng người (F-12): đã có, xem [phần 21](21-hao-hut-theo-nguoi.md). Ảnh hàng hỏng đã có, nhưng máy không biết ảnh có đúng món hay không; người duyệt phải nhìn. Hao hụt theo nguyên liệu đã có cảnh báo ([phần 6](6-canh-bao-bao-tin.md)).
- Thủ kho có thể tự đoán tồn từ các phiếu mình lập và số món bán; phần mềm chỉ không đưa số ra.
- Đếm thật ở quán, và đo xem khai định lượng cho cả thực đơn mất bao lâu.
- Lô và hạn dùng, chuyển kho. Giá vốn, nhà cung cấp: [phần 15](15-nhap-hang-lai-gop.md).

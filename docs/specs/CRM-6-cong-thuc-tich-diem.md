# CRM-6: Quản lý công thức tích điểm

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (tiền, hoàn tiền, migration) · **Người duyệt:** chủ dự án

## Vấn đề
Chủ quán bật được tích điểm ([CRM-2](CRM-2-diem-hang-voucher.md)) nhưng công thức chỉ có một kiểu: mỗi hạng một số phần trăm tròn, tính trên cả bill. Vì vậy:

- Hàng lãi mỏng (thuốc lá, sữa, thẻ cào) vẫn tích như hàng lãi dày. Quán hoặc lỗ, hoặc phải hạ mức của mọi thứ.
- Không làm được "thứ Ba nhân đôi điểm" hay "tuần khai trương nhân ba".
- Không đặt được mức lẻ như 0,5% hay 1,5%.
- Không có mức mua tối thiểu, không có trần điểm cho một bill, không giới hạn được phần bill trả bằng điểm.
- Đổi luật xong mới biết khách được bao nhiêu, vì không có chỗ thử.
- Phiếu sửa luật luôn ghi "365 ngày", dù số ngày xét hạng đã đổi được ở Thiết lập ([TEN-9](TEN-9-cau-hinh.md)).

## Phạm vi
**Làm:** mức tích lẻ tới 0,1%; mức riêng hoặc không tích cho món, nhóm món; đợt nhân điểm theo ngày, thứ, giờ, cửa hàng; mức mua tối thiểu và trần điểm mỗi bill; giới hạn khi dùng điểm; thử công thức trước khi lưu; xem công thức đã dùng cho từng bill.

**Không làm:** đổi giá trị 1 điểm (xem câu hỏi mở 1) · tặng điểm sinh nhật, giới thiệu bạn (cần thêm dữ liệu cá nhân và kênh nhắn tin) · đổi điểm lấy quà · công thức gõ tay kiểu bảng tính · mức riêng theo từng khách.

## Quy tắc
### Tính điểm
1. **1 điểm = 1 đồng** như cũ. Điểm tính một lần, lúc bill đóng hoàn tất, theo công thức đang có hiệu lực lúc đó. Bill đã đóng không tính lại khi đổi công thức.
2. Mỗi dòng món có **tiền thực trả**: tiền món sau mọi khoản giảm được chia cho dòng đó, như cách chia ở [CRM-5](CRM-5-voucher-theo-mon-va-kenh.md) quy tắc 6. Món tặng là 0 đồng. Phí dịch vụ, phụ thu, tiền giờ, phí giao không tích.
3. **Mức của dòng:** món có mức riêng thì lấy mức riêng; không có thì lấy mức riêng của nhóm; không có nữa thì lấy mức theo hạng của khách. Mức riêng áp cho **mọi hạng** như nhau. Mức 0% là không tích.
4. **Đợt nhân điểm** nhân mức của dòng lên 1,5, 2, 3 hoặc 5 lần. Nhiều đợt cùng lúc thì lấy **đợt nhân cao nhất**, không cộng, không nhân chồng. Dòng mức 0% vẫn là 0.
5. Đợt nhân xét theo giờ máy chủ lúc bill **đóng**. Khung qua đêm thuộc ngày bắt đầu, như [CRM-4](CRM-4-voucher-co-dieu-kien.md) quy tắc 3.
6. **Điểm của bill** = tổng (tiền thực trả × mức × hệ số nhân) của các dòng, làm tròn xuống **một lần** ở tổng.
7. **Mức mua tối thiểu** xét trên tổng tiền thực trả của món. Chưa đủ thì bill không tích điểm nào, nhưng vẫn tính vào tiền mua để xét hạng.
8. **Trần mỗi bill** áp sau cùng. Để trống là không có trần.
9. Sau khi nhân, mức của một dòng không bao giờ quá **30%**. Đây là hàng rào chống gõ nhầm, chủ quán không đổi được.

### Dùng điểm
10. Thêm hai giới hạn: dùng **ít nhất** bao nhiêu điểm một lần, và điểm trả được **nhiều nhất bao nhiêu phần trăm** tiền món của bill. Mặc định 1.000 điểm và 100%, giống hiện nay.
11. Giới hạn xét lúc bấm dùng. Sau đó bill bớt món thì phần điểm vượt mức tự trả lại khách lúc đóng bill.

### Trả hàng, hoàn tiền
12. Có hàng về: thu lại **đúng số điểm của hàng đó**. Máy tính lại điểm của phần khách còn giữ, bằng mức và hệ số **đã chụp lúc đóng bill**, rồi thu phần chênh. Phần còn giữ mà dưới mức mua tối thiểu thì thu hết điểm của bill.
13. Hoàn tiền mà không có hàng về: thu lại theo tỷ lệ tiền hoàn, như hiện nay.
14. Tổng điểm thu lại không bao giờ quá số điểm bill đã tích.

### Đổi công thức
15. Chỉ chủ quán đổi. Đổi là đổi **cả bộ** trong một lần lưu; hai người cùng sửa thì người lưu sau bị báo.
16. Công thức có hiệu lực ngay khi lưu. Đợt nhân có ngày bắt đầu và **bắt buộc có ngày kết thúc**, dài nhất 92 ngày, để không quên tắt.
17. Mỗi lần đổi ghi nhật ký cả bộ trước và sau. Chủ quán xem ở màn Nhật ký ([RSK-4](RSK-4-xem-nhat-ky.md)).
18. Điểm đã tích hợp lệ không bị thu lại vì đổi công thức.

## Luồng chính
1. **Ưu đãi → Tích điểm** thành một trang có bốn phần: **Hạng khách**, **Mức riêng theo món**, **Đợt nhân điểm**, **Giới hạn**. Mỗi phần cho thấy luật đang chạy bằng số, bấm vào để sửa.
2. Cạnh mức phần trăm luôn có ví dụ do máy tính: "Mua 100.000 ₫ được 1.500 điểm".
3. **Thử công thức:** chọn hạng, vài món, số lượng, ngày giờ → máy chủ trả số điểm từng dòng và lý do (hạng Bạc 3%, nhóm Thuốc lá 0%, nhân 2 thứ Ba, chạm trần). Thử được cả công thức **đang sửa mà chưa lưu**.
4. Lưu: hộp hỏi lại nêu mức cao nhất một bill có thể được, ví dụ "Cao nhất 10% tiền món, không có trần".
5. Thu ngân gắn khách vào bill: thấy "Bill này được khoảng 4.500 điểm". Con số này do máy chủ tính.
6. Mở một dòng tích trong sổ điểm của khách: thấy từng món được bao nhiêu và vì sao.

## Quyền
| | Chủ quán | Quản lý | Thu ngân |
|---|:-:|:-:|:-:|
| Đổi công thức, tạo và dừng đợt nhân điểm | ✓ | | |
| Xem công thức, thử công thức | ✓ | ✓ | |
| Thấy số điểm dự kiến của bill | ✓ | ✓ | ✓ |

## Tiêu chí chấp nhận
- AC1. Quán đang tích điểm nâng lên bản mới, không sửa gì → cùng một dãy bill cho **đúng số điểm như trước**.
- AC2. Hạng 1,5%, bill 33.333 → 499 điểm.
- AC3. Hạng 3%, nhóm Thuốc lá 0%, bill 100.000 phở và 200.000 thuốc lá → 3.000 điểm.
- AC4. Nhóm Đồ uống 5%, riêng Bia 1% → bia tính 1%, món khác trong nhóm 5%. Món thêm vào nhóm sau này cũng 5%.
- AC5. Hai đợt nhân 2 và nhân 3 chồng giờ → nhân 3. Món 0% → vẫn 0.
- AC6. Đợt thứ Ba 22:00–02:00 → bill đóng 01:00 thứ Tư được nhân; 02:00 thì không.
- AC7. Tối thiểu 50.000: bill 49.999 → 0 điểm, tiền mua xét hạng vẫn tăng 49.999.
- AC8. Trần 10.000 điểm, công thức ra 15.000 → 10.000.
- AC9. Bill có voucher chỉ giảm món A và dùng thêm điểm → tiền thực trả từng dòng cộng lại đúng bằng tiền món khách đã trả.
- AC10. Bill gồm món 10% và món 0%. Trả món 10% → thu lại hết điểm. Trả món 0% → không thu điểm nào.
- AC11. Trả hàng sau khi công thức đã đổi → thu theo mức lúc đóng bill.
- AC12. Bill chạm trần, trả một phần → số điểm còn lại bằng công thức áp cho phần còn giữ, không quá trần.
- AC13. Dùng điểm quá phần trăm cho phép → 409 `POINTS_TOO_MANY`; dưới mức ít nhất → 409 `POINTS_TOO_FEW`. Bill và điểm không đổi.
- AC14. Mức sau khi nhân vượt 30% → 400, nêu rõ dòng nào. Đợt không có ngày kết thúc, dài quá 92 ngày → 400.
- AC15. Quản lý, thu ngân đổi công thức → 403. Món, nhóm, cửa hàng của quán khác → 404.
- AC16. Hai người cùng lưu → một người nhận `EDIT_CONFLICT`. Gửi trùng → một dòng nhật ký.
- AC17. Thử công thức cho **đúng số điểm** mà bill thật cùng nội dung sẽ được, với dữ liệu ngẫu nhiên. Thử không ghi gì vào database.
- AC18. Dữ liệu ngẫu nhiên (món, giảm giá, đợt nhân, trả hàng nhiều lần): điểm còn lại không âm, tổng thu lại không quá tổng đã tích, trả hết hàng thì điểm của bill về 0.
- AC19. Role ứng dụng không sửa, không xóa được phần chụp mức của bill.

## Ca lỗi
- **Món bị xóa khỏi thực đơn hay chuyển nhóm:** bill dùng nhóm của món lúc đóng; bill cũ giữ mức đã chụp.
- **Đang sửa công thức thì mất mạng:** phiếu giữ nguyên thứ đang gõ.
- **Đợt nhân hết hạn khi bill còn mở:** tính theo lúc đóng, và số dự kiến trên bill tự đổi theo. Thu ngân không hứa trước con số cho khách.
- **Bản cũ của trang gửi công thức thiếu phần mới:** từ chối và báo tải lại trang, không âm thầm xóa mức riêng.

## Lạm dụng
- **Thu ngân giữ bill lại chờ giờ nhân điểm cho người quen:** cảnh báo tích điểm quá dày của CRM-2 vẫn chạy; điểm có trần nếu quán đặt. Giờ mở và giờ đóng bill đều đã ghi. Chấp nhận phần còn lại.
- **Mua món nhân điểm rồi trả lại, giữ điểm (F-25):** quy tắc 12, 14.
- **Mua thêm món 0% cho đủ mức tối thiểu rồi trả lại:** quy tắc 12, thu hết điểm khi phần còn giữ dưới mức.
- **Chủ quán gõ nhầm 50%:** quy tắc 9, hộp hỏi lại ở bước 4.
- **Quản lý tự nhân điểm cho mình:** không đổi được công thức.
- **Khách, đại lý, quán khác:** không có đường vào; bảng mới có RLS, khóa ngoại ghép.

## Dữ liệu và API
Migration mới, chỉ thêm:
- `loyalty_program`: mức mua tối thiểu, trần mỗi bill, mức dùng ít nhất, phần trăm dùng nhiều nhất. Mức hạng chuyển sang **phần nghìn** để có 0,1%; giá trị cũ nhân 10.
- `loyalty_rate`: món **hoặc** nhóm, mức phần nghìn.
- `loyalty_boost` và `loyalty_boost_store`: hệ số, ngày, thứ, khung giờ, cửa hàng.
- `point_entry_line` (chỉ ghi thêm): món, tiền thực trả, mức, hệ số của từng dòng lúc đóng bill. Bill cũ không có phần này thì trả hàng tính như trước.

`promotion` không đọc bảng của `ordering`: hai sự kiện `OrderClosed`, `OrderRefunded` mang thêm tiền thực trả **theo món**, dùng lại hàm chia đang tính tiền hoàn. Mức theo nhóm hỏi `catalog`. Công thức là một hàm thuần, dùng chung cho đóng bill, số dự kiến và thử công thức.

- `GET, PUT /loyalty/program`: thêm các phần mới, có `version`.
- `POST /loyalty/program/trial`: công thức và bill giả → điểm từng dòng, lý do, tổng. Không ghi.
- `GET /stores/{s}/orders/{o}/member`: thêm số điểm dự kiến.

## Dữ liệu cá nhân và pháp lý
Không thu thập thêm dữ liệu. Lịch sử món đã mua của khách nay đọc được qua sổ điểm, nên chỉ hiện cho người đang xem được đơn. Tích điểm, nhân điểm có phải thông báo hay đăng ký khuyến mại không: **chưa xác minh**, hỏi luật sư cùng CRM-2.

## Phát hành
Không cần cờ: công thức mặc định bằng đúng công thức cũ (AC1). Lùi bản: phải xóa hết mức riêng và đợt nhân trước, vì bản cũ sẽ tích theo hạng cho mọi món. Theo dõi: tổng điểm phát ra trên doanh thu mỗi ngày, so với tuần trước khi nâng cấp.

## Khác với bản duyệt
- **Thử công thức nhận số tiền của từng món**, không nhận số lượng: gõ được cả bill đã giảm giá. Chọn món thì điền sẵn giá bán.
- **Mỗi lần lưu là một bản công thức mới**, bản cũ giữ nguyên trong database. Bill đang đóng cùng lúc chủ quán bấm lưu luôn dùng trọn một bản, không lẫn hai bản.
- API nhận mức bằng **phần nghìn** (`permille`), không nhận phần trăm. Trang cũ còn mở gửi thiếu phần mới thì bị từ chối.

## Câu hỏi còn mở
1. Có cần đổi giá trị của điểm, ví dụ "10.000 ₫ được 1 điểm, 1 điểm đổi 100 ₫" không? **Giả định: không.** Khách đang giữ điểm theo giá trị cũ, nên đổi là đụng vào nghĩa vụ đã có. Nếu cần, nên chốt trước khi làm vì ảnh hưởng cả sổ điểm.
2. Mức riêng của món áp như nhau cho mọi hạng là giả định, để công thức còn giải thích được bằng một câu.
3. Trần 30% và 92 ngày là ước đoán, chỉnh sau khi hỏi quán thật.

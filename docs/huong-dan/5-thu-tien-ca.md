# 5. Mở ca, thu tiền, hoàn tiền, đóng ca

## Quy trình

| Bước | Ai làm |
|---|---|
| Đếm tiền trong ngăn, mở ca | Thu ngân |
| Giảm giá, tặng hàng (nếu có), trước khi thu | Thu ngân xin, quản lý hoặc chủ cửa hàng duyệt |
| Thu tiền mặt | Người đang giữ ca |
| Xin hoàn tiền | Người đang giữ ca |
| Duyệt hoàn tiền, thu khác, chi khác, nộp két | Quản lý hoặc chủ cửa hàng, không phải người xin. Khoản chi nhỏ trong mức đã cho thì khỏi duyệt |
| Đếm tiền, đóng ca | Thu ngân |
| Xem ca lệch | Quản lý, chủ cửa hàng |

**Quy tắc**
- Tiền phải có = đầu ca + bán hàng + khách trả nợ + thu khác − chi khác − hoàn tiền − nộp két.
- Số phải có chỉ hiện **sau khi** gửi số đếm, và số đếm không sửa được. Nhờ vậy số đếm là số thật.
- Không sửa, không xóa lần thu. Thu sai thì hoàn rồi thu lại.
- Giảm giá phải làm **trước khi thu tiền**, tốt nhất là trước khi in tạm tính. Không dùng hủy hàng để tặng.
- **Chỉ thu được tiền mặt**, hoặc [ghi nợ cho khách quen](15-khach-no.md). Chuyển khoản chưa ghi được; đừng ghi chuyển khoản thành tiền mặt vì ca sẽ lệch.

## 1. Mở ca
Vào **Tiền và ca → Mở ca**. Cửa hàng mới thì chủ cửa hàng hoặc quản lý bấm **Thêm ngăn tiền** trước.

![Mở ca](anh/5-1-mo-ca.png)

1. Đếm tiền đang có trong ngăn rồi nhập.
2. Bấm **Mở ca**. Từ lúc này bạn chịu trách nhiệm ngăn tiền.

## 2. Thu tiền
Mở đơn, bấm **Thu**. Bán ở **Quầy** thì ô thu tiền nằm sẵn cạnh giỏ hàng ([bài 12](12-ban-le.md#4-bán-ở-quầy)). Ô **Khách trả bằng** để sẵn **Tiền mặt**.

![Thu tiền mặt](anh/5-2-thu-tien.png)

1. Nhập số tiền khách đưa, hoặc bấm nút có sẵn.
2. Đọc số tiền thối.
3. Cầm tiền rồi mới bấm **Đã nhận**.

Nhiều người trả chung một bill thì sửa **Số tiền thu** và thu từng phần. Thu đủ thì đơn tự giao và đóng; đơn giao tận nơi và hàng phải ghi serial thì chờ bạn bấm giao.

## 3. Hoàn tiền
Dùng khi thu nhầm, hoặc bớt tiền mà khách không trả hàng. Khách có trả hàng thì làm theo [bài 13](13-doi-tra-hang.md).

Mở đơn đã thu, bấm **Hoàn tiền** ở lần thu đó.

![Xin hoàn tiền](anh/5-3-xin-hoan-tien.png)

1. Nhập số tiền hoàn.
2. Ghi lý do rõ ràng.
3. Bấm **Xin hoàn**. **Chưa đưa tiền cho khách** tới khi được duyệt.

![Duyệt hoàn tiền](anh/5-4-duyet-hoan-tien.png)

Quản lý hoặc chủ cửa hàng vào **Cần duyệt**, xem lý do, rồi bấm **Duyệt** (1) hoặc **Từ chối**. Duyệt trước khi người xin đóng ca, vì tiền lấy từ ngăn của ca đó.

## 4. Tiền vào ra ngoài bán hàng

![Ca đang mở](anh/5-5-dang-giu-ca.png)

1. Mua túi, trả tiền ship: ghi **Chi khác** ngay lúc lấy tiền. Bên trái là **Thu khác**, bên phải là **Nộp két** khi chuyển bớt tiền ra khỏi ngăn. Khoản nào cũng cần quản lý duyệt, trừ khoản chi nhỏ trong mức chủ cửa hàng đã cho ([bài 23](23-thiet-lap.md#8-giao-quyền-cho-nhân-viên)).
2. Hết ca thì bấm **Đóng ca**.

## 5. Đếm tiền, đóng ca

![Đếm tiền](anh/5-6-dem-tien.png)

1. Đếm hết tiền trong ngăn rồi nhập.
2. Kiểm tra lại lần cuối, bấm **Đã đếm, đóng ca**.

![Kết quả ca](anh/5-7-ket-qua-ca.png)

Nhãn (1) cho biết ca khớp, thiếu hay thừa, cạnh đó là số phải có và số đếm được. Bấm **Xem cách tính** để thấy từng khoản. Ví dụ: 500.000 + 150.000 − 50.000 = 600.000đ phải có, đếm được 595.000đ, thiếu 5.000đ.

## 6. Chủ cửa hàng, quản lý xem trong ngày

![Trong ngày](anh/5-8-trong-ngay.png)

Xem các việc cần xử lý trên cùng (1) trước: bấm vào từng việc để tới đúng chỗ xử lý. **Bán được** chỉ tính đơn đã đóng; đơn còn mở thì báo ở dòng "đơn chưa xong". Bấm mũi tên hai bên ngày để xem ngày khác, hoặc bấm vào ngày để mở lịch. Khi đã có đơn xong, **Bán theo giờ** cho thấy giờ nào đông; giờ cao nhất tô đậm, vạch ngang là cùng thứ tuần trước. Cạnh số đơn có mức hơn, kém tuần trước; đang trong ngày thì chỉ so các giờ đã qua. Tìm lại một đơn thì vào [Đơn hàng](9-don-hang-mang-di.md#4-xem-lại-đơn-các-ngày).

## 7. Giảm giá, tặng hàng
Mở đơn, bấm **…** cạnh **In tạm tính**, chọn **Giảm giá**.

![Hộp giảm giá](anh/5-9-giam-gia.png)

1. Chọn cách giảm: theo phần trăm, theo số tiền, hoặc tặng hàng. Tặng hàng thì chọn hàng và số phần.
2. Chọn mức có sẵn hoặc tự nhập.
3. Chọn lý do.
4. Bấm nút dưới cùng, chữ trên nút là việc sắp làm.

Trong mức cho phép thì bill giảm ngay. Quá mức, hoặc đã in tạm tính, thì khoản giảm nằm chờ:

![Khoản giảm đang chờ duyệt](anh/5-10-cho-duyet-giam.png)

1. Nhãn **Chờ duyệt**: tổng tiền **chưa đổi**. Đợi duyệt rồi mới thu.
2. Đổi ý thì bấm ✕ để bỏ. Khoản đã trừ cũng bỏ được, bill tăng lại.

Quản lý hoặc chủ cửa hàng vào **Cần duyệt**:

![Duyệt giảm giá](anh/5-11-duyet-giam-gia.png)

Xem số tiền giảm, số còn phải trả và người xin, rồi bấm **Cho giảm** (1) hoặc **Không giảm**.

**Đặt mức cho phép.** Chủ cửa hàng vào **Thiết lập**, phần **Tiền và ngày bán**, bấm **Mức giảm giá**:

![Mức giảm giá của chi nhánh](anh/5-12-muc-giam-gia.png)

1. Mức thu ngân tự giảm. Mặc định 0%: lúc nào cũng phải xin.
2. Mức quản lý tự giảm và duyệt được. Mặc định 20%. Quá mức này chỉ chủ cửa hàng duyệt.
3. Bấm **Lưu mức giảm**.

Mức tính trên **tổng** các khoản giảm và mặt hàng tặng của một đơn, nên chia nhỏ ra không vượt được. Phần trăm giảm tự tính lại khi khách mua thêm. Cuối ngày xem ô **Giảm giá** ở **Trong ngày**.

## 8. Làm tròn tiền mặt
Bill 141.750đ thì không ai thối được 250đ. Đặt mức làm tròn để máy tự bớt phần lẻ, ca không còn lệch lặt vặt. Chỉ chủ cửa hàng đặt, ban đầu đang tắt. Vào **Thiết lập**, phần **Tiền và ngày bán**, bấm **Làm tròn tiền mặt**:

![Đặt mức làm tròn](anh/5-15-lam-tron.png)

1. Chọn bớt phần lẻ dưới 500đ hoặc dưới 1.000đ.
2. Bấm **Lưu mức làm tròn**. Lần thu sau dùng ngay.

| Bill 141.750đ | Khách trả |
|---|---|
| Không làm tròn | 141.750đ |
| Dưới 500đ | 141.500đ |
| Dưới 1.000đ | 141.000đ |

- Máy chỉ bớt, **không bao giờ thu thêm** của khách.
- Khách chia nhau trả thì chỉ người trả cuối cùng được bớt lẻ.
- Tổng bill và doanh số giữ nguyên 141.750đ. Số đã bớt xem ở kết quả ca, mục **Xem cách tính**.
- Hoàn hết bill thì đưa khách đúng số đã nhận, không đưa thêm phần đã bớt.

## Hay gặp

| Chuyện | Làm gì |
|---|---|
| Không thu được tiền | Bạn chưa mở ca của mình ở chi nhánh này |
| Khách đã trả tiền rồi mới xin giảm | Hoàn tiền cho khách trước, được duyệt rồi mới giảm |
| Đơn không tự đóng vì còn khoản giảm chờ | Nhờ người duyệt, hoặc bấm ✕ bỏ khoản đó |
| Báo đơn đã đủ tiền | Người khác vừa thu. Không thu thêm của khách |
| Báo bill hoặc mức làm tròn vừa đổi | Đóng hộp thu tiền, mở lại rồi báo khách số mới |
| Mất mạng lúc bấm thu | Bấm lại. Hệ thống không thu hai lần |
| Muốn hủy hàng đã trả tiền | Hoàn tiền trước, được duyệt rồi mới hủy hàng |
| Thu ngân về mà quên đóng ca | Quản lý vào **Trong ngày**, đếm tiền và đóng ca giúp. Việc này được ghi lại |

*Đặc tả: [PAY-1](../specs/PAY-1-thu-tien-mat-va-ca.md) · [ORD-7](../specs/ORD-7-giam-gia-mon-tang.md) · [PAY-8](../specs/PAY-8-lam-tron-tien-mat.md) · [Kết quả kiểm thử](../kiem-thu/5-thu-tien-ca-hoan-tien.md), [giảm giá](../kiem-thu/8-giam-gia-mon-tang.md), [làm tròn](../kiem-thu/32-lam-tron-tien-mat.md)*

# TEN-17: Chép cấu hình giữa cửa hàng

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (đổi mức tiền của nhiều cửa hàng, migration) · **Người duyệt:** chủ dự án

## Vấn đề
Mở chi nhánh thứ hai, chủ quán phải đặt lại từng thứ theo cửa hàng: mức riêng, phí dịch vụ, mức giảm giá, làm tròn, mẫu in, trang đặt hàng, bàn. Quên một thứ thì tới lúc bán mới biết.

## Phạm vi
Làm: chọn một cửa hàng làm mẫu, chọn phần cần chép, chọn một hay nhiều cửa hàng nhận trong **cùng quán**, xem chỗ khác nhau, rồi áp.

Không làm: chép sang quán khác hay giữa các tenant; giữ hai cửa hàng tự đồng bộ về sau; chép giá riêng, món hết, nhân viên, ngăn tiền, địa chỉ, số điện thoại, dòng cuối phiếu, kho; tự chép khi tạo cửa hàng.

**Làm sau [TEN-18](TEN-18-lich-su-cau-hinh.md)**, vì dùng chung `ConfigPart`, và chép nhầm thì trả về được.

## Quy tắc
1. Cả hai cửa hàng thuộc cùng quán. Chỉ chủ quán chép được.
2. Tối đa **10** cửa hàng nhận mỗi lần. Cửa hàng mẫu không được nằm trong số nhận.

| Phần | Chép gì | Không chép |
|---|---|---|
| Mức nghiệp vụ | Mọi mức riêng. Mẫu không đặt riêng thì nơi nhận cũng bỏ mức riêng, để hai nơi chạy giống nhau | Mức dùng chung cả quán, vốn đã giống nhau |
| Phí dịch vụ, mức tự giảm giá, làm tròn | Cả phần | |
| Mẫu in | Khổ giấy, dòng tắt, bố cục, từng loại phiếu | |
| Trang đặt hàng | Giờ, thời gian chuẩn bị, mức tối thiểu, khu vực, bậc phí, miễn phí giao | Công tắc nhận đơn, đường dẫn trang, **vị trí cửa hàng** |
| Bàn | Khu, tên, thứ tự, phụ thu, giá giờ | Mã QR, khách đang ngồi |

3. **Bàn chỉ chép vào cửa hàng chưa có bàn nào.** Đã có bàn thì phần này khóa lại và nói vì sao: trộn hai sơ đồ sẽ trùng tên và lẫn bàn đang có khách.
4. Cửa hàng nhận chưa có trang đặt hàng thì được tạo ở trạng thái **tắt nhận đơn**.
5. Phí theo km cần vị trí của cửa hàng nhận. Chưa đặt vị trí thì phần Trang đặt hàng bị khóa cho cửa hàng đó, kèm đường dẫn tới chỗ đặt.
6. Phải xem trước. Màn hình hiện từng cửa hàng nhận, từng phần, cũ → mới; phần nào đã giống thì ghi "Đã giống".
7. **Cùng được hoặc cùng không:** một phần của một cửa hàng hỏng thì không cửa hàng nào đổi.
8. Xem xong mà mẫu hoặc nơi nhận vừa bị đổi: từ chối, bắt xem lại.
9. Đi qua đường lưu của từng phần, nên mỗi thay đổi có nhật ký và một bản lịch sử loại "chép". Thêm một dòng `CONFIG_COPIED` nói từ đâu, tới đâu, phần nào.
10. Chỉ áp cho việc từ lúc chép. Bill đang mở giữ phí dịch vụ lúc mở bàn.
11. Trả về dùng Lịch sử, theo từng phần của từng cửa hàng. **Bàn không trả về được**; muốn bỏ thì ngừng dùng từng bàn.

## Luồng chính
1. Chủ quán tạo "Chi nhánh 2". Màn hình gợi ý **Chép thiết lập từ cửa hàng khác**; làm sau cũng được, ở menu "…" của Thiết lập.
2. Chọn mẫu "Chi nhánh 1", tích phần cần chép. Trang đặt hàng bị khóa vì chưa có vị trí; bỏ qua phần đó.
3. Xem trước: phí dịch vụ 0% → 5%, thu ngân giảm tối đa 0% → 10%, thêm 24 bàn.
4. Bấm **Chép sang 1 cửa hàng**. Kết quả nói đã đổi phần nào.

## Tiêu chí chấp nhận
- AC1. Chép đủ các phần → hai cửa hàng trả cùng giá trị ở mọi phần, trừ các thứ ghi "không chép".
- AC2. Mẫu không đặt riêng một mức mà nơi nhận có → nơi nhận bỏ mức riêng, dùng mức cả quán.
- AC3. Bàn: có mã mới, không có mã QR. Nơi nhận đã có bàn, kể cả bàn ngừng dùng → 409 `TABLES_EXIST`, không đổi gì.
- AC4. Trang đặt hàng của nơi nhận giữ nguyên công tắc nhận đơn, đường dẫn, vị trí. Chưa có thì được tạo và đang tắt.
- AC5. Phí theo km, nơi nhận chưa có vị trí → 409 `STORE_PLACE_MISSING`, không đổi gì.
- AC6. Chép cho 3 cửa hàng, cửa hàng thứ ba hỏng → cả ba giữ nguyên; không nhật ký, không lịch sử.
- AC7. Gửi lại cùng mã → không chép lần hai, kể cả khi mẫu đã đổi. Cùng mã nhưng nội dung khác → 409.
- AC8. Xem xong, mẫu hoặc nơi nhận bị đổi → 409 `CONFIG_CHANGED`. Hai người cùng chép vào một cửa hàng → chỉ một người được. Test ép chạy cùng lúc.
- AC9. Quản lý, vai trò khác → 403. Cửa hàng của tenant khác, dù là mẫu hay nơi nhận → 404. Hơn 10 nơi nhận, nơi nhận trùng mẫu, không chọn phần nào → 400.
- AC10. Mỗi thay đổi có nhật ký như sửa tay, cộng một dòng `CONFIG_COPIED`. Phần đã giống thì không thêm dòng.
- AC11. Chép xong trả một phần về bằng Lịch sử → phần đó như trước khi chép, phần khác giữ nguyên.
- AC12. Giá món, món hết, nhân viên, ngăn tiền, kho của nơi nhận không đổi.
- AC13. Bàn đang mở ở nơi nhận: bill giữ phí dịch vụ lúc mở bàn.

## Ca lỗi
- **Mất mạng:** bấm lại cùng mã, AC7.
- **Cửa hàng nhận đang đông khách:** vẫn chép được, theo quy tắc 10. Màn xem trước nhắc nên làm lúc vắng, vì bếp và phục vụ sẽ thấy màn hình đổi.
- **Thứ tự khóa:** nơi nhận theo mã tăng dần, trong mỗi nơi theo thứ tự phần cố định; nhật ký sau cùng.

## Lạm dụng
- **Quản lý chi nhánh muốn mức giảm giá cao như chi nhánh lớn:** không chép được; chỉ chủ quán.
- **Chép để nới kiểm soát hàng loạt:** xem trước hiện rõ từng mức giảm giá, chi vặt, cảnh báo; nhật ký ghi từng cửa hàng.
- **Mẫu in có số tài khoản của chi nhánh khác:** xem trước hiện nội dung chữ. Khi dòng chữ có số dài thì nhắc kiểm tra, vì khách có thể chuyển nhầm nơi.
- **Đại lý:** không gọi được. **Khách:** không có đường tới.
- **Tenant khác:** mã cửa hàng lạ trả 404 như không có; khóa ngoại ghép chặn ở database.

## Dữ liệu và API
- `V92`: `config_copy` (`tenant_id`, `id`, `from_store_id`, danh sách nơi nhận và phần, người, giờ), chỉ `SELECT` và `INSERT`, RLS ép buộc, khóa ngoại ghép.
- `POST /api/v1/config-copies/preview` trả chỗ khác nhau, phần bị khóa và **dấu** của mọi giá trị đã xem; không ghi gì.
- `PUT /api/v1/config-copies/{id}` gửi mẫu, nơi nhận, phần và dấu đó.
- `ConfigPart` của TEN-18 thêm phần Bàn (chỉ chép, không có lịch sử) và cách bỏ các trường không chép.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu khách hay nhân viên trong các phần được chép.

## Phát hành
Migration chỉ thêm bảng, lùi bản được. Theo dõi: thời gian từ lúc tạo cửa hàng tới đơn đầu tiên ở đó.

## Khác với bản duyệt
- Công tắc **nhận đặt trước** của nơi nhận cũng được giữ, như công tắc nhận đơn.
- Trang đặt hàng còn bị khóa khi nơi nhận sẽ không còn cách nào nhận hàng (`WEB_SHOP_NO_WAY`).
- Dùng lại mã của lần chép khác thì bị từ chối (`COPY_REUSED`).

## Câu hỏi còn mở
- Có chép **giá riêng** của cửa hàng không? Tạm: không. Giá riêng thường khác nhau có chủ ý, và chép nhầm là sai tiền ngay. Nếu cần thì làm riêng, có xem trước từng món.

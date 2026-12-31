# TEN-15: Trung tâm cấu hình

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Xanh (chỉ giao diện, không đổi API) · **Người duyệt:** chủ dự án

## Vấn đề
Thứ chỉnh được nằm ở sáu màn. Ô tìm ở Thiết lập chỉ tìm trong Thiết lập, nên gõ "phí giao", "mẫu in" hay "hạng khách" không ra gì. Chủ quán cũng không biết mình đã đổi những mức nào so với lúc đầu.

## Phạm vi
Làm: ô tìm ở Thiết lập và Tìm nhanh (⌘K) ra **mọi** thứ chỉnh được, mở thẳng đúng chỗ; lọc các mức đã khác mặc định.

Không làm: dời thiết lập từ màn khác về đây; trang mới hay mục menu mới; tìm bằng máy chủ; gộp nhiều màn vào một nút lưu.

## Quy tắc
1. **Không thêm trang.** Trung tâm cấu hình chính là màn Thiết lập đang có. Mỗi thứ vẫn chỉ sửa ở một nơi.
2. Kết quả tìm chia hai nhóm: mức nằm trong Thiết lập (sửa ngay tại chỗ như bây giờ), rồi **Ở màn khác** (bấm là mở).
3. Danh mục "Ở màn khác" viết sẵn trong mã. Mỗi dòng có tên, từ hay gọi, màn đích, việc cần có quyền và phần đang dùng.
4. Người không vào được màn đích thì không thấy dòng đó. Phần cửa hàng đang tắt cũng không hiện.
5. Tìm không cần dấu, theo tên và cả từ hay gọi: "ship" ra Phí giao, "bill" ra Mẫu in.
6. Tìm nhanh chỉ hiện nhóm **Thiết lập** khi đã gõ từ 2 chữ cái, để lúc mới mở không dài thêm.
7. **Đã chỉnh** là một chip lọc kèm số đếm. Nó gồm mức có giá trị riêng khác mặc định theo ngành, xét theo phạm vi đang chọn (cả quán hay một cửa hàng).
8. Chữ theo ngành qua `say()`. Danh mục không nêu số liệu.

## Danh mục ban đầu
| Tìm | Mở |
|---|---|
| Hạng khách, mức riêng, đợt nhân điểm, giới hạn điểm | Ưu đãi › Tích điểm, đúng phần |
| Voucher · Giá theo lịch · Giá theo nhóm | Ưu đãi, đúng tab |
| Giờ nhận đơn, khu vực giao, phí giao, miễn phí giao, khách tự đặt bàn | Đơn web, mở sẵn phiếu cài đặt |
| Mẫu in, khổ giấy, bố cục | Phiếu in › Mẫu in |
| Bàn, khu, phụ thu, giá giờ | Bàn › Sắp xếp |
| Vai trò riêng, quyền từng việc | Nhân viên › Phân quyền |
| Logo, địa chỉ, dòng cuối phiếu, ngành hàng, người liên hệ, tập huấn, cho đại lý xem | Cửa hàng |
| Tùy chọn món, khu chế biến, giá kênh | Thực đơn |

## Luồng chính
1. Chủ quán mở Thiết lập, gõ "phi giao".
2. Thấy nhóm **Ở màn khác** có dòng "Phí giao", kèm tên màn "Đơn web". Bấm vào thì mở Đơn web với phiếu cài đặt.
3. Bấm chip **Đã chỉnh** để thấy các mức mình đã đổi. Mỗi mức có nút trả về mặc định đang có.

## Tiêu chí chấp nhận
- AC1. Gõ có dấu, không dấu hay từ hay gọi đều ra cùng một dòng.
- AC2. Mọi dòng trong danh mục mở được: test trình duyệt đi hết danh mục, không dòng nào ra trang lỗi hay sai tab.
- AC3. Quản lý bị tắt việc sửa mẫu in thì không thấy dòng Mẫu in. Cửa hàng tắt Đơn web thì không thấy Phí giao.
- AC4. Tiệm bán lẻ không thấy dòng về bàn, bếp; không còn chữ "món", "quán".
- AC5. **Đã chỉnh** đếm đúng: mức đặt riêng nhưng bằng mặc định thì không tính; đổi phạm vi thì số đổi theo.
- AC6. Tìm nhanh chưa gõ thì không có nhóm Thiết lập.
- AC7. Đang sửa dở mà bấm sang màn khác thì hỏi trước khi bỏ.
- AC8. Thêm một nhóm thiết lập mới mà quên đưa vào danh mục thì test đỏ, với các tab của Ưu đãi và Phiếu in.

## Ca lỗi
Danh mục nằm sẵn trong trang nên tìm được cả khi mất mạng. Màn đích tự lo việc báo mất kết nối.

## Lạm dụng
Chỉ là đường dẫn, không mở thêm quyền; API của màn đích vẫn tự kiểm. **Nhân viên** không vào được Thiết lập như trước. **Đại lý** đang được cho xem không có màn này. **Khách, tenant khác:** không liên quan.

## Dữ liệu và API
Không đổi API, không migration. Thêm tham số trên URL để mở đúng chỗ: phần của Tích điểm, phiếu cài đặt của Đơn web.

## Dữ liệu cá nhân và pháp lý
Không thu thập gì. Từ người dùng gõ không gửi đi đâu.

## Phát hành
Lùi bản được ngay.

## Khác với bản duyệt
- Tham số URL có thêm `part` (phần của công thức điểm) và `setup` (phiếu cài đặt của Đơn web).
- Mức giảm giá, phí dịch vụ, làm tròn nay cũng tìm được ngay trong Thiết lập. Đang chọn **Mọi cửa hàng** thì nhắc chọn một cửa hàng.

## Câu hỏi còn mở
Không có.

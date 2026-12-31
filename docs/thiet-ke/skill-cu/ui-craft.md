---
name: ui-craft
description: Tay nghề thiết kế giao diện - thứ bậc thị giác, bố cục, nhịp khoảng cách, chữ, màu, tải nhận thức, chấm điểm và phê bình màn hình. Dùng khi thiết kế, làm lại, đánh giá hoặc nâng chất một giao diện, hoặc khi người dùng nói xấu, rối, đơn điệu, chưa chuyên nghiệp.
---

# Tay nghề giao diện

> Nguồn: github.com/pbakaus/impeccable (`reference/operate`, `craft-floor`, `layout`, `typeset`, `critique-rubric`), commit e5dff61, giấy phép Apache 2.0 (xem LICENSE). Đã dịch, rút gọn và sửa cho Omnistock; bỏ chương trình chạy kèm và phần tự cập nhật.

Hệ thiết kế cụ thể của dự án: `omnistock-design`. Trang này là cách nghĩ và cách kiểm.

## Hai loại bề mặt

- **Để làm việc** (quản trị, gọi món, bếp): quen thuộc là điểm cộng. Lỗi thường gặp không phải là phẳng, mà là **lạ không lý do**: nút trang trí quá tay, ô nhập mỗi nơi một kiểu, chuyển động thừa. Công cụ phải biến mất vào công việc.
- **Để thuyết phục** (trang giới thiệu): được phép mạnh tay và có cá tính, miễn không bịa.

## Làm theo thứ tự

1. Viết một câu cho mỗi ý: màn hình để làm gì, ai dùng, ở đâu, **một việc** họ phải làm được.
2. Nhìn bản đang chạy bằng ảnh thật, không phê bình từ code.
3. Tìm lỗi cấu trúc trước (thứ tự đọc, nhóm, chỗ trống), rồi chữ, rồi màu, cuối cùng mới tới chi tiết.
4. Sửa. Chụp lại. So với câu ở bước 1.

## Bố cục

- **Thử nheo mắt:** làm mờ ảnh, còn nhận ra thứ chính, thứ phụ và các nhóm theo đúng thứ tự không?
- Nhóm bằng khoảng cách trước, khung sau. Khung lồng khung luôn sai.
- Nhịp đến từ chênh lệch: trong nhóm sít, giữa nhóm thoáng. Một khoảng cách lặp khắp nơi làm mọi thứ ngang hàng.
- Đổi cỡ màn hình là đổi **cấu trúc** (gập, xếp lại, hiện thêm), không phải co giãn.
- Thứ cần để quyết định phải nằm cùng một chỗ với nút quyết định. Bắt nhớ từ màn trước là lỗi.
- Mật độ theo tần suất dùng: dùng trăm lần một ngày thì dày và ổn định; vài tháng một lần thì thoáng và có giải thích.

## Chữ

- Mỗi vai trò một kiểu, giống nhau ở mọi màn hình. Hai cỡ cạnh nhau mà khó phân biệt thì bỏ bớt một.
- Phối cỡ, độ đậm, khoảng trống và sắc độ. Đừng bắt riêng cỡ chữ gánh hết.
- Đoạn văn 45–75 ký tự một dòng. `text-wrap: balance` cho tiêu đề, `pretty` cho đoạn.
- Chữ sáng trên nền tối: tăng nhẹ giãn dòng và độ đậm.
- Tiếng Việt có dấu hai tầng (ẫ, ệ): giãn dòng tối thiểu 1.2, không cắt `overflow` sát chữ.

## Màu

- Màu nhấn cho hành động chính, mục đang chọn và trạng thái. Không để trang trí.
- Có lớp trung tính thứ hai cho thanh bên, thanh công cụ.
- Chữ phụ trên nền màu lấy từ tông của nền đó, không dùng xám. Chữ thường tương phản từ 4.5:1, chữ lớn từ 3:1.
- Sáng hay tối chọn theo nơi dùng thật, không theo thói quen ngành.

## Tải nhận thức

Trượt 0–1 mục là tốt, 2–3 là nên sửa, từ 4 là phải sửa:

- [ ] Làm được việc chính mà không bị thứ khác tranh chú ý
- [ ] Mỗi nhóm tối đa khoảng 4 mục, hoặc có tiêu đề nhóm
- [ ] Thứ liên quan nằm gần nhau
- [ ] Thấy ngay thứ quan trọng nhất
- [ ] Mỗi lúc một quyết định
- [ ] Mỗi điểm quyết định có ít lựa chọn: một nút chính, một hai nút phụ, còn lại vào menu
- [ ] Không phải nhớ gì từ màn trước
- [ ] Phức tạp chỉ hiện khi cần

## Chấm điểm

Cho 0–4 từng mục, 4 là thật sự xuất sắc: thấy được trạng thái · nói tiếng người dùng · thoát ra, làm lại được · nhất quán · ngăn lỗi trước khi xảy ra · nhìn là biết, không phải nhớ · nhanh cho người quen tay · tối giản · lỗi nói cách sửa · có hướng dẫn đúng chỗ.

Báo theo mức hại, không theo sở thích: **phải sửa** (chặn việc chính, hỏng tiếp cận), **nên sửa** (rối, thiếu nhất quán, trông dở dang), **thêm thì tốt**. Mỗi mục ghi ở đâu, vì sao hại người dùng, sửa thế nào.

## Dấu hiệu làm cho có

Lưới thẻ giống nhau có icon, tiêu đề, chữ · số to nhãn nhỏ kèm dải màu · nhãn nhỏ trên mỗi tiêu đề · đánh số 01/02/03 khi không phải trình tự · chữ tô chuyển sắc · kính mờ · vạch màu một bên thẻ bo góc · bóng cứng lệch · vòng tiến độ, biểu đồ nhỏ thay nội dung · hộp thoại cho việc làm được ngay tại chỗ.

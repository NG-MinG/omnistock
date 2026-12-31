---
name: ux-flow
description: Rà và sửa độ dễ dùng của một luồng việc - đếm số chạm, lối thoát, báo kết quả, chọn nhanh, phòng bấm nhầm, giữ dữ liệu đang nhập, vùng chạm. Dùng khi làm luồng mới, khi người dùng nói khó dùng, rối, phải bấm nhiều, hoặc trước khi coi một màn hình là xong.
---

# Độ dễ dùng của luồng việc

> Nguồn: github.com/Owl-Listener/designer-skills (`heuristic-evaluation`, `fitts-law`, `hicks-law`, `teslers-law`, `feedback-patterns`, `error-handling-ux`, `form-design`, `critique-affordance`, `critique-information-density`), commit 42241ae, và github.com/jakubkrehel/skills (`viewport-audit`, `better-interface`), commit 2c72762; đều giấy phép MIT (xem LICENSE). Đã dịch, gộp và sửa cho Omnistock.

Hình thức theo `omnistock-design`, tiếp cận theo `accessibility`, dữ liệu xấu theo `ui-stress-test`. Trang này chỉ hỏi: **người đang vội có làm xong việc không?**

## Cách rà

1. Chọn một người và một việc: "phục vụ ghi phở không hành cho bàn 5".
2. Đi từng bước trên màn hình thật, một lần như người mới, một lần như người làm cả ngày. Đếm số chạm.
3. Ở mỗi bước, hỏi các câu dưới đây.
4. Xếp lỗi: **cao** (không làm được, hiểu sai, mất dữ liệu), **vừa** (chậm, dễ nhầm), **thấp** (đánh bóng). Lỗi ở thành phần dùng chung sửa trước.

Lỗi phải thấy được trên màn hình hoặc suy chắc từ mã. "Cảm giác chật" không phải lỗi.

## Câu hỏi ở mỗi bước

| Hỏi | Cách làm ở Omnistock |
|---|---|
| Biết việc vừa bấm đã xong chưa? | Thứ vừa bấm biến mất khỏi màn hình thì báo bằng `done` của `useAction`. Thứ đổi ngay trước mắt thì không báo thêm. |
| Bấm nhầm thì quay lại sao? | Có lối thoát ngay tại chỗ (`Trả bàn trống`, `Thôi`). Việc không lùi được thì nói hậu quả trước khi bấm. |
| Có phải chọn trong danh sách thả xuống không? | Tối đa chừng 8 lựa chọn, hoặc là vật người dùng nhận ra bằng mắt như bàn: dùng `ChoiceGrid`. Dài hơn thì `NativeSelect`. |
| Có phải gõ không? | Số nhỏ có nút − +; số tiền có mệnh giá. Vẫn cho gõ. |
| Máy tự biết được không? | Điền sẵn giá trị hay gặp. Lý do, số tiền đếm được và quyết định duyệt **không** điền sẵn: đó là chỗ chống gian lận. |
| Nút chính có đúng là việc cần làm không? | Mỗi hộp một nút đậm. Báo thiếu điều kiện thì nút đậm dẫn tới chỗ khắc phục, không phải "Đóng". |
| Đứt mạng, tải lại trang thì mất gì? | Giữ thứ đang nhập kèm mã chống trùng. Giá luôn lấy lại từ máy chủ. |
| Ngón cái với tới không? | Vùng chạm 44 px, việc hay làm ở nửa dưới. Bộ lọc của danh sách dài phải dính trên đầu. |
| Lối về có đúng chỗ vừa rời không? | Không dẫn qua một màn trống. |

## Đừng làm quá

- Giấu bớt không phải là đơn giản: việc phức tạp chỉ chuyển chỗ. Xem nó chuyển sang ai.
- Không hỏi "Bạn chắc chứ?" cho việc đảo lại được.
- Không báo cho mọi cú bấm; báo nhiều thì không ai đọc.
- Bố cục không được nhảy khi tay sắp chạm. Nút sắp không dùng được thì làm mờ, đừng rút đi.

## Từng bề rộng

Xem 320, 390, hai bên mỗi điểm gãy, 1440 và điện thoại nằm ngang. Hỏng: chữ bị cắt, nút bị che, kéo ngang. Vụng: nhãn nút xuống dòng, một thẻ lẻ cuối hàng, thanh dính chiếm hơn một phần ba màn hình. Không chữa bằng `overflow-x: hidden`, ẩn nút hay thu nhỏ chữ.

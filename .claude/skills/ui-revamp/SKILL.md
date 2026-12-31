---
name: ui-revamp
description: Quy trình làm lại hoặc nâng cấp giao diện Omnistock trên nhiều màn, và chọn skill nào ở bước nào (frontend-design, web-design-guidelines, shadcn, composition-patterns, react-best-practices, motion). Dùng khi người dùng nói "revamp", "redesign", "làm lại giao diện", "giao diện cũ, thô, chưa hiện đại", hoặc khi một thay đổi đụng token hay thành phần dùng chung. Sửa một màn lẻ thì chỉ cần omnistock-design rồi ui-check.
---

# Làm lại giao diện

Trang này nói **làm theo thứ tự nào**. Hình thức nằm ở `omnistock-design`, cách kiểm nằm ở `ui-check`; không chép luật của hai trang đó vào đây.

## Skill nào ở bước nào

Người dùng hay gọi tên các skill công khai. Dự án đã có bản sửa cho mình, dùng bản đó, không cài thêm bản gốc: hai bản cùng nói một việc đã từng làm giao diện mâu thuẫn.

| Tên công khai | Dùng ở đây | Bước |
|---|---|---|
| `frontend-design` | Plugin trên máy. Chỉ để phản biện hướng ở bước 1, kết quả ghi vào `omnistock-design`. Không để nó đổi màu, font hay bo góc đã ghi ở `omnistock-design`. Riêng `apps/landing` thì nó quyết định hình thức | 1 |
| `shadcn` | `shadcn` | 2 |
| `composition-patterns` | `react-composition` | 2 |
| `vercel-react-best-practices` | `react-best-practices` | 3 |
| `web-design-guidelines` | Đã gộp vào `ui-check`, lượt 4 | 4 |
| `tailwind-animations`, `motion` | Mục "Chuyển động" của `omnistock-design`. CSS và Base UI đủ dùng; thêm thư viện `motion` cần lý do CSS không làm được, đo được số KB tăng | 2, 3 |

## Trước khi sửa

1. Chụp màn hiện tại (`make preview`), xem ảnh, viết **ba** điều sai nhất, mỗi điều chỉ được vào chỗ nào trên ảnh. "Chưa hiện đại" chưa phải là điều sai; "ô trống và ô có khách cùng một sắc" mới là.
2. Đọc mục "Người dùng đã bỏ" ở dưới. Hướng mới trùng với thứ đã bỏ thì chọn hướng khác.
3. Lưu bản cũ vào `docs/thiet-ke/ban-truoc-<ngày>/` để quay lại được.

## Bốn bước, xong bước nào xem ảnh bước đó

1. **Nền móng.** Chỉ sửa `packages/shared/src/palette.css` và `apps/admin/src/app.css`: màu, bậc nổi, bo góc, chữ. Chưa đụng màn nào. Đo lại tương phản.
2. **Thành phần lõi.** Sửa trong `components/` để mọi màn cùng đổi, theo thứ tự nhiều người thấy nhất: khung và thanh điều hướng, ô món (`dish-grid`), ô bàn (`floor-page`), giỏ (`order-taking`, `cart-sheet` của khách), bảng, phiếu. Sửa cùng một kiểu ở hai màn nghĩa là phải đưa nó vào thành phần.
3. **Lúc chờ và lúc bấm.** Mỗi màn có `LoadingPage` đúng `shape`; dữ liệu cũ ở lại khi tải lại; nút giữ bề rộng khi gửi. Tiền, đơn, ca, quyền không báo xong trước khi máy chủ trả lời.
4. **Kiểm.** `ui-check` đủ bốn lượt, `make web-check`, `make preview`, `make e2e`, rồi `make guide` vì ảnh hướng dẫn đã cũ.

Không đổi nghiệp vụ, câu chữ về tiền hay thứ tự luồng trong cùng lượt. Test trình duyệt đỏ là do hành vi đổi: sửa giao diện, không sửa test, trừ khi chính tên nút được đổi có chủ ý.

## Người dùng đã bỏ

Góc vuông (hai lần) · khung tím đậm, bếp nền tối · emoji làm hình · nhiều màu đối nhau · nhiều thẻ rời · viền và màu đậm · đoạn mô tả dài · ô chọn của trình duyệt · nút "Sửa" lặp ở từng hàng.

## Xong khi

- Ba điều sai đã nêu không còn trên ảnh mới.
- `omnistock-design` nói đúng thứ đang chạy: thêm quy tắc mới thì bỏ quy tắc cũ mà nó thay.
- Báo cho người dùng: đã đổi gì, xem ở ảnh nào, bản cũ ở đâu.

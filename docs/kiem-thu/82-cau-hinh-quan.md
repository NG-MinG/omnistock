# 82. Cấu hình quán: tìm, trợ lý, lịch sử, chép

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [TEN-15](../specs/TEN-15-trung-tam-cau-hinh.md), [TEN-16](../specs/TEN-16-tro-ly-dung-quan.md), [TEN-17](../specs/TEN-17-chep-cau-hinh.md), [TEN-18](../specs/TEN-18-lich-su-cau-hinh.md) · **Cách dùng:** [hướng dẫn 23](../huong-dan/23-thiet-lap.md) · **Kết luận: đạt trên máy dev; TEN-17, TEN-18 chờ người review từng dòng (mức Đỏ)**

## Quy trình
Quán mới: **Trong ngày → Việc cần làm → Trợ lý** → trả lời vài câu → xem từng mức cũ và mới → **Áp dụng**. Đặt sai: **Thiết lập → … → Lịch sử** → chọn lần đổi → xem → **Trả về**. Mở thêm cửa hàng: **… → Chép sang cửa hàng khác** → chọn → **Xem trước** → **Chép**.

## Đã thử

| Việc | Kết quả |
|---|---|
| Bấm lần lượt mọi dòng "Ở màn khác" | Dòng nào cũng mở đúng màn, đúng tab, đúng phiếu |
| "ship", "bill", không dấu; tìm từ ⌘K | Ra đúng dòng |
| Quản lý bị bớt việc | Không thấy dòng không có quyền, không thấy Trợ lý, Lịch sử, Chép |
| Lọc **Đã chỉnh** rồi trả về mặc định | Đếm đúng theo cửa hàng đang chọn |
| Trợ lý: bỏ chọn một dòng, áp, chạy lại cùng câu trả lời | Chỉ đổi dòng đã chọn; lần hai không có gì đổi, không thêm nhật ký |
| Trợ lý: mất mạng sau lệnh đầu | Nói phần nào đã áp, phần nào chưa; bấm lại chỉ gửi phần thiếu |
| Tiệm bán lẻ | Không hỏi bàn, bếp |
| Việc cần làm | Tự đánh dấu, ẩn được, bán xong đơn đầu thì mất |
| Đổi sáu phần cấu hình | Mỗi lần lưu một bản; lưu không đổi gì thì không thêm |
| Trả về; có người vừa lưu trong lúc đang xem | Từ chối, hiện số mới, bắt xem lại |
| Trả về và chép trang đặt hàng | Công tắc nhận đơn, nhận đặt trước và đường dẫn giữ nguyên |
| Chép, một phần của một cửa hàng hỏng | Không cửa hàng nào đổi |
| Nơi nhận đã có bàn khác, hoặc chưa có vị trí mà phí theo km | Khóa đúng phần đó, nói lý do; bỏ phần đó thì chép tiếp được |
| Gửi trùng trả về, chép | Một lần đổi, một dòng nhật ký |
| Quản lý, thu ngân gọi thẳng API | 403 |
| Cửa hàng, bản lịch sử của quán khác | 404 |
| Role ứng dụng sửa, xóa lịch sử | Database từ chối |

Test: `ConfigVersionIT`, `ConfigCopyIT`, `SetupProgressIT`, `RightDoorsIT`, `TrainingIT`; `setting-map.test.ts`, `assistant.test.ts`, `config-text.test.ts`; `e2e/config.spec.ts`, `e2e/settings.spec.ts` ở hai cỡ màn. Cả bộ máy chủ: 121 test nhanh, 1.026 test trên PostgreSQL. Cả bộ web: 317 test đơn vị, 404 lượt test trình duyệt, 696 lượt xem thử ba cỡ màn kèm kiểm axe và kéo ngang, 55 ca chụp ảnh hướng dẫn. Lượt chạy đủ đầu tiên có 2 lượt đỏ vì lỗi thứ hai ở dưới; sửa xong chạy lại các ca Ưu đãi, Đơn web và Thiết lập, không chạy lại cả bộ.

**Lỗi test tìm ra, đã sửa:**
- Áp thiết lập một nửa rồi mất mạng thì phiếu Trợ lý tự đóng, không ai biết phần nào chưa áp. Nay phiếu ở lại tới khi người dùng đóng.
- Đang sửa công thức điểm hoặc cài đặt đơn web mà tải lại trang thì phiếu tự bật lên. Nay chỉ mở sẵn khi tới từ ô tìm.

**Test cũ có sửa:**
- `settings.spec.ts`: ba mẫu sẵn nay nằm trong câu "Mấy người làm một ca?" của Trợ lý; các mức mong đợi giữ nguyên.
- `settings.spec.ts`: tìm "phi dich" nay ra phần **Tiền và ngày bán**, trước đây không ra gì. Ca "không có kết quả" đổi sang một từ không tồn tại.
- `presets.test.ts` bỏ cùng màn Mẫu sẵn; `assistant.test.ts` thay.

## Chưa làm, chưa biết
- Sáu câu của Trợ lý suy ra từ các mức đang có, **chưa hỏi chủ quán thật**.
- Lịch sử chỉ có từ bản này; không dựng lại được các lần đổi trước đó.
- Không chép giá riêng của cửa hàng: chép nhầm là sai tiền ngay.
- Giữ lịch sử bao lâu: **chưa xác minh**, theo quyết định chung cho nhật ký.

# 74. Đối chiếu nghiệp vụ với code

**Ngày thử:** 28/12/2026, máy dev, PostgreSQL thật · **Đối chiếu với:** [08, nghiệp vụ chuẩn](../08-nghiep-vu-chuan.md) · **Kết luận: tìm thấy 2 lỗi, đã sửa; chờ người đọc từng dòng (mức Đỏ)**

## Cách làm
Đọc code xử lý đơn, tính tiền, giảm giá, hủy, trả hàng, ca, nợ, cọc, kho, bàn, khách quét QR, đơn web, điểm, voucher và cảnh báo, so với từng quy tắc. Chỗ nghi ngờ thì viết test cho đỏ trước rồi mới sửa.

## Lỗi tìm thấy

| Lỗi | Hậu quả | Đã sửa |
|---|---|---|
| Hàng bán từ trước kỳ 30 ngày, bị hủy hoặc trả trong kỳ, rồi xuất hỏng đúng lượng đó: máy chia cho 0 khi xét cảnh báo hao hụt | Phiếu xuất, kiểm kê không duyệt được, báo lỗi hệ thống | Lượng đã bán trong kỳ không xuống dưới 0 ([RSK-2](../specs/RSK-2-canh-bao-va-bao-tin.md), AC20) |
| API màn hình bếp không kiểm vai trò | Tài xế, kho, thu ngân, phục vụ của cửa hàng gọi thẳng API thì đọc được tên bàn, món, ghi chú của khách. Màn hình vốn không hiện mục này cho họ | Chỉ chủ quán, quản lý, bếp ([DIN-1](../specs/DIN-1-ban-don-huy-mon.md), AC19) |

## Chặn lỗi cùng loại
`ReadAccessIT` gọi mọi đường đọc của API bằng năm vai trò nhân viên, trừ trang của khách. Đường nào mở cho nhân viên phải khai tên trong test, nên quên kiểm quyền ở đường mới thì test đỏ.

## Nghi ngờ nhưng đúng quy tắc
- Báo giá quá hạn vẫn giao tiếp được khi đã giao chuyến đầu ([ORD-9](../specs/ORD-9-bao-gia-giao-nhieu-lan.md), quy tắc 4).
- Khách trả nợ trong lúc phiếu hoàn chờ duyệt: máy từ chối duyệt, nợ không âm.
- Quản lý duyệt khoản thu chi sau khi ca đã đóng: số của ca giữ nguyên.

## Chưa thử, chưa làm
- Đây là AI đọc code do AI viết, không thay được người đọc từng dòng.
- `ReadAccessIT` chỉ xét đường đọc. Lệnh ghi do `e2e/rights.spec.ts` và test của từng phần kiểm.

**Kết quả chạy lại:** `make verify` 922 test (843 trên PostgreSQL thật); trọn bộ test trình duyệt 338 ca của trang quản trị và trang khách, 28 ca của trang giới thiệu. Tất cả đạt.

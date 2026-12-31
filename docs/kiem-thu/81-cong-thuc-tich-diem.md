# 81. Công thức tích điểm

**Ngày thử:** 29/12/2026, máy dev, PostgreSQL và trình duyệt thật · **Đặc tả:** [CRM-6](../specs/CRM-6-cong-thuc-tich-diem.md) · **Cách dùng:** [hướng dẫn 16, phần 1](../huong-dan/16-uu-dai.md#1-bật-tích-điểm) · **Kết luận: đạt trên máy dev; chờ người review từng dòng (mức Đỏ)**

## Quy trình
Chủ quán vào **Ưu đãi → Tích điểm** → sửa hạng, mức riêng, đợt nhân hoặc giới hạn → **Tính thử** ngay bên cạnh → **Lưu luật** → đọc mức cao nhất → **Áp dụng**. Thu ngân thấy số điểm dự kiến trên bill. Bill đóng xong thì sổ điểm của khách có **Cách tính** từng món.

## Đã thử

| Việc | Kết quả |
|---|---|
| Quán đang dùng công thức cũ, nâng cấp database từ bản trước | Mức giữ nguyên giá trị; điểm từng bill như trước |
| Mức 1,5%; mức riêng của món, của nhóm; mức 0% | Đúng thứ tự: món, nhóm, hạng |
| Hai đợt nhân cùng lúc; khung giờ qua đêm; đợt chỉ ở một cửa hàng | Lấy đợt cao nhất, xét lúc đóng bill |
| Bill dưới mức tối thiểu; trần mỗi bill | Không tích nhưng vẫn tính vào xét hạng; dừng đúng ở trần |
| Trả hàng sau khi đổi công thức, trả nhiều lần, trả hết | Tính theo mức đã chụp lúc đóng; trả hết thì điểm của bill về 0 |
| 5.000 bill ngẫu nhiên, bớt hàng dần | Giữ ít hàng hơn không bao giờ được nhiều điểm hơn; không âm; không quá 30% |
| Hai chủ quán cùng lưu; gửi trùng | Một người nhận báo có người vừa sửa; một dòng nhật ký |
| Mức sau khi nhân quá 30% | Từ chối, nêu đúng tên món; phiếu giữ nguyên chữ đang gõ |
| Thử công thức chưa lưu, rồi bán bill y hệt | Hai số bằng nhau: 200.000đ, mức 2,5%, nhân 2 → 10.000 điểm |
| Dùng điểm dưới mức ít nhất, quá phần trăm tối đa | Bị chặn, nói rõ mức |
| Quản lý | Xem và thử được, không có nút sửa; gọi thẳng API: 403 |
| Quán khác | 404 |
| Role ứng dụng sửa, xóa công thức cũ hay phần chụp mức | Database từ chối |

Test: `PointFormulaTest`, `LoyaltyFormulaIT`, `LoyaltyIT`, `UpgradeIT`, `TrainingIT`, `RightDoorsIT`; `formula.test.ts`; `e2e/offers.spec.ts` ở hai cỡ màn. Cả bộ máy chủ: 121 test nhanh, 1.000 test trên PostgreSQL. Cả bộ web: 306 test, 388 lượt test trình duyệt, 680 lượt xem thử ba cỡ màn kèm kiểm axe và kéo ngang.

**Test cũ có sửa:**
- `offers.spec.ts`: lưu luật nay có thêm bước **Áp dụng**; dòng điểm dự kiến trên bill đổi lời.
- `LoyaltyIT`: gửi mức bằng phần nghìn thay cho phần trăm; số điểm mong đợi giữ nguyên.
- `FullProfileIT`: tìm ngày sinh đầy đủ thay cho "1990", vì mã ngẫu nhiên đôi khi chứa đúng bốn chữ số đó. Không liên quan phần này.

## Chưa làm, chưa biết
- Bill đóng **trước** bản này không có **Cách tính**, vì lúc đó chưa chụp mức từng món.
- Nhân điểm có phải thông báo hay đăng ký khuyến mại không: **chưa xác minh**, hỏi luật sư.
- Chưa thử riêng ca đóng bill đúng lúc chủ quán đang lưu. Theo thiết kế, bill đọc trọn một bản công thức vì mỗi lần lưu là một bản mới.
- Trần 30% và 92 ngày là ước đoán.

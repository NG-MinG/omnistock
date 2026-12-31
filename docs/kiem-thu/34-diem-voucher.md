# Phần 34: Tích điểm, hạng khách, voucher

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [CRM-2](../specs/CRM-2-diem-hang-voucher.md) · **Cách dùng:** [hướng dẫn 16](../huong-dan/16-uu-dai.md) · **Kết luận: đạt, chờ người đọc từng dòng (mức Đỏ), luật sư và kế toán**

## Quy trình đã thử
Chủ quán bật tích điểm (5%, hạng Vàng 10% từ 500.000 ₫) → thu ngân thêm chị Lan, gắn vào bill 300.000 ₫, đóng bill được 15.000 điểm → bill sau dùng 10.000 điểm, chị Lan lên Vàng → chủ quán tạo voucher giảm 10% tối đa 30.000 ₫ → bill 600.000 ₫ dùng voucher rồi dùng thêm 19.000 điểm → bill đã in tạm tính thì phải chờ duyệt → chị Lan tích quá dày thì có cảnh báo → dừng voucher.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/30-diem-voucher.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Quản lý đổi luật tích điểm | 403 | 403 | Đạt |
| 2 | Thu ngân thêm khách trùng số | 409 PHONE_TAKEN | 409 PHONE_TAKEN | Đạt |
| 3 | Phục vụ xem khách của bill | 403 | 403 | Đạt |
| 4 | Bill 300.000: báo trước sẽ tích 15.000 | 15000 | 15000 | Đạt |
| 5 | Thu ngân chỉ thấy 3 số cuối | •••567 | •••567 | Đạt |
| 6 | Đóng bill: có 15.000 điểm | 15000 | 15000 | Đạt |
| 7 | Bấm giao lần nữa: không tích thêm | 15000 | 15000 | Đạt |
| 8 | Dùng 16.000 khi có 15.000 | 409 NOT_ENOUGH_POINTS | 409 NOT_ENOUGH_POINTS | Đạt |
| 9 | Sai số điện thoại | 409 PHONE_MISMATCH | 409 PHONE_MISMATCH | Đạt |
| 10 | Bấm lại: không trừ hai lần | 200 | 200 | Đạt |
| 11 | Bill 300.000 trừ 10.000 | 290000 | 290000 | Đạt |
| 12 | Đang dùng điểm thì không đổi được khách | 409 BENEFIT_IN_USE | 409 BENEFIT_IN_USE | Đạt |
| 13 | Còn 19.500 điểm | 19500 | 19500 | Đạt |
| 14 | Đã mua 590.000: lên hạng Vàng | ["Vàng",590000] | ["Vàng",590000] | Đạt |
| 15 | Quản lý tạo voucher | 403 | 403 | Đạt |
| 16 | Trùng mã đang chạy | 409 CODE_TAKEN | 409 CODE_TAKEN | Đạt |
| 17 | Đơn 180.000, cần từ 200.000 | 409 VOUCHER_MINIMUM | 409 VOUCHER_MINIMUM | Đạt |
| 18 | Bill chưa có khách | 409 MEMBER_NEEDED | 409 MEMBER_NEEDED | Đạt |
| 19 | Mã không có | 409 VOUCHER_UNKNOWN | 409 VOUCHER_UNKNOWN | Đạt |
| 20 | Bill 600.000 giảm 10%, tối đa 30.000 | 570000 | 570000 | Đạt |
| 21 | Áp lại voucher trên cùng bill | 409 VOUCHER_USED | 409 VOUCHER_USED | Đạt |
| 22 | Giảm tay thêm trên bill có voucher | 409 DISCOUNT_EXISTS | 409 DISCOUNT_EXISTS | Đạt |
| 23 | Dùng thêm 19.000 điểm sau voucher | 551000 | 551000 | Đạt |
| 24 | Hạng Vàng tích 10%: còn 55.600 | 55600 | 55600 | Đạt |
| 25 | Khách dùng lại voucher | 409 VOUCHER_USED | 409 VOUCHER_USED | Đạt |
| 26 | Đã in tạm tính: chờ duyệt, tổng chưa đổi | [true,240000] | [true,240000] | Đạt |
| 27 | Điểm giữ chỗ trong lúc chờ | 50600 | 50600 | Đạt |
| 28 | Không duyệt: điểm trở lại | 55600 | 55600 | Đạt |
| 29 | Tích từ 3 bill một ngày: có cảnh báo | ["Chị Lan",4] | ["Chị Lan",4] | Đạt |
| 30 | Quản lý cộng điểm tay | 403 | 403 | Đạt |
| 31 | Voucher: 1 lượt, đã giảm 30.000 | [1,30000] | [1,30000] | Đạt |
| 32 | Đã dừng thì không áp được | 409 VOUCHER_UNKNOWN | 409 VOUCHER_UNKNOWN | Đạt |
| 33 | Tổng sổ điểm trong database khớp số dư | 79600 | 79600 | Đạt |

33/33 đạt.

## Đối chiếu tiêu chí
Test API ở `LoyaltyIT`, `VoucherIT`; trình duyệt ở `offers.spec.ts` (2 luồng, trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Tích theo hạng, không tích phí, không tích hai lần | `LoyaltyIT`, bước 4, 6, 7, 14, 24 | Đạt |
| AC2 Dùng điểm trừ vào bill, phần đó không tích | `LoyaltyIT`, bước 11, 13, trình duyệt | Đạt |
| AC3 Quá điểm, quá tiền món, sai số điện thoại | `LoyaltyIT`, bước 8, 9 | Đạt |
| AC4 Hai máy cùng dùng một số điểm | `LoyaltyIT` | Đạt |
| AC5 Lượt cuối chỉ một bill được | `VoucherIT` | Đạt |
| AC6 Mỗi khách một lần, phải có khách | `VoucherIT`, bước 18, 25 | Đạt |
| AC7 Mức giảm tối đa, đơn tối thiểu, trả lượt | `VoucherIT`, bước 17, 20 | Đạt |
| AC8 Đã in thì chờ duyệt | `LoyaltyIT`, `VoucherIT`, bước 26 đến 28, trình duyệt | Đạt |
| AC9 Trả hàng thu lại, trả lại điểm theo phần | `LoyaltyIT` | Đạt |
| AC10 Điểm hết hạn | `LoyaltyIT` | Đạt |
| AC11 Đang dùng điểm thì không đổi khách | `LoyaltyIT`, bước 12 | Đạt |
| AC12 Quyền, quán khác | `LoyaltyIT`, `VoucherIT`, bước 1, 3, 15, 30 | Đạt |
| AC13 Cảnh báo tích quá dày | `LoyaltyIT`, bước 29 | Đạt |
| AC14 Xóa thông tin khách | `LoyaltyIT` | Đạt |
| AC15 Không sửa, xóa được sổ điểm, voucher | `LoyaltyIT`, `VoucherIT`, bước 33 | Đạt |
| AC16 Tổng bill đúng với dữ liệu ngẫu nhiên | `VoucherIT` | Đạt |
| AC17 Đơn sàn không tích điểm, không voucher; đơn Zalo như thường (thêm 25/12/2026) | `LoyaltyIT` | Đạt |

## Lỗi tìm thấy khi thử, đã sửa
- Khối khách trên bill bị bóp chữ ở cột hẹp; nay tách hai hàng.
- Một test cũ (giờ bán) lấy giờ hai lần nên hỏng khi phút vừa nhảy; lỗi của test, không phải của sản phẩm.

## Còn thiếu
- **Chưa xác thực số điện thoại**, nên một người dùng nhiều số vẫn lấy được nhiều lượt; tổng lượt và mức giảm tối đa giữ thiệt hại có trần.
- Khách tự xem điểm, tự nhận điểm bằng điện thoại: chờ Zalo.
- Ở **Quầy** chưa gắn khách ngay được, phải mở trang của đơn.
- Chuyển điểm cũ từ thẻ giấy: chủ quán cộng tay từng khách, chưa nhập từ file.
- Câu xin đồng ý, thủ tục thông báo khuyến mại, cách ghi điểm và voucher trên hóa đơn: **chưa xác minh**, chờ luật sư và kế toán.
- Mức 1%, 3%, 5% và ngưỡng cảnh báo 3 bill một ngày là ước đoán, chưa hỏi quán thật.

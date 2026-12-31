# Phần 21: So hao hụt kho theo người

**Ngày thử:** 24/12/2026, máy dev, Keycloak, PostgreSQL và kho ảnh local · **Đặc tả:** [INV-6](../specs/INV-6-hao-hut-theo-nguoi.md) · **Kết luận: đạt, mức Vàng, chưa có người review mã nguồn**

## Quy trình đã thử
Ghi giá phiếu nhập → bếp trưởng, phụ bếp, thủ kho khai hàng hỏng, người khác duyệt → bếp trưởng vượt mức chung thì có nhãn → dùng nội bộ, trả hàng, phiếu bị từ chối, đếm thiếu, món nấu rồi hủy không tính cho ai → mở từng phiếu → người không có quyền bị chặn.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/19-hao-hut-theo-nguoi.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Chưa ai khai: danh sách trống | [] | [] | Đạt |
| 2 | Phụ bếp, thủ kho mỗi người 160 g; bếp trưởng 400 g | [100000,40000,40000] | [100000,40000,40000] | Đạt |
| 3 | Bếp trưởng mới 2 phiếu: chưa nêu | null | null | Đạt |
| 4 | Phiếu thứ ba, 120.000 đ, gấp 3 lần mức chung 40.000 đ | {"reason":"ABOVE_OTHERS","usual":40000,"times":3} | {"reason":"ABOVE_OTHERS","usual":40000,"times":3} | Đạt |
| 5 | Đếm phiếu, phiếu thiếu ảnh (báo mất thì không cần ảnh) | [3,2] | [3,2] | Đạt |
| 6 | Dùng nội bộ, trả nhà cung cấp, phiếu bị từ chối: thủ kho vẫn 40.000 | 40000 | 40000 | Đạt |
| 7 | Khai 200.000; đếm thiếu 200 g và món đã nấu 100 g đứng riêng | [200000,50000,25000] | [200000,50000,25000] | Đạt |
| 8 | Người đếm không bị cộng phần thiếu | 40000 | 40000 | Đạt |
| 9 | Bia chưa ghi giá: báo còn thiếu, không tính 0 đồng | [40000,true] | [40000,true] | Đạt |
| 10 | Mở bếp trưởng: ba phiếu, không có phiếu đang chờ | [80,200,200] | [80,200,200] | Đạt |
| 11 | Chủ quán thấy quản lý khai 300.000, có nhãn | ABOVE_OTHERS | ABOVE_OTHERS | Đạt |
| 12 | Quản lý thấy số của mình nhưng không có nhãn | [300000,null] | [300000,null] | Đạt |
| 13 | Thủ kho, bếp, phục vụ mở báo cáo | ["403","403","403"] | ["403","403","403"] | Đạt |
| 14 | Bếp mở phiếu của chính mình ở đây | 403 | 403 | Đạt |
| 15 | Quản lý quán khác hỏi cửa hàng này | 404 | 404 | Đạt |
| 16 | Khoảng ngày quá 3 tháng | 409 BAD_PERIOD | 409 BAD_PERIOD | Đạt |

16/16 đạt.

## Đối chiếu tiêu chí

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1, AC8 Chỉ phiếu có hiệu lực, đúng người, đúng kỳ | `LossIT.onlyApprovedLosses…`, bước 2, 5, 6, 10 | Đạt |
| AC2 Đếm thiếu, món hủy đứng riêng | `shortCountsAndCancelledDishes…`, bước 7, 8 | Đạt |
| AC3 Chưa biết giá | `unknownPrices…`, bước 9 | Đạt |
| AC4 Đúng ngưỡng | `LossTest.standsOutExactly…`, `medianOfAnEven…`, bước 3, 4 | Đạt |
| AC5 Một người thì không so, vẫn so kỳ trước | `LossTest.onePerson…`, `LossIT.aSuddenRise…` | Đạt |
| AC6 Không có nhãn về chính mình | `theOneFarAboveOthers…`, bước 11, 12 | Đạt |
| AC7 Quyền, cách ly | `onlyWhoRunsThisStore…`, bước 13–16 | Đạt |
| AC9 Số câu lệnh không tăng | `readingDoesNotQueryPerRow` | Đạt |

Trình duyệt (`e2e/stock.spec.ts`), máy tính và điện thoại: từ phiếu hỏng của thủ kho tới bảng theo người, mở phiếu có ảnh. Đạt.

## Phát hiện khi thử
- Tên dài làm trang điện thoại bị kéo ngang, và trên máy tính bảng cột tiền bị đẩy khỏi màn hình. Đã sửa.
- Kỳ trước còn hàng chưa ghi giá thì số đó thấp hơn thật, so vào sẽ báo nhầm. Đã bỏ phép so trong trường hợp này.

## Chưa kiểm
- Ngưỡng 3 phiếu, 100.000 đ, 3 lần chưa có số liệu quán thật.
- Người khai hộ: máy tính cho người lập phiếu, không biết ai làm hỏng.

# Phần 16: Hàng hóa, biến thể, mã vạch, bán ở quầy

**Ngày thử:** 23/12/2026, máy dev, Keycloak và PostgreSQL thật · **Đặc tả:** [CAT-1](../specs/CAT-1-hang-hoa-bien-the-ma-vach.md) · **Kết luận: đạt, chưa có người review mã nguồn, chưa thử máy quét và máy in tem thật**

## Quy trình đã thử
Tạo áo 2 màu × 2 cỡ, lon và thùng 24 → gắn mã, gắn trùng, đổi chéo → bán ở quầy, thu, giao, lệnh nào cũng gửi đúp → gọi lon bia tại bàn rồi hủy trước và sau khi đưa khách → đổi tên, tắt bán → người không có quyền và quán khác thử vào.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/14-ban-le.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Áo 2 màu × 2 cỡ (gửi đúp): đúng 4 hàng, giá từng loại | [["Áo thun (Xanh, L)",160000],["Áo thun (Xanh, M)",150000],["Áo thun (Đỏ, L)",160000],["Áo thun (Đỏ, M)",150000]] | [["Áo thun (Xanh, L)",160000],["Áo thun (Xanh, M)",150000],["Áo thun (Đỏ, L)",160000],["Áo thun (Đỏ, M)",150000]] | Đạt |
| 2 | Kho tự có 4 mục cùng tên | 4 | 4 | Đạt |
| 3 | Thùng không thành mục kho riêng | 5 | 5 | Đạt |
| 4 | Thùng của thùng | 409 NOT_PACKABLE | 409 NOT_PACKABLE | Đạt |
| 5 | Trùng mã: từ chối và nêu tên hàng đang giữ | ["409 BARCODE_TAKEN",true] | ["409 BARCODE_TAKEN",true] | Đạt |
| 6 | Sửa bằng bản cũ | 409 EDIT_CONFLICT | 409 EDIT_CONFLICT | Đạt |
| 7 | Bỏ hẳn một loại khỏi danh sách | 409 VARIANT_MISSING | 409 VARIANT_MISSING | Đạt |
| 8 | Hai người cùng gắn một mã: một người được | [201,409] | [201,409] | Đạt |
| 9 | Thủ kho quét: mã thùng là 24 lon, không kèm giá | [24,["code","quantity","stockItemId"]] | [24,["code","quantity","stockItemId"]] | Đạt |
| 10 | 1 áo + 1 thùng + 2 lon (gửi đúp) | ["Quầy 1",510000] | ["Quầy 1",510000] | Đạt |
| 11 | Giao khi chưa thu | 409 NOT_FULLY_PAID | 409 NOT_FULLY_PAID | Đạt |
| 12 | Thu và giao (đều gửi đúp): đơn xong, không còn nợ | ["COMPLETED",0] | ["COMPLETED",0] | Đạt |
| 13 | Kho trừ một lần: 1 áo, 24 + 2 = 26 lon | [-1,-26] | [-1,-26] | Đạt |
| 14 | Bán kèm phở ở quầy | 409 NEEDS_KITCHEN | 409 NEEDS_KITCHEN | Đạt |
| 15 | Đơn bị từ chối không trừ kho | -26 | -26 | Đạt |
| 16 | Phục vụ bán ở quầy | 403 | 403 | Đạt |
| 17 | Gọi 3 lon tại bàn: chờ giao ngay, bếp không thấy | ["READY",0] | ["READY",0] | Đạt |
| 18 | Bếp duyệt hủy lon bia | 409 NEEDS_MANAGER | 409 NEEDS_MANAGER | Đạt |
| 19 | Quản lý duyệt: 1 lon về kho | -28 | -28 | Đạt |
| 20 | Đưa khách rồi mới hủy: tính hao hụt, không về kho | -28 | -28 | Đạt |
| 21 | Đổi tên áo: kho đổi theo, tồn giữ nguyên | -1 | -1 | Đạt |
| 22 | Loại đã tắt không bán được | 409 | 409 | Đạt |
| 23 | Đơn cũ giữ tên lúc bán | true | true | Đạt |
| 24 | Thu ngân sửa áo; thu ngân, phục vụ lấy bảng mã của kho | ["403","403","403"] | ["403","403","403"] | Đạt |
| 25 | Quán khác dùng cùng mã vạch: được, không thấy hàng của nhau | [201,1] | [201,1] | Đạt |

25/25 đạt.

## Trình duyệt
`e2e/goods.spec.ts`, 6 kịch bản trên máy tính và điện thoại, đạt: tạo áo và quét mã từng loại, trùng mã thì được báo tên hàng đang giữ; quét ở quầy, đưa thiếu tiền, thối tiền, bấm thu hai lần liền; mất mạng ngay sau khi máy chủ nhận tiền rồi bấm lại; chưa mở ca; kiểm kê bằng máy quét; phục vụ không vào được Quầy.

Lỗi tìm ra khi thử, đã sửa:
- Hai người lưu cùng một mã vạch đúng một lúc thì khóa chéo nhau trong database, người chậm hơn nhận lỗi 500 thay vì câu "mã đã gắn cho…". Dữ liệu không sai. Nay mỗi quán lưu hàng hóa lần lượt, có test dựng lại đúng tình huống.
- Hai mã quét cách nhau vài phần nghìn giây khi kiểm kê thì mất một mã.
- Hai mã quét sát nhau thì mã thứ hai kẹt lại trong ô tìm.
- Mở phiếu kho rồi quét ngay thì mất mã, vì bảng mã chưa tải xong. Nay giữ lại rồi cộng.
- Giá in trên tem bị cắt ở mép phải.
- Tên hàng dài mất phần "(Đen, XL)", là phần duy nhất phân biệt các loại.
- Trên điện thoại, giỏ hàng che quá nửa màn hình.

## Tem mã vạch
In hai khổ giấy ra PDF, dựng ở 203 dpi (độ nét thường gặp của máy in tem nhiệt), rồi giải mã bằng bộ đọc mã vạch của macOS: EAN-13 và Code 128 đều đọc đúng. Chưa in ra giấy.

Test tự động: `GoodsIT` 15 test, gồm hai người tranh một mã, quán khác, thiếu quyền, số câu lệnh khi đọc thực đơn.

## Giới hạn cần biết
- Quét món rẻ mà đưa món đắt, hoặc không quét: phần mềm không thấy được. Kiểm kê từng loại mới lộ.
- Hủy hàng **đã giao** luôn tính là hao hụt, kể cả khi hàng còn nguyên. Đơn đã đóng thì dùng [đổi, trả hàng](17-doi-tra-hang.md).
- Quy định của GS1 Việt Nam về dải mã nội bộ bắt đầu bằng 2: **chưa xác minh**.

## Chưa có, chưa thử
- Hàng cân ký; số sê-ri; lô, hạn dùng; quét bằng máy ảnh điện thoại; bán khi mất mạng.
- Máy quét thật, máy in tem thật; bộ gõ tiếng Việt với máy quét thật.

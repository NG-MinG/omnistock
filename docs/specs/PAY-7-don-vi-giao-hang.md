# PAY-7: Đơn vị giao hàng ngoài và đối soát tiền thu hộ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, ca, quyền, migration)

## Vấn đề
- Cửa hàng gửi hàng qua đơn vị giao hàng thì họ thu tiền của khách, giữ lại vài ngày rồi mới trả, trừ phí. Omnistock chỉ ghi được tài xế của quán, nên đơn gửi ngoài phải ghi thành tiền mặt (két lệch) hoặc bỏ treo.
- Không ai biết họ còn giữ bao nhiêu, đơn nào chưa trả, đã trừ bao nhiêu phí.
- Người bán qua Facebook, Zalo gặp chuyện này ở gần như mọi đơn.

## Phạm vi
Làm: danh sách đơn vị giao hàng do cửa hàng tự đặt tên; giao đơn web cho họ kèm mã vận đơn; cách thu "đơn vị giao thu hộ" cho đơn mang đi và đơn quầy; sổ họ còn nợ; đối soát, hủy đối soát.

Không làm: gọi API của đơn vị giao hàng (tạo vận đơn, theo dõi, lấy phí; cần tài khoản đối tác), tách từng loại phí, đọc tệp đối soát của họ, chuyển khoản trước.

## Quy tắc
1. **Đơn vị giao hàng** dùng chung mọi cửa hàng: tên, số điện thoại, còn dùng hay không. Không xóa. Tiền nợ tính riêng từng cửa hàng.
2. Một sổ duy nhất cho "bên khác đang giữ tiền của quán": sàn và đơn vị giao hàng theo cùng quy tắc của [CHN-0](CHN-0-ban-qua-kenh.md) mục 6 tới 11. Đơn vị giao hàng khác sàn ở chỗ họ thu tiền cho đơn của chính quán.
3. **Đơn web giao tận nơi:** khi giao đi thì chọn người của quán **hoặc** một đơn vị giao hàng, kèm mã vận đơn. Đổi qua lại được khi chưa giao xong.
4. Đơn vị giao hàng báo đã giao thì thu ngân, quản lý bấm "Đã giao". Trong **cùng một transaction**: bill thành đủ tiền bằng cách thu "đơn vị giao thu hộ", sổ ghi họ nợ thêm, đơn đóng lại. Két không nhận gì. Người bấm phải đang mở ca, để biết ai ghi.
5. Đơn web không còn tiền phải thu (đã trừ voucher hết) thì chỉ đóng, sổ không đổi.
6. Không giao được: như tài xế của quán. Hàng về, giao lại hoặc hủy có người duyệt. Phí chiều về họ trừ thì nằm trong phần giữ lại của lần đối soát.
7. **Đơn mang đi, đơn quầy** (gồm Facebook, Zalo): lúc thu tiền chọn "Giao hàng thu hộ". Không dùng cho đơn tại bàn, đơn của sàn. Khách không nhận hàng thì lập phiếu trả hàng, sổ tự bớt nợ.
8. **Mã vận đơn** 3 tới 40 ký tự, không bắt buộc vì người giao quen không có mã. Một mã của một đơn vị chỉ dùng cho một đơn. Danh sách còn nợ hiện mã, dán cả cột mã từ bảng đối soát thì lọc ra đúng đơn.
9. **Đã giao chưa phải là đã nhận tiền:** kết ca ghi riêng số này, không cộng vào tiền phải có.

## Quyền
| Việc | Ai |
|---|---|
| Thêm, sửa, ngừng dùng đơn vị giao hàng | Chủ, quản lý |
| Thấy tên để chọn | Chủ, quản lý, thu ngân, phục vụ. Số điện thoại: chủ, quản lý, thu ngân |
| Giao đơn web cho đơn vị | Như giao cho tài xế: chủ, quản lý, thu ngân, phục vụ |
| Ghi đã giao, ghi thu hộ | Chủ, quản lý, thu ngân, đang mở ca |
| Xem còn nợ, đối soát, hủy đối soát | Chủ, quản lý của cửa hàng |

## Tiêu chí chấp nhận
- AC1. Thêm đơn vị trùng tên đang dùng → 409 `NAME_TAKEN`. Hai người sửa cùng lúc → 409 `EDIT_CONFLICT`. Gửi lại → không đổi. Thu ngân thêm → 403.
- AC2. Giao đơn web: gửi cả tài xế lẫn đơn vị, hoặc không gửi ai → 400. Đơn vị đã ngừng, không có, của tenant khác → 404. Kèm mã cho tài xế của quán → 400.
- AC3. Bấm "Đã giao" → đơn web xong, đơn bán hoàn tất, két không đổi, đơn vị nợ đúng số còn thiếu. Bấm lại, hai người cùng bấm → một lần nợ. Chưa mở ca → 409 `NO_OPEN_SHIFT` và đơn vẫn đang giao.
- AC4. Tài xế, phục vụ bấm "Đã giao" cho đơn của đơn vị giao hàng → 404 hoặc 403.
- AC5. Đơn quầy kênh Facebook ghi thu hộ → bill đủ tiền; kết ca hiện ở dòng thu hộ, lệch két bằng 0. Đơn tại bàn, đơn sàn → 409 `COURIER_NOT_ALLOWED`. Quá số còn thiếu → 409 `OVERPAID`. Gửi lại → một lần; khác nội dung → 409 `PAYMENT_REUSED`.
- AC6. Mã vận đơn đã dùng cho đơn khác của cùng đơn vị → 409 `COURIER_CODE_USED`, kể cả hai người gửi cùng lúc. Đơn vị khác → được.
- AC7. Đối soát 2 đơn tổng 400.000, nhận 350.000 → giữ lại 50.000, hai đơn hết nợ. Hủy → nợ lại đủ. Đơn của đơn vị khác lẫn vào → 409 `PAYOUT_CHANGED`.
- AC8. Trả hàng của đơn thu hộ → két không đổi, đơn vị nợ ít đi. Đổi hàng ngay trong phiếu → 409 `CHANNEL_NO_EXCHANGE`.
- AC9. Sổ của sàn và của đơn vị giao hàng không lẫn nhau; các ca của CHN-0 vẫn đúng.
- AC10. Thu ngân, phục vụ, kho, bếp, tài xế xem sổ → 403. Cửa hàng, tenant khác → 404. Role ứng dụng không sửa, không xóa được sổ.
- AC11. Khách web chỉ thấy trạng thái, không thấy tên đơn vị hay mã vận đơn.

## Lạm dụng
1. **Thu tiền mặt rồi ghi là giao hàng thu hộ để giữ tiền (F-01):** đơn nằm mãi trong sổ vì không ai trả. Đơn chờ quá mức quán đặt (mặc định 15 ngày) được tô; đơn không có mã vận đơn ghi rõ "chưa có mã". Thu ngân không xem và không đối soát được sổ.
2. **Lập đơn vị giao hàng ma:** thu ngân không thêm được. Mọi lần thêm, sửa có nhật ký.
3. **Đối soát khống để che điểm 1:** phần giữ lại cao bất thường, có tên người ghi.
4. **Một mã cho nhiều đơn:** chặn dưới khóa của sổ.
5. **Khách, đại lý, tenant khác:** không có đường vào; RLS, khóa ngoại ghép.

## Dữ liệu và API
Migration V44, module `payment`: `courier`; `payment.method` thêm `COURIER`, cột `courier_id`, `courier_code`; `channel_entry`, `channel_payout` thêm `courier_id` (đúng một trong hai: sàn hoặc đơn vị), cột suy ra `account`. `web_order` thêm `courier_id`, `courier_code`.

`GET /api/v1/couriers`, `PUT /api/v1/couriers/{id}`. Dưới `/api/v1/stores/{storeId}`: `PUT orders/{orderId}/courier-payments/{id}`; `GET channel-accounts[/{account}]` với `account` là tên sàn hoặc mã đơn vị; `PUT channel-payouts/{id}` nhận `channel` hoặc `courierId`; `PUT web-orders/{id}/dispatched` nhận `driverId` hoặc `courierId`, `courierCode`.

Thứ tự khóa: đơn bán → đơn web → ca → sổ → nhật ký. Module `webshop` gọi `payment` qua interface `Couriers`.

## Dữ liệu cá nhân và pháp lý
Tên và số điện thoại đơn vị có thể là của một người thật: nhật ký không ghi hai thứ đó. Mã vận đơn không gửi ra ngoài. Tên, địa chỉ người nhận do nhân viên tự đưa cho đơn vị giao hàng; văn bản đồng ý chia sẻ cho bên thứ ba: **chưa xác minh**, hỏi luật sư cùng phần điều khoản của trang bán hàng.

## Phát hành
Cột mới đều cho phép trống, dữ liệu cũ giữ nguyên. Lùi bản được khi chưa có khoản thu hộ nào của đơn vị giao hàng.

## Câu hỏi còn mở
- Mốc nhắc mặc định 15 ngày **chưa xác minh** với chu kỳ của từng đơn vị. Từ 25/12/2026 có mức riêng, tách khỏi sàn, đổi được ở Thiết lập (`COURIER_LATE`).
- Có bắt buộc mã vận đơn cho đơn vị lớn? Giả định: không, chỉ nhắc.

# CAT-10: Giá sỉ theo số lượng

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ (giá, tiền, migration) · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Tạp hóa, mỹ phẩm, thời trang, vật liệu đều vừa bán lẻ vừa bán sỉ: lấy từ 10 cái thì giá khác. Hiện thu ngân phải nhớ giá rồi xin giảm từng đơn; đơn nào cũng chờ duyệt, và báo cáo ghi thành "giảm giá".

## Phạm vi
**Làm:** tối đa 5 mức cho một hàng hóa hoặc một sản phẩm nhiều loại: "từ 10 cái, 45.000 mỗi cái". Áp cho đơn nhân viên lập.

**Không làm:** bảng giá theo nhóm khách ([CAT-11](../11-nghiep-vu-da-nganh.md)); mức riêng từng cửa hàng; món nấu; đơn khách tự đặt qua QR và web, kể cả đường dẫn Facebook, Zalo ([CHN-9](CHN-9-ban-qua-chat.md)).

## Quy tắc
1. Mỗi mức là một số lượng (2 tới 99.999) và một đơn giá. Số lượng tăng dần thì đơn giá giảm dần, và phải thấp hơn giá bán.
2. Đạt mức nào thì **cả dòng** tính theo đơn giá đó, không phải chỉ phần vượt.
3. Nhiều cỡ, nhiều màu của **cùng một sản phẩm** trong một lần gửi được cộng chung để xét mức. Hai lượt gọi khác nhau thì tính riêng.
4. Giá sỉ không bao giờ làm đắt lên: giá đang áp (giá riêng cửa hàng, lịch giảm giá) thấp hơn thì giữ giá thấp hơn. Không cộng dồn hai lần giảm.
5. Áp cho bán tại quầy, tại bàn, mang đi, Zalo, Facebook. **Không** áp cho sàn: giá sàn do sàn chốt.
6. Đơn giữ đơn giá tại lúc bán. Trả lại một phần thì hoàn theo đơn giá đã bán, không tính lại phần còn giữ.
7. Đổi mức là đổi giá bán: cùng quyền với sửa giá, có nhật ký trước và sau.

## Tiêu chí chấp nhận
- AC1. Mức từ 10 giá 45.000, giá lẻ 50.000: mua 9 → 450.000; mua 10 → 450.000; mua 12 → 540.000.
- AC2. Sản phẩm mức từ 6: 3 đỏ và 3 xanh trong một đơn → cả 6 theo giá sỉ.
- AC3. Lịch đang giảm còn 40.000, mức sỉ 45.000 → vẫn 40.000. Cửa hàng có giá riêng 44.000 → vẫn 44.000.
- AC4. Đơn Shopee, đơn khách tự gọi qua QR → giá thường. (Tới 25/12/2026 mã vẫn cho khách QR giá sỉ; đã sửa cùng [CHN-0](CHN-0-ban-qua-kenh.md) quy tắc 17.)
- AC5. Số lượng không tăng, giá không giảm, giá sỉ bằng hoặc cao hơn giá bán, quá 5 mức → 400.
- AC6. Quản lý khi quán đặt "chỉ chủ đổi giá" → 409 `PRICE_BY_OWNER`.
- AC7. Đổi mức khi thu ngân đang mở màn Quầy → tổng máy chủ khác tổng đang hiện thì dừng, không tự thu.

## Lạm dụng
- **Gộp hai khách lẻ thành một đơn sỉ, bỏ túi phần chênh:** phần mềm không phân biệt được khách; bill in ra ghi giá sỉ nên khách thấy. Báo cáo bán hàng theo người cho thấy ai bán sỉ nhiều.
- **Mua 10 giá sỉ rồi trả 9:** phiếu trả hoàn theo giá sỉ đã trả, nên khách không lời ở phần trả; phần còn giữ vẫn là giá sỉ. Trả hàng đã cần người duyệt, người duyệt thấy số lượng gốc.
- **Gọi 10 rồi hủy 9:** hủy món cần duyệt như thường.

## Dữ liệu và API
V59: `menu_item_tier (item_id, position, from_quantity, price)`, RLS, khóa ngoại ghép. `goods.tiers` ở món và `tiers` ở sản phẩm, trống là không có mức nào.

## Dữ liệu cá nhân và pháp lý
Không thêm dữ liệu cá nhân. Niêm yết giá khi có nhiều mức: **chưa xác minh**.

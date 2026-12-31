# DIN-5: Tính tiền phòng, bàn theo giờ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Phòng hát, bàn bida, phòng họp thu tiền theo thời gian ngồi. Hiện nhân viên phải nhìn giờ, tính tay rồi bán như một món: dễ sai, dễ bớt cho người quen, và không ai kiểm lại được.

## Phạm vi
**Làm:** mỗi bàn có giá một giờ và cách làm tròn; đồng hồ tự chạy khi mở bàn; dừng thì tiền vào bill; chuyển, gộp, tách bàn vẫn đúng; quản lý sửa được giờ kết thúc khi nhân viên quên bấm; khách thấy giá trước khi gọi món.

**Không làm:** giá khác nhau theo khung giờ, ngày lễ (làm ở [DIN-6](DIN-6-gia-gio-theo-lich.md)), số người; gói giờ trả trước; tự bật tắt đèn; chia tiền giờ cho nhiều bill.

## Quy tắc
1. Giá một giờ từ 0 đến 10.000.000 đồng; 0 là không tính giờ. **Làm tròn lên** theo 1, 5, 15, 30 hoặc 60 phút; bước cũng là mức tối thiểu. Chủ quán, quản lý đặt ở phần sửa bàn, có nhật ký.
2. Giá và cách làm tròn **chốt lúc đồng hồ bắt đầu**. Sửa bàn không đổi đồng hồ đang chạy.
3. Tiền giờ = giá × số phút tính tiền ÷ 60, bỏ phần lẻ dưới một đồng; giá đổi giữa chừng thì theo [DIN-6](DIN-6-gia-gio-theo-lich.md). Server tính. Đồng hồ còn chạy thì số hiện ra chỉ là tạm tính.
4. Dừng thì tiền vào bill đang nhận món của bàn đó. Còn đồng hồ chạy thì **không đóng được bàn**.
5. **Mở nhầm:** dừng trong 5 phút đầu của lượt khách thì không tính tiền. Đóng bàn trong 5 phút đầu thì tự dừng.
6. Chuyển bàn: cùng giá, cùng cách làm tròn thì đồng hồ chạy tiếp. Khác giá thì chốt đoạn cũ theo **đúng số phút** (không làm tròn lên) và chạy đoạn mới theo giá bàn mới.
7. Gộp bàn: mỗi bàn giữ đồng hồ của mình. Bàn trống có giá giờ được gộp vào thì đồng hồ của nó bắt đầu. Bàn rời nhóm tay không thì đồng hồ của nó dừng, tiền ở lại bill của nhóm. Bàn rời nhóm mang theo bill thì mang theo cả đồng hồ.
8. **Chạy tiếp** (khách chưa về): chưa thu khoản đó thì bỏ lần dừng, tính liền từ đầu. Đã thu rồi thì chạy lượt mới từ bây giờ.
9. Quên bấm dừng: chủ quán, quản lý sửa giờ kết thúc sớm hơn, phải ghi lý do, có nhật ký số cũ và số mới. Không sửa về trước lúc bắt đầu hay sau hiện tại. Sửa về đúng lúc bắt đầu là không thu. Khách đã trả thì hoàn tiền trước.
10. Khách trả = tổng món − giảm + phí dịch vụ + phụ thu + tiền giờ. Giảm giá, phí dịch vụ, tích điểm không tính trên tiền giờ. Có tiền giờ thì bàn được coi là đã dùng: phụ thu có hiệu lực, đơn hoàn tất dù không gọi món.
11. Tách bill: tiền giờ ở lại bill gốc. Dồn bill: cộng lại.
12. Báo cáo: tiền bán gồm tiền giờ, và ghi riêng "trong đó tiền giờ". Lãi gộp theo món không tính.
13. Khách quét QR thấy giá giờ trước khi gọi món, và thấy đồng hồ của bàn mình khi đã được nhận.

## Tiêu chí chấp nhận
- AC1. Giá 120.000/giờ, làm tròn 15 phút, ngồi 95 phút → tính 105 phút, 210.000. Thêm món 100.000, phí 5% → khách trả 315.000. Thu đủ mới đóng được.
- AC2. Còn đồng hồ chạy → đóng bàn, đóng bill cuối đều 409 `CLOCK_RUNNING`.
- AC3. Dừng ở phút thứ 4 → 0 đồng, đóng thành đơn hủy. Phút thứ 6, bước 60 → tính 60 phút. Đóng bàn ở phút thứ 4 → tự dừng.
- AC4. Sửa giá bàn khi đang chạy → giữ giá cũ.
- AC5. 40 phút ở bàn 60.000/giờ rồi chuyển sang 120.000/giờ thêm 50 phút (bước 60) → 40.000 + 120.000. Cùng giá → một đồng hồ. Sang bàn không tính giờ → chỉ còn 40.000.
- AC6. Gộp bàn trống có giá giờ → hai đồng hồ, dừng riêng từng cái. Tách ra tay không → tiền của nó ở lại bill nhóm.
- AC7. Dừng hai lần, hai người cùng dừng → tính một lần. Chạy tiếp hai lần → một đồng hồ.
- AC8. Chạy tiếp khi chưa thu → tính từ đầu. Đã thu → đồng hồ mới.
- AC9. Sửa giờ kết thúc: thu ngân, phục vụ → 403; thiếu lý do, giờ sai → 400; quản lý → số mới và một dòng nhật ký; đã thu → 409; đơn đã đóng → 409.
- AC10. Chỉ có tiền giờ, không món → thu được, đơn hoàn tất, có trong báo cáo. Tổng theo ngày, giờ, người vẫn bằng tiền bán.
- AC11. Quán khác, cửa hàng khác → 404. Bàn cũ → 0. Máy bản cũ sửa bàn không gửi giá giờ → giữ nguyên.
- AC12. Hết hạn gói cước vẫn dừng giờ, thu tiền và đóng bàn được.

## Lạm dụng
- **Dừng giờ sớm rồi để người quen ngồi tiếp:** mỗi lần dừng có nhật ký người dừng, giờ dừng; bàn đã dừng hiện rõ trên sơ đồ là đã dừng từ lúc nào; hay xảy ra thì có cảnh báo R12 ([RSK-2](RSK-2-canh-bao-va-bao-tin.md)).
- **Không mở bàn cho khách ngồi:** hệ thống không thấy được; quản lý nhìn sơ đồ.
- **Chuyển bàn liên tục để né mức tối thiểu:** đoạn cũ vẫn tính từng phút; lịch sử chuyển bàn có sẵn.
- **Sửa giờ cho người quen:** chỉ quản lý trở lên, có lý do, có nhật ký, không sửa được khoản đã thu.
- **Khách không biết trước:** trang khách luôn hiện giá giờ. Chưa niêm yết ở ngoài phòng thì quán phải tự làm.
- **Tenant khác:** RLS và khóa ngoại ghép như phiên bàn.

## Dữ liệu và API
V48: `dining_table.hourly_rate`, `dining_table.minute_step`; bảng `table_clock` (một dòng mỗi đoạn giờ, không xóa được); `sales_order.time_charge`.

`PUT /api/v1/stores/{storeId}/sessions/{id}/clocks/{clockId}/stopped` · `…/resumed` · `…/ended` thân `{endedAt, reason}`. Phiên bàn, sơ đồ, trang khách có thêm đồng hồ.

Thứ tự khóa không đổi: phiên bàn → bàn → đơn. Đồng hồ chỉ được đọc để ghi khi đang giữ khóa phiên bàn chính.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. ⚖️ Thuế suất của dịch vụ cho thuê phòng, karaoke, bida có thể khác món ăn, cách ghi trên hóa đơn: **chưa xác minh**, hỏi cùng L5 trước P0-14.

## Phát hành
Cột có mặc định 0. Lùi về bản cũ khi còn đồng hồ chạy thì bản cũ đóng bàn mà không thu tiền giờ: dừng hết đồng hồ trước.

## Câu hỏi còn mở
- 5 phút đầu không tính, cách tính khi chuyển bàn, có tính giảm giá trên tiền giờ không: giả định, hỏi ở P0-18.

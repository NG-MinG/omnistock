# TEN-18: Lịch sử cấu hình và quay lại

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (bảng mới, đổi mức tiền) · **Người duyệt:** chủ dự án

## Vấn đề
Đặt sai thì phải tự nhớ số cũ rồi gõ lại. Nhật ký cho biết đã đổi gì, nhưng không đủ để dựng lại: đơn web chỉ ghi vài trường, giờ nhận đơn và mức tối thiểu không có trong đó.

## Phạm vi
Làm: mỗi lần đổi cấu hình giữ lại bản trước và bản sau; xem lịch sử từng phần; trả một phần về bản cũ.

Không làm: trả cả quán về một ngày; quay lại giá món, voucher, công thức tích điểm, bàn, vai trò, nhân viên; dựng lại lịch sử trước ngày phát hành; xóa hay sửa lịch sử.

## Quy tắc
1. **Phần cấu hình** là đơn vị để lưu, trả về và chép ([TEN-17](TEN-17-chep-cau-hinh.md)):

| Phần | Theo | Ai sửa được bây giờ |
|---|---|---|
| Mức nghiệp vụ | cả quán, từng cửa hàng | Chủ quán |
| Giờ chốt ngày | cả quán | Chủ quán |
| Lý do riêng | cả quán | Chủ quán |
| Phí dịch vụ | từng cửa hàng | Chủ quán |
| Mức tự giảm giá | từng cửa hàng | Chủ quán |
| Làm tròn tiền mặt | từng cửa hàng | Chủ quán |
| Mẫu in, mỗi loại phiếu một phần | từng cửa hàng | Chủ quán, quản lý có việc này |
| Trang đặt hàng | từng cửa hàng | Chủ quán, quản lý có việc này |

2. Mỗi lần lưu làm đổi thật thì thêm **một** bản cho phần đó: trước, sau, ai, lúc nào, vì sao (tự sửa, chép, trả về). Đổi 10 mức trong một lần lưu là một bản. Gửi lại hoặc lưu mà không đổi gì thì không thêm.
3. Ghi trong **cùng transaction** với việc đổi. Nhật ký vẫn ghi như cũ; lịch sử không thay nhật ký.
4. **Trả về là một lần đổi mới.** Không xóa bản nào; trả về nhầm thì trả về lần nữa.
5. Trả về đi qua đúng đường lưu của từng phần, nên giới hạn, quyền và nhật ký áp như khi sửa tay.
6. Trước khi trả về phải xem chỗ khác nhau giữa **bây giờ** và bản được chọn. Riêng mức nghiệp vụ bỏ chọn được từng dòng; phần khác trả về nguyên khối vì các trường ràng buộc nhau.
7. Đã xem mà phần đó vừa bị người khác đổi: từ chối, bắt xem lại.
8. Mức trong bản cũ mà phần mềm không còn, hoặc nay ngoài giới hạn: bỏ qua và nói tên, không tự sửa thành số gần nhất.
9. Trang đặt hàng: trả về **không** đụng công tắc nhận đơn và đường dẫn trang. Trả về cấu hình tháng trước không được tự mở cửa nhận đơn.
10. Chỉ có tác dụng từ lúc trả về. Bill đang mở giữ phí dịch vụ lúc mở bàn; giao dịch đã ghi không đổi.
11. Chỉ **chủ quán** xem lịch sử và trả về, vì trong đó có ngưỡng cảnh báo mà quản lý không được thấy.
12. Lịch sử bắt đầu từ ngày phát hành. Phần chưa đổi lần nào thì ghi rõ "Chưa đổi từ …", và dẫn sang Nhật ký cho chuyện cũ hơn.

## Luồng chính
1. Chủ quán đổi mức giảm giá của thu ngân từ 5% thành 50% vì gõ nhầm.
2. Vào Thiết lập, menu "…" → **Lịch sử**. Lọc theo cửa hàng và phần, thấy dòng trên cùng "Mức tự giảm giá, 5% → 50%".
3. Mở dòng đó, bấm **Trả về bản trước**, xem "Thu ngân: 50% → 5%", xác nhận. Lịch sử có thêm một dòng "Trả về".

## Tiêu chí chấp nhận
- AC1. Đổi từng phần trong bảng qua đường lưu của nó → có đúng một bản với trước, sau, người, giờ. Test đi hết danh sách phần, nên thêm phần mới mà quên ghi thì đỏ.
- AC2. Lưu hỏng, gửi lại, lưu không đổi → không thêm bản.
- AC3. Trả về bản trước → giá trị đang dùng khớp bản đó; có một bản mới loại "trả về"; nhật ký có dòng của phần đó và dòng `CONFIG_RESTORED`.
- AC4. Trả về rồi trả về lại bản vừa bỏ → như chưa từng trả về.
- AC5. Gửi lại cùng mã yêu cầu → không trả về lần hai, kể cả khi sau đó đã đổi tiếp.
- AC6. Xem xong, người khác lưu phần đó, rồi mới bấm → 409 `CONFIG_CHANGED`, không đổi gì. Test ép hai người chạy cùng lúc.
- AC7. Mức nghiệp vụ: bỏ chọn một dòng thì chỉ dòng đó giữ giá trị hiện tại.
- AC8. Bản cũ có mức nay không còn hoặc ngoài giới hạn → các mức khác vẫn trả về, kết quả nêu tên mức bị bỏ qua.
- AC9. Trang đặt hàng đang tắt nhận đơn, trả về bản lúc đang nhận → vẫn tắt; đường dẫn không đổi.
- AC10. Đổi phí dịch vụ rồi trả về khi bàn đang mở → bill đó giữ mức lúc mở bàn.
- AC11. Quản lý, vai trò khác, đại lý đang được cho xem → 403. Bản của tenant khác → 404. Bản của cửa hàng này không trả về được cho cửa hàng khác.
- AC12. Tầng database: role ứng dụng không sửa, không xóa được bản nào; không đọc được bản của tenant khác.
- AC13. Danh sách phân trang theo con trỏ, số câu lệnh không tăng theo số dòng.

## Ca lỗi
- **Mất mạng khi trả về:** bấm lại cùng mã, AC5.
- **Tính phí theo km mà máy chủ không còn nối bản đồ:** từ chối `MAPS_NOT_READY`, không đổi gì.
- **Quán bị khóa hay chỉ xem:** không trả về được, như mọi lệnh ghi.

## Lạm dụng
- **Quản lý sửa mẫu in, trang đặt hàng rồi sửa lại để xóa dấu:** cả hai lần đều còn trong lịch sử và nhật ký.
- **Chủ quán, hay người mượn máy chủ quán, nới mức giảm giá, giảm giá cho người quen rồi trả về:** F-04 không bị che: hai lần đổi đều có giờ và tên, giao dịch giữa hai lần vẫn còn.
- **Quản lý dò ngưỡng cảnh báo qua lịch sử:** quy tắc 11.
- **Đại lý:** đường dẫn mới mặc định không cho xem.
- **Khách:** không có đường nào tới. **Tenant khác:** RLS và khóa ngoại ghép.

## Dữ liệu và API
- `V91`: `config_version` (`tenant_id`, `id`, `store_id` trống là cả quán, `part`, `before`, `after` kiểu `jsonb`, `cause`, `actor_id`, `changed_at`). RLS ép buộc, khóa ngoại ghép tới `store`, chỉ `SELECT` và `INSERT`. Chỉ mục theo phần và theo thời gian. Mã yêu cầu trả về là `id` của bản mới, nên gửi lại bị chặn bằng khóa chính.
- Module `tenancy` mở giao diện `ConfigPart`: tên phần, đọc, áp. `ordering`, `payment`, `printing`, `webshop` tự khai báo phần của mình, theo cách `TrainingSetup` đang làm. Không module nào đọc bảng của module khác.
- `GET /api/v1/config-versions?storeId&part&after` · `GET /api/v1/config-versions/{id}/difference` · `PUT /api/v1/config-restores/{id}`, gửi kèm bản được chọn và **dấu** của giá trị đang dùng lúc xem (quy tắc 7)
- Bản có `null` nghĩa là "theo mức ở trên", khác với 0.
- Lịch sử **không** chép sang quán tập huấn.

## Dữ liệu cá nhân và pháp lý
Có mã người đổi, cùng mục đích với nhật ký. Trang đặt hàng có vị trí của cửa hàng, không có dữ liệu khách. Mẫu in có thể chứa chữ chủ quán tự gõ. Giữ bao lâu: **chưa xác minh**, theo quyết định chung cho nhật ký.

## Phát hành
Migration chỉ thêm bảng. Bản cũ chạy được trên database mới, nhưng thay đổi làm trên bản cũ không có trong lịch sử: khi tiến lại, bản kế tiếp vẫn ghi đúng "trước" vì đọc từ giá trị thật. Theo dõi: số lần trả về mỗi quán, để biết phần nào hay bị đặt sai.

## Khác với bản duyệt
- **Trả về** nghĩa là về đúng lúc **ngay trước** lần đổi được chọn, nên lần đổi cũ nhất cũng trả về được.
- Trả về trang đặt hàng cũng giữ công tắc **nhận đặt trước**.
- Lịch sử trống ghi "Chưa có lần đổi nào được ghi", không nêu ngày, kèm đường sang Nhật ký.
- Dùng lại mã của lần trả về khác thì bị từ chối (`RESTORE_REUSED`).

## Câu hỏi còn mở
- Có nên thêm công thức tích điểm vào đợt sau không? Tạm: chưa, vì hạng và đợt có ngày riêng, trả về dễ mở lại đợt đã hết.

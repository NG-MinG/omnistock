# TEN-9: Thiết lập theo quán và theo cửa hàng

**Trạng thái:** Đã phát hành (chưa có quán thật) · **Mức rủi ro:** Đỏ (đổi ngưỡng cảnh báo, quyền hủy món, ngày kinh doanh) · **Người duyệt:** AI duyệt theo ủy quyền của chủ dự án 25/12/2026, chờ người review

## Vấn đề

Khoảng 45 con số nghiệp vụ nằm cố định trong mã: đơn web chờ 30 phút, khách quét QR gọi tối đa 1.000.000đ mỗi lượt, cảnh báo từ 100.000đ, trả hàng trong 30 ngày. Quán cà phê, quán bida, cửa hàng quần áo không giống nhau, mà không ai đổi được. Giờ chốt ngày cũng cố định 04:00, trái với `docs/08` mục 7.

## Phạm vi

Làm: một danh mục mức đặt được, có giá trị mặc định và giới hạn; đặt cho cả quán hoặc riêng từng cửa hàng; giờ chốt ngày; ẩn phần không dùng; màn Thiết lập.

Không làm: quyền theo vai trò tự định nghĩa (nay ở [TEN-11](TEN-11-vai-tro-rieng.md)); mức theo khung giờ; mức của nền tảng (gói cước, hoa hồng, tập huấn, chặn dội request).

## Quy tắc

1. Mức có hiệu lực = mức riêng của cửa hàng, không có thì mức của cả quán, không có nữa thì mặc định. Mặc định bằng số đã chạy trước đó, nên quán đang dùng không bị đổi gì.
2. Chỉ chủ quán đổi được. Quản lý xem được, trừ ngưỡng cảnh báo: họ có thể là người bị báo. Vai trò khác chỉ nhận vài mức màn hình của họ cần.
3. Mỗi mức có giới hạn dưới và trên, kiểm ở máy chủ. Một mức sai thì cả phiếu không lưu.
4. Mỗi lần đổi là một dòng nhật ký: mức nào, ở đâu, từ bao nhiêu, thành bao nhiêu. Gửi lại không ghi thêm.
5. Mức áp cho việc xảy ra từ lúc đổi. Đơn web đã gửi giữ giờ hết hạn cũ. Cảnh báo đã có giữ nguyên.
6. Thông tin khách chỉ giữ ngắn lại được (7 tới 30 ngày), không dài hơn. ⚖️
7. **Không tắt được:** người xin không tự duyệt, đếm két trước khi thấy số hệ thống, nhật ký, khách báo bill sai, nhân viên báo tin. Không có mức nào giấu doanh thu.
8. **Giờ chốt ngày** đặt cho cả quán, từ 0 tới 11 giờ. Ngày kinh doanh được ghi vào từng dòng lúc phát sinh, nên đổi giờ không làm số cũ nhảy sang ngày khác.
9. **Ẩn phần không dùng** chỉ bỏ khỏi menu của cửa hàng đó. Dữ liệu còn nguyên, đường dẫn cũ vẫn mở được: đây là gọn màn hình, không phải phân quyền.
10. **Không bắt buộc ghi "đã mang ra"** (mặc định từ [TEN-12](TEN-12-nhip-lam-viec.md)): đóng bàn thì tự ghi cho mọi món còn lại. Vẫn phải thu đủ tiền.
11. **Quyền nhân viên** (bổ sung 25/12/2026, mức Đỏ, AI duyệt theo ủy quyền, chờ người review). Mặc định giữ nguyên cách cũ:
    - *Khoản chi nhỏ khỏi chờ duyệt*, mặc định 0 (khoản nào cũng chờ). Chỉ áp cho "chi khác" không gắn nhà cung cấp, và tổng các khoản tự chi trong một ca không quá mức riêng. Nộp két, thu khác, trả nhà cung cấp luôn chờ duyệt. Khoản tự chi vẫn trừ vào số phải có, vẫn hiện tên và lý do, có nhật ký `CASH_SPENT_WITHIN_LIMIT`.
    - *Bếp được duyệt hủy món chưa nấu*, mặc định bật. Tắt thì mọi yêu cầu hủy chờ chủ hoặc quản lý.
    - *Quản lý được đổi giá bán*, mặc định bật, chung cả quán. Tắt thì quản lý vẫn sửa tên, ảnh, nhóm, báo hết, nhưng giá món, giá riêng của cửa hàng, giá theo kênh, giá tùy chọn và món mới do chủ đặt (409 `PRICE_BY_OWNER`). Chặn cả món mới, vì tạo món giống hệt với giá khác cũng là đổi giá.

Danh mục đầy đủ, mặc định và giới hạn: `Setting.java` là nguồn duy nhất.

## Tiêu chí chấp nhận

- AC1. Cửa hàng theo mức của quán tới khi có mức riêng; bỏ mức riêng thì theo quán; bỏ cả hai thì về mặc định.
- AC2. Mặc định của mọi mức nằm trong giới hạn của nó.
- AC3. Gửi lại không ghi gì; đổi thật thì có đúng một dòng nhật ký.
- AC4. Một mức ngoài giới hạn: từ chối cả phiếu, không lưu phần nào.
- AC5. Quản lý, thu ngân không đổi được; quản lý không thấy ngưỡng cảnh báo và cửa hàng khác.
- AC6. Quán khác không đọc, không ghi được.
- AC7. Đổi giờ chốt từ 4 sang 6: lần đặt lúc 05:00 ghi sau đó thuộc hôm trước, lần ghi trước đó giữ ngày cũ.
- AC8. Mức mới có hiệu lực thật ở: hoàn tác của bếp, đóng bàn, gọi món qua QR, cảnh báo, hủy trước duyệt sau.
- AC9. Quán tập huấn chép cả thiết lập.
- AC10. Khoản chi trong mức có hiệu lực ngay và có nhật ký; vượt mức mỗi khoản, vượt tổng của ca, có nhà cung cấp, hoặc không phải chi khác thì chờ duyệt. Gửi lại không cộng hai lần.
- AC11. Tắt quyền duyệt của bếp thì bếp nhận 409 `NEEDS_MANAGER`, quản lý duyệt được.
- AC12. Tắt quyền đổi giá thì quản lý bị từ chối ở cả năm chỗ có giá, vẫn sửa được phần khác; chủ đổi được.

## Ca lỗi

Hai người cùng đổi một mức: người sau thắng, nhật ký có cả hai. Cùng tạo mức lần đầu: ràng buộc duy nhất ở database, người sau nhận 409.

## Lạm dụng

- **Chủ quán bị chiếm tài khoản rồi tắt cảnh báo:** vai trò chủ quán bắt buộc hai lớp (TEN-1); nhật ký có neo ngoài (RSK-1).
- **Quản lý nới mức cho mình:** không có quyền đổi.
- **Nhân viên dò ngưỡng để hủy sát dưới mức:** API không trả ngưỡng cảnh báo cho ai ngoài chủ quán.
- **Thu ngân chia một khoản lớn thành nhiều khoản nhỏ để khỏi duyệt:** chặn bằng tổng mỗi ca. Còn lại: mỗi ca mất tối đa đúng mức chủ đã đặt, và chủ vẫn thấy từng khoản ở bản Trong ngày.
- **Đại lý:** không có đường vào; lúc vào hỗ trợ (PAR-2) cũng không thấy.

## Dữ liệu và API

`setting_value` (RLS, một dòng mỗi mức mỗi nơi; `value` trống là đã trả về), `tenant.day_closes_at`. V50.
`GET/PUT /api/v1/settings` · `PUT /api/v1/day-close` · `GET /api/v1/stores/{id}/rules`.

Thêm một mức: thêm dòng ở `Setting`, đọc bằng `Settings.at(storeId)`, thêm chữ ở `setting-text.ts`. Không phải đổi database.

## Câu hỏi còn mở

- Đổi giờ chốt về muộn hơn ngay trong khoảng giữa hai giờ thì "hôm nay" lùi một ngày tới giờ chốt mới. Chấp nhận; màn hình khuyên đổi lúc đã đóng cửa.
- Các mức mặc định của cảnh báo vẫn là giả định, cần số liệu thật.

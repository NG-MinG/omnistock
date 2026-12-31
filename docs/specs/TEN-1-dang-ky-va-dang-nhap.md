# TEN-1: Mở quán, mời nhân viên, đăng nhập

**Trạng thái:** Chủ dự án cho tiếp tục 22/12/2026. API đã code, đạt AC1–AC7 và AC9 (`PeopleIT`, `StoreApiTest`). AC8 thêm 23/12/2026 (`SecondFactorIT`, `e2e/second-factor.spec.ts`). AC10–AC12 (tên nhân viên) thêm cùng ngày, đạt (`PeopleIT`). Chờ một người trong đội đọc từng dòng · **Mức rủi ro:** Đỏ

## Vấn đề
Lúc viết đặc tả, lõi cần token có sẵn `tenant_id`, `roles`, `store_ids`, nhưng chưa có gì tạo ra quán, nhân viên hay token đó. Ngoài ra quyền nằm trong token nên nhân viên vừa nghỉ vẫn dùng được tới khi token hết hạn (vi phạm F-36), và một người làm ở hai quán không có cách chọn quán.

## Phạm vi
Làm: tạo quán, mời và ngừng nhân viên, gán vai trò và cửa hàng, đăng nhập Keycloak, MFA cho chủ quán.
Không làm: đăng nhập khách mua hàng, PIN trên POS (TEN-3), cổng partner (PAR-1), gói cước (TEN-4).

## Quyết định

**D1. Quyền nằm trong database, không nằm trong token.** *(đề xuất)*
Keycloak chỉ trả lời "đây là ai" (`sub`). Bảng `membership` trả lời "người này được làm gì ở quán nào". Mỗi request, client gửi header `X-Tenant-ID` để **chọn** quán; server mở ngữ cảnh quán đó rồi tìm membership còn hiệu lực của `sub`. Không có thì 403.
- Được: ngừng nhân viên có hiệu lực ngay ở request kế tiếp; một người làm nhiều quán; không cần đồng bộ quyền sang Keycloak.
- Mất: thêm một truy vấn theo khóa chính mỗi request.
- Header chỉ là lựa chọn và luôn bị đối chiếu, nên gửi quán khác thì chỉ nhận 403. Bỏ bước đối chiếu này là lộ dữ liệu, nên phải có test riêng.
- Phương án còn lại: giữ quyền trong token sống 5 phút. Đơn giản hơn nhưng thu hồi trễ tối đa 5 phút và khó cho người làm nhiều quán.

**D2. Chưa cho tự đăng ký.** *(đề xuất cho P0–P1)*
Chỉ người vận hành Omnistock tạo quán, sau khi kiểm tra người đại diện và mã số thuế. Giảm F-31, F-33, và chưa phải làm luồng xác thực tự động. Tự đăng ký xem lại ở P2.

**D3. Một realm Keycloak** cho nhân viên, partner và người vận hành. Khách mua hàng không nằm trong đó.

**D4. Hai lớp: Keycloak hỏi mã, API quyết định ai bắt buộc.** *(thêm 23/12/2026)*
Vai trò chủ quán nằm trong database (D1) nên Keycloak không biết ai là chủ quán để tự ép.
- API chỉ nhận chủ quán, người vận hành và người nhận lời mời làm chủ quán khi token có dấu hiệu đã qua lớp hai: `acr = 2`, hoặc `amr` có `otp`. Thiếu thì trả 403 `SECOND_FACTOR_REQUIRED`. Thiếu mã khác với thiếu quyền, để web biết đường dẫn người dùng đi cài.
- Web xin Keycloak mức 2 (`acr_values=2`). Chưa có mã thì Keycloak bắt cài ứng dụng tạo mã và đưa 12 mã dự phòng.
- Ai đã cài mã thì **lần đăng nhập nào cũng bị hỏi**, kể cả khi ứng dụng không xin. Phiên đăng nhập sống tối đa 10 giờ.
- Nhân viên thường không bị ép: nhiều người dùng chung máy ở quầy, và không ai trong số họ đọc được hơn phần việc của mình.
- Dùng ứng dụng tạo mã (TOTP), không dùng SMS: không tốn phí, không bị chiếm SIM.

Đường lách đã thử trên Keycloak 26.8.4 thật, và cách chặn:

| Kẻ gian có | Cách lách | Chặn bằng |
|---|---|---|
| Hộp thư của chủ quán | "Quên mật khẩu" mặc định cho cài lại mã | Luồng quên mật khẩu riêng, không đụng tới mã, đổi xong phải đăng nhập lại |
| Phiên mở bằng mật khẩu từ trước khi chủ quán cài mã | Xóa mã qua API tài khoản có sẵn của Keycloak (thử: xóa được) | Tắt hai client `account`, `account-console` |
| Như trên | Tự gắn thêm điện thoại, tạo mã dự phòng mới | `max_auth_age = 0`: hỏi lại cả mật khẩu lẫn mã cũ |

Chưa chặn được: kẻ biết mật khẩu **trước khi** chủ quán cài mã lần đầu có thể cài điện thoại của mình. Giảm bằng cách bắt cài ngay lúc nhận lời mời, khi quán chưa có dữ liệu.

Mất điện thoại: dùng mã dự phòng, rồi chọn "Thêm điện thoại nhận mã". Mất cả hai: người vận hành xác minh danh tính rồi xóa mã trong trang quản trị Keycloak (`infra/keycloak/README.md`).

**D5. Quán đặt tên cho nhân viên.** *(thêm 23/12/2026)*
Trước đây ca, phiếu duyệt, cảnh báo chỉ hiện phần trước @ của email, chủ quán khó nhận ra ai.
- Tên không bắt buộc, tối đa 100 ký tự, nhập khi mời hoặc sửa sau. Ai quản được người đó thì sửa được; nhân viên và quản lý không tự đổi tên mình.
- Chưa đặt thì vẫn hiện phần trước @. Hai người trùng tên (không kể hoa thường) thì hiện kèm email.
- Đổi tên không đổi người: mọi bản ghi gắn với `user_id`. Đổi tên để đổ việc cho người khác thì nhật ký còn tên cũ và người đổi.
- Không lấy tên từ Keycloak, vì ở đó người dùng tự đặt được.

## Luồng chính
1. Người vận hành tạo quán: tên, mã số thuế, email chủ quán. Đại lý mở quán: [PAR-1](PAR-1-cong-dai-ly.md). Tạo lại lời mời chủ quán thì mọi lời mời làm chủ trước đó hết hiệu lực.
2. Hệ thống tạo quán, cửa hàng đầu tiên và lời mời `OWNER`, trong một transaction.
3. Chủ quán mở link (dùng một lần, hết hạn 72 giờ), đăng nhập Keycloak, bật MFA, trở thành chủ quán.
4. Chủ quán mời nhân viên với vai trò và cửa hàng. Nhân viên nhận lời theo cùng cách.
5. Chủ quán ngừng nhân viên: có hiệu lực ngay.

## Tiêu chí chấp nhận
- AC1. Gửi `X-Tenant-ID` của quán mình không thuộc về → 403, không khác gì quán không tồn tại.
- AC2. Ngừng nhân viên → request kế tiếp với token còn hạn → 403.
- AC3. Người thuộc hai quán chỉ có đúng vai trò của quán đang chọn.
- AC4. Lời mời dùng lần hai, hết hạn, hoặc đăng nhập bằng email khác → từ chối.
- AC5. Tạo quán gửi lại hai lần → một quán. Trùng mã số thuế → báo người vận hành, không tự gộp.
- AC6. Không thể ngừng hoặc hạ quyền chủ quán cuối cùng, kể cả khi hai chủ quán ngừng nhau cùng lúc.
- AC7. Quản lý không mời được chủ quán, không tự nâng quyền mình.
- AC8. Chủ quán, người vận hành chưa bật MFA → không vào được:
  - a. Chủ quán, người vận hành chỉ có mật khẩu → 403 `SECOND_FACTOR_REQUIRED` ở mọi đường của quán và của vận hành. Nhân viên thường vẫn vào được.
  - b. Nhận lời mời làm chủ quán mà chưa qua lớp hai → từ chối, lời mời còn nguyên để dùng lại.
  - c. Được nâng lên chủ quán giữa chừng → bị đòi mã ngay ở request kế tiếp.
  - d. Web dẫn đi cài mã rồi quay về đúng trang đang mở, không mất lời mời.
  - e. Phiên chỉ có mật khẩu không thêm, không xóa được mã; quên mật khẩu không bỏ được mã.
- AC9. Mọi thao tác trên có nhật ký; mã lời mời không nằm trong nhật ký.
- AC10. Tên nhập khi mời hiện sau khi nhận lời; đổi quyền không mất tên; mời lại không ghi tên thì giữ tên cũ; đổi tên có nhật ký tên cũ và mới.
- AC11. Tự đổi tên mình (không phải chủ quán), đổi tên người mình không quản, hoặc người quán khác → 404. Tên quá dài hoặc có ký tự ẩn → 400.
- AC12. Hai người trùng tên → hiện kèm email ở mọi nơi.

## Dữ liệu
- `membership (tenant_id, user_id, name, role, status)` (cột `name` ở V15), `membership_store (tenant_id, user_id, store_id)`; RLS và khóa ghép.
- `invitation`: chỉ lưu **băm** của mã.
- Danh sách "quán của tôi" cần đọc xuyên quán: thêm policy chỉ đọc theo `user_id = current_user_id()`. Đây là ngoại lệ đầu tiên của quy tắc tenant, cần review kỹ; ngoại lệ thứ hai là danh sách quán cho người vận hành ([TEN-5](TEN-5-tam-khoa-quan.md)).
- `tenant` thêm mã số thuế, trạng thái, partner.
- Người vận hành: vai trò lấy từ Keycloak, đường dẫn `/api/v1/platform/**` riêng, không đọc được đơn hay khách của quán.

## Lạm dụng
Đoán mã mời (256 bit, giới hạn tần suất) · chuyển tiếp link mời (đối chiếu email đã xác minh) · nhân viên cũ (AC2, F-36) · quán ma (D2, F-31) · người vận hành lạm quyền (nhật ký, không có quyền đọc dữ liệu quán).

## Dữ liệu cá nhân
Họ tên, email, số điện thoại nhân viên; mã số thuế và người đại diện. Không chụp giấy tờ tùy thân ở giai đoạn này.

## Giới hạn tần suất (thêm 22/12/2026, chờ người review vì chạm bộ lọc bảo mật)
Mỗi phút: 600 yêu cầu một tài khoản, 6.000 một quán, 10 lần thử nhận lời mời một tài khoản. Vượt thì 429 kèm `Retry-After`, không chạm database.
- Phần của quán chỉ tính sau khi biết người gọi thuộc quán, nên người ngoài không làm quán hết lượt.
- Đếm trong bộ nhớ từng máy. Chạy hai bản API thì mức thực tế gấp đôi; lúc đó chuyển sang Valkey.
- Người chưa đăng nhập: Traefik giới hạn theo IP; dò mật khẩu: Keycloak khóa tạm.
- Mật khẩu phổ biến bị chặn theo `infra/keycloak/common-passwords.txt`.

Kiểm bằng `RequestLimitsTest`, `RequestLimitIT`.

## Câu hỏi còn mở
- Gửi email bằng dịch vụ nào? Tạm thời người vận hành và chủ quán tự sao chép link mời.

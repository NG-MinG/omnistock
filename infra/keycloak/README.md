# Keycloak

## Danh sách mật khẩu bị chặn

`common-passwords.txt` dùng cho luật `passwordBlacklist` của Keycloak (không phân biệt hoa thường). Gồm:

- Mật khẩu từ 10 ký tự trong `xato-net-10-million-passwords-100000.txt` của [SecLists](https://github.com/danielmiessler/SecLists) (giấy phép MIT), tải ngày 22/12/2026.
- Mẫu hay gặp ở quán Việt Nam do ta thêm: `matkhau123`, `quancafe2026`…

Local và staging gắn cùng file này. Đổi file thì phải khởi động lại Keycloak. Realm chỉ được nhập ở lần chạy đầu; môi trường đang chạy phải sửa luật mật khẩu trong trang quản trị Keycloak.

## Xác thực hai lớp

Luồng nằm trong `infra/local/keycloak/omnistock-realm.json` và `infra/staging/realm.json`; lý do từng thiết lập ở [TEN-1, D4](../../docs/specs/TEN-1-dang-ky-va-dang-nhap.md). `node infra/keycloak/check-realms.ts` (chạy trong `pnpm lint`) báo khi hai file lệch nhau.

**Môi trường đã chạy từ trước ngày 23/12/2026** không tự nhận luồng mới. Chưa có dữ liệu thật thì xóa realm rồi khởi động lại để nhập lại. Đã có người dùng thật thì **đổi Keycloak trước, triển khai API sau**; làm ngược lại thì chủ quán bị chặn mà không có chỗ cài mã.

### Chủ quán mất cả điện thoại lẫn mã dự phòng
1. Xác minh đúng người: gọi lại số điện thoại trong hợp đồng (hệ thống chưa lưu số này), đối chiếu mã số thuế và một chi tiết chỉ chủ quán biết. Không làm theo yêu cầu chỉ qua email hay tin nhắn, vì hộp thư có thể đã bị chiếm.
2. Trong trang quản trị Keycloak, realm `omnistock`: Users → tìm email → Credentials → xóa mục Otp và Recovery codes; Sessions → Logout all sessions.
3. Ghi lại ai yêu cầu, ai làm, lúc nào. Báo mọi chủ quán khác của quán đó.
4. Chủ quán đăng nhập lại, web dẫn đi cài mã mới.

## Giao diện đăng nhập

`themes/omnistock` chỉ đổi màu, chữ và lời nhắn tiếng Việt, dựa trên `keycloak.v2`. Không chép template của Keycloak, nên nâng cấp Keycloak chỉ cần chạy `make e2e` và xem ảnh của `login-look.spec.ts`. Font Inter theo giấy phép OFL, kèm trong `resources/fonts`.

Realm đã chạy từ trước không tự đổi: vào Realm settings → Themes → Login theme, chọn `omnistock`.

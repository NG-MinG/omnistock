# 10. Môi trường và phát hành

## 1. Ba môi trường

| | Local | Staging | Production |
|---|---|---|---|
| Dựng bằng | `make up`, `make run` | Ansible + [compose](../infra/staging/compose.yaml) | **Chưa dựng** |
| Đăng nhập | Keycloak có sẵn tài khoản thử | Keycloak, không có tài khoản sẵn | |
| Dữ liệu | Tự tạo | Giả, không chép dữ liệu thật | |
| Tài liệu API | Có | Không | Không |
| Ai được vào | Dev, AI agent | Dev, AI agent | Chỉ người vận hành |

Cùng một image chạy ở mọi nơi, khác nhau bằng biến môi trường. Chỉ có một profile là `local`.

## 2. Bắt đầu trên máy mới

Cần Docker và JDK 25. Không cần cài Maven.

```bash
make up        # PostgreSQL, Keycloak, hộp thư thử
make run       # API ở localhost:8080
make web       # web quản trị ở localhost:5173
make smoke     # mở cửa sổ khác: đi hết luồng mở quán → nhận lời mời → tạo hàng
```

| Địa chỉ | Là gì |
|---|---|
| http://localhost:8080/swagger-ui.html | Tài liệu API. Lấy token: `make token U=chu.quan` |
| http://localhost:5174 | Trang khách đặt hàng, cần `make web-guest`. Lấy đường dẫn: web quản trị, Đơn web, Trang đặt hàng |
| http://localhost:8181 | Keycloak, quản trị `admin` / `local-only` |
| http://localhost:8125 | Hộp thư nhận mọi email gửi ra |
| http://localhost:3000 | Grafana: log, metric, trace. Cần `make up-all`, rồi chạy API bằng `OTLP_ENABLED=true make run` |

**Chạy ngầm.** `make run` tắt theo cửa sổ terminal. Muốn API sống tiếp: `make start`, `make stop`, `make restart`, xem bằng `make status`, `make logs`. `make update` lấy code mới nhất của nhánh đang đứng rồi chạy lại. Máy chạy sau tên miền thì đặt `OIDC_ISSUER_URI` trong `.env.local` một lần. Vẫn là cấu hình máy cá nhân, không tự bật lại khi máy khởi động lại; quán thật dùng bộ ở mục 4.

**Máy đã chạy bản trước 31/12/2026.** Bản đó dùng tên cũ cho database, role, realm và cả tệp migration, nên database cũ không chạy tiếp được với code này (Flyway báo lệch checksum). Máy dev: dừng bộ Docker tên cũ rồi `make up`, dữ liệu cũ vẫn nằm trong volume cũ. Máy chủ có dữ liệu thật: phải đổi tên role, database và sửa checksum trước, **chưa có công cụ cho việc này**.

**Dữ liệu mẫu.** `make demo` tạo mỗi lĩnh vực một quán (phở, cà phê, karaoke, tạp hóa, thời trang, mỹ phẩm, điện máy, vật liệu, salon, bán lẫn cả hai) và một đại lý, có hàng, khách, kho, bảy ngày bán và vài đơn đang dở. Chủ là `chu.quan`, thu ngân là `thu.ngan`. Chạy lại thì quán đã có được bỏ qua.

**Chạy test không lẫn quán mẫu.** `make e2e` và `make guide` tạo hàng trăm quán mỗi lần và cần cổng 5173 trống. Muốn giữ quán mẫu và `make web` đang mở: `make run-test` (API thứ hai ở cổng 8090, database `omnistock_test` tự tạo), rồi `make e2e-aside`, `make guide-aside`; chọn bài bằng `ARGS=`. `make preview` dùng cổng riêng 5183, 5184 nên lúc nào cũng chạy được.

**Dọn quán rác.** Nếu lỡ chạy test trên database chính, hoặc chạy các kịch bản nghiệm thu, muốn dọn: tắt API, `make db-fresh` (đổi tên database cũ, tạo bản trống, không xóa gì), `make run`, rồi `make demo`. Tài khoản Keycloak do test tạo vẫn còn. Sau khi thay database, `make audit-check` báo lệch với các mốc neo của bản cũ là đúng; chỉ kiểm bản mới thì thêm `ARGS=--from=2026-12-28T12:00:00Z` (giờ thay database).

Tài khoản thử (mật khẩu `local-only`): `van.hanh` (người vận hành), `chu.quan`, `thu.ngan`. Hai tài khoản đầu bị hỏi thêm mã 6 số: `make otp U=chu.quan`. Gõ `make` để xem mọi lệnh.

## 3. Đường đi của một thay đổi

1. PR → CI chạy `make verify`: biên dịch với Error Prone, test, PostgreSQL thật, ranh giới module, độ phủ, định dạng.
   Web: `make web-check`, test trình duyệt qua Keycloak, API, PostgreSQL thật (`make e2e`), client phải khớp OpenAPI.
2. Build image, rồi quét: khóa bị lộ (gitleaks), lỗi cấu hình và lỗ hổng đã có bản vá (Trivy), Dockerfile, workflow. Chạy y hệt ở máy bằng `make scan`.
3. Vào `main` → đẩy image `sha-<commit>` lên GHCR. Không có nhãn `latest`.
4. **Người** bấm triển khai staging:
   ```bash
   ansible-playbook -i <inventory> infra/ansible/staging.yml -e api_image=ghcr.io/<tổ chức>/omnistock-api:sha-<commit> -e web_image=ghcr.io/<tổ chức>/omnistock-web:sha-<commit>
   ```
   Playbook sao lưu trước, đổi bản, chờ tới khi khỏe. Inventory phải có `order_host`: tên miền trang khách đặt hàng, in vào mọi mã QR nên không đổi được sau khi quán đã dán.
5. **Lùi lại:** chạy lại với `api_image`, `web_image` cũ. Chỉ an toàn khi migration theo kiểu mở rộng rồi thu hẹp. Không sửa migration đã chạy. Mỗi lần build, `UpgradeIT` nâng cấp một database có sẵn dữ liệu của mười quán giả (chụp ở V29, `apps/api/src/test/resources/upgrade/`) lên bản mới nhất: không mất dòng, bảng nào cũng còn ép RLS. Sau mỗi đợt phát hành lớn thì chụp thêm một mốc mới, giữ mốc cũ.

**Trang giới thiệu** (`apps/landing`) chưa nằm trong staging. Khi có tên miền: `SITE_URL=… CONTACT_PHONE=… CONTACT_ZALO=https://zalo.me/… CONTACT_EMAIL=… CONTACT_COMPANY=… CONTACT_ADDRESS=… PILOT_FORM=true SITE_INDEX=true pnpm --filter @omnistock/landing build` rồi đưa thư mục `dist` lên. Máy chủ gửi đúng CSP ở `apps/landing/astro.config.ts` (có `script-src 'self'; media-src 'self'; connect-src 'self'`) và phải trả được từng đoạn (`Accept-Ranges`) cho `/media/*.mp4`, nếu không Safari không phát phim. Nén gzip hoặc brotli cả `/stalls/*.bin` (hình khối của cảnh 3D, máy chủ thường không tự nén loại tệp này). Thiếu cả số điện thoại, Zalo lẫn email thì build dừng; `PILOT_FORM=true` thì form gửi thẳng vào hệ thống ([LND-1](specs/LND-1-luu-dang-ky-chay-thi-diem.md)), khi đó tên miền của trang phải chuyển `/api/v1/public/pilot-requests/` tới API và **không** chuyển đường `/api/` nào khác; thiếu thì form chỉ soạn tin để tự gửi; pháp nhân và địa chỉ có thì mới hiện; thiếu `SITE_INDEX=true` thì trang tự báo không cho tìm kiếm.

Dependabot mở PR cập nhật thư viện, image, action mỗi tuần. Action ghim theo SHA.

## 4. Staging

- Chỉ Traefik mở cổng. `/actuator`, tài liệu API, trang quản trị Keycloak không ra internet; vào quản trị bằng `ssh -L 8081:localhost:8081 <máy>`.
- Database nằm ở mạng nội bộ, không ra được internet. API chạy không root, ổ đĩa chỉ đọc.
- Biến cần có: [.env.example](../infra/staging/.env.example). Giá trị lấy từ Infisical hoặc ansible-vault; dùng chữ và số để tránh lỗi ký tự đặc biệt.
- Thẻ xem trước khi dán đường dẫn đặt hàng (CHN-9): tên miền trang đặt hàng phải chuyển `/s/<mã>` tới `/api/v1/public/share/<mã>` của API, giữ nguyên tham số (staging: `infra/staging/routes.yaml`; Vercel: `apps/storefront/vercel-output.ts`), và API cần `ORDER_ORIGIN` là địa chỉ trang đó, không có `/` ở cuối. Thiếu `ORDER_ORIGIN` thì thẻ không có ảnh.
- Phí giao theo km cần hai biến: `MAPS_KEY` (khóa máy chủ TrackAsia) và `MAPS_QUOTE_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự, mọi bản API dùng chung; tạo bằng `openssl rand -base64 48`). Có khóa mà thiếu chuỗi này thì API không khởi động. Để trống cả hai thì cửa hàng chỉ đặt phí theo khu vực. Trên máy của mình: chép [.env.example](../.env.example) ở thư mục gốc thành `.env.local` rồi điền `MAPS_KEY`; `make run` tự đọc, tự tạo chuỗi ký nếu thiếu. Khi test: `make run-test` trỏ sang bản đồ giả do test tự mở.
- Log JSON ra stdout. Bật `OTLP_ENABLED` để gửi trace, metric về OpenObserve.

## 5. Sao lưu

- Container `backup` sao lưu mỗi 24 giờ, giữ 14 ngày, **trên cùng máy**.
- `restore-check.sh` khôi phục bản mới nhất vào database tạm, kiểm chuỗi băm nhật ký và RLS. Đặt lịch chạy mỗi tuần; thoát khác 0 thì cảnh báo.
- Như vậy đủ cho staging, **không đủ cho production**: có thể mất tới 24 giờ dữ liệu, trong khi yêu cầu là 5 phút.

### Neo nhật ký

Mỗi giờ ứng dụng chép băm cuối của từng quán ra kho Object Lock, để người có toàn quyền database không lặng lẽ sửa nhật ký được. Quy tắc và mã lỗi: [RSK-1](specs/RSK-1-neo-nhat-ky.md).

**Trước khi lên bản này** phải có kho neo, nếu không ứng dụng không khởi động:
1. Tài khoản **khác** với kho ảnh và nơi chạy database. Tạo bucket có bật Object Lock ngay lúc tạo, vì không bật thêm về sau được.
2. Hai khóa: `AUDIT_S3_*` cho ứng dụng (ghi tệp, đặt hạn khóa), `AUDIT_CHECK_*` cho đối chiếu (liệt kê phiên bản, đọc tệp, đọc hạn khóa).
3. Thử xóa một tệp vừa neo. Kho phải từ chối; không từ chối thì không dùng kho đó.

**Đối chiếu:** staging chạy mỗi ngày bằng cron, xem `journalctl -t omnistock-audit-check`. Chạy tay: `docker compose run --rm audit-check`; ở máy dev: `make audit-check`.

| Thoát | Nghĩa | Làm gì |
|---|---|---|
| 0 | Khớp | — |
| 1 | Có sai lệch, mỗi dòng một mã | Giữ nguyên máy và database, không khôi phục vội; so với bản sao lưu gần nhất để biết dòng nào đổi |
| 2 | Chưa kiểm được | Xem mạng, khóa, database rồi chạy lại |

**Sau khi khôi phục database**, các dòng ghi sau bản sao lưu đã mất nên đối chiếu báo `ROWS_MISSING`. Ghi biên bản, rồi thêm `--from=<giờ UTC>` lấy theo giờ của tệp neo đầu tiên sau khi khôi phục (đồng hồ của kho), ví dụ `--from=2026-12-24T03:00:00Z`.

## 6. Đã thử tới đâu (22/12/2026)

| Đã chạy thật trên máy dev | Chưa chạy |
|---|---|
| `make up-all`, `run`, `smoke`, `verify`, `scan`, `load` | CI trên GitHub (chưa có repo) |
| Đăng nhập Keycloak bằng token và bằng trình duyệt (Playwright), gồm hai lớp và các cách lách | Email thật từ Keycloak |
| Cả bộ staging bằng tên miền `.localhost` | Triển khai lên máy chủ thật; Ansible mới qua lint |
| Sao lưu, khôi phục, phát hiện nhật ký bị sửa | Chứng chỉ Let's Encrypt |
| Neo nhật ký và đối chiếu (24/12/2026), kể cả từ image đóng gói | Kho Object Lock của nhà cung cấp thật; cron đối chiếu trên máy chủ |
| Trace và metric hiện trong Grafana | Gửi về OpenObserve, cảnh báo |

## 7. Còn thiếu để lên production

1. Sao lưu liên tục (pgBackRest) ra nhà cung cấp khác, có Object Lock; diễn tập khôi phục.
2. Hai máy ứng dụng, đổi bản không gián đoạn. Staging hiện dừng vài giây khi đổi bản.
3. Hai lớp cho tài khoản quản trị Keycloak (realm `master`): cài tay lúc dựng máy chủ, vì ai vào được đây thì gỡ được mã của mọi chủ quán.
4. Email thật cho Keycloak: chưa có thì người dùng mới ở staging không xác minh được email.
5. Cảnh báo: tỷ lệ lỗi, độ trễ, sao lưu hỏng, ổ đĩa đầy, đối chiếu nhật ký không đạt hoặc không chạy. Đối chiếu phải chạy ở máy khác, do người khác giữ. Kèm hướng dẫn xử lý.
6. WAF/CrowdSec. Giới hạn tần suất theo người dùng, theo quán đã có trong API nhưng đếm riêng từng máy; chạy hai máy thì chuyển sang Valkey.

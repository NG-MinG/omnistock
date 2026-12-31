# 02. Giải pháp kỹ thuật

## 1. Quyết định chính

| Quyết định | Lý do ngắn | Chi tiết |
|---|---|---|
| Modular monolith, chưa tách microservice | Đơn, kho, tiền cần chung giao dịch; đội nhỏ; ranh giới module rõ giúp AI làm việc an toàn | [ADR-0001](adr/0001-modular-monolith.md) |
| Chung database, tách tenant bằng `tenant_id` + RLS | Rẻ khi có nhiều tenant nhỏ; database tự chặn khi code quên lọc | [ADR-0002](adr/0002-tenant-isolation-rls.md) |
| Tiền đi thẳng vào tài khoản cửa hàng | Không giữ tiền hộ, giảm rủi ro pháp lý và gian lận | [ADR-0003](adr/0003-khong-giu-tien-ho.md) |
| Sự kiện qua outbox trong PostgreSQL, chưa dùng Kafka | Không mất sự kiện, ít hệ thống phải vận hành | Mục 6 |

## 2. Tech stack

Chọn theo hai tiêu chí: hợp với nghiệp vụ tiền bạc và **tận dụng thứ đội đang dùng** (Spring Boot, PostgreSQL, Flutter, React, Zalo Mini App, hạ tầng Ansible).

| Lớp | Chọn | Ghi chú |
|---|---|---|
| Backend | Java 25 LTS, Spring Boot 4.2, Spring Modulith 2.2, virtual threads | Đang dùng trong `apps/api` |
| Công cụ cho dev | Lombok, Error Prone + NullAway, ArchUnit, Spotless, JaCoCo, Testcontainers, springdoc; sắp thêm sinh client TypeScript bằng Orval | Vi phạm quy ước thì build đỏ ([ADR-0006](adr/0006-nen-tang-java.md)); client web không viết tay |
| Truy cập dữ liệu | Spring Data JPA, Hibernate 7; Flyway | SQL trực tiếp chỉ cho sổ băm, trừ kho có điều kiện, báo cáo ([ADR-0005](adr/0005-jpa-hibernate.md)) |
| Database | PostgreSQL 18 | RLS, `uuidv7()`, phân vùng theo tháng cho bảng lớn |
| Cache, giới hạn tần suất | Valkey | Không lưu dữ liệu duy nhất ở đây |
| Sự kiện, tác vụ nền | Bảng việc chờ có RLS, nhận việc bằng `SKIP LOCKED` (chưa viết); `@Scheduled` cho việc định kỳ | Đã thử registry của Spring Modulith: không chạy đúng với RLS ([ADR-0010](adr/0010-hang-doi-viec-sau-commit.md)) |
| Đăng nhập nhân viên, partner | Keycloak (OIDC, MFA) | Khách mua hàng dùng OTP/Zalo, không nằm trong Keycloak |
| Web quản trị, cổng partner | React 19, TypeScript 7, Vite 8, TanStack Query + Router + Table, Tailwind 4, shadcn/ui, Vitest, Playwright | Chưa có code. Đã thử bộ này chạy cùng nhau ([ADR-0007](adr/0007-nen-tang-frontend.md)) |
| Trang giới thiệu sản phẩm | Astro 7 xuất HTML tĩnh, Tailwind 4 | Nhanh, dễ được tìm thấy, không cần máy chủ Node ([ADR-0007](adr/0007-nen-tang-frontend.md)) |
| Trang đặt hàng, thực đơn QR | React + Vite, chung mã giao diện với Zalo Mini App | Không dùng Next.js: đội nhỏ, mạnh Java, không nên nuôi thêm một máy chủ Node. Thẻ chia sẻ/SEO cơ bản do Spring trả sẵn trong HTML |
| POS, màn hình bếp | Flutter (Android trước), SQLite qua Drift | In ESC/POS, ngăn kéo tiền, bán khi mất mạng |
| Zalo | Mini App bằng React + `zmp-sdk` | Dùng lại kinh nghiệm hai Mini App đang có |
| Thời gian thực | SSE cho khách, WebSocket cho POS/KDS | Luôn có đường tải lại trạng thái đầy đủ khi kết nối lại |
| File | Kho S3 tương thích, đặt tại Việt Nam | Ảnh qua CDN, tài liệu nhạy cảm qua URL ký ngắn hạn |
| Hạ tầng | Docker trên 2 máy trở lên, Traefik, CrowdSec, Ansible + Semaphore, Infisical | Đã có sẵn. Chưa cần Kubernetes |
| Quan sát | OpenTelemetry → OpenObserve; Wazuh cho an ninh | Đã có sẵn |
| CI | GitHub Actions, SonarQube, Trivy, gitleaks | Đã có runner |

**Rà soát 22/12/2026.** Đổi: `JdbcClient` → JPA, Spring Boot 4.1 → 4.2, Modulith 2.1 → 2.2, thêm Spotless. Giữ nguyên phần còn lại. Phiên bản mới nhất đã tra trên Maven Central, npm và kho phát hành Flutter (3.50); Keycloak 26.8.4 và Traefik 3.8.3 đang dùng trong `infra/`; Valkey thêm khi có chỗ dùng.

**Danh sách dài** đọc theo mẻ, mới trước: `?before=<mã dòng cuối đã hiện>&size=<số dòng, tối đa 201>`. Không dùng số trang, vì dòng mới chen vào sẽ làm lặp hoặc sót. Web xin dư một dòng để biết còn nữa hay không (`useBatches` ở `apps/admin`). Mã lạ hoặc của cửa hàng khác trả 404. Sổ có số dư thì số dư của mỗi dòng luôn do máy chủ tính.

**Mở rộng khi tải tăng, theo thứ tự:** thêm bản API (không giữ trạng thái trong máy) → bản sao đọc cho báo cáo → cache thực đơn ở Valkey → phân vùng bảng đơn theo tháng → tách tenant lớn ra database riêng. Kafka, Kubernetes, microservice chỉ thêm khi số đo cho thấy cần. Mục tiêu 100 đơn/giây **chưa được thử tải**.

**Vì sao không chọn NestJS cho backend:** đội cũng đã dùng NestJS và nó đủ khả năng. Java được chọn vì là thế mạnh của đội, Modulith kiểm tra được ranh giới module bằng test, và kiểu dữ liệu chặt phù hợp với tiền. **Đã chốt 22/12/2026:** đội mạnh Java, nên toàn bộ backend dùng Java, chỉ còn hai kiểu giao diện là Flutter (POS, bếp) và React (web, Mini App).

## 3. Kiến trúc

```mermaid
flowchart TB
  subgraph Client
    POS[POS / KDS<br/>Flutter]
    WEB[Quản trị, Partner<br/>React]
    SHOP[Đặt hàng, QR bàn<br/>React]
    ZMA[Zalo Mini App]
  end
  EXT[Shopee, TikTok Shop,<br/>Zalo, Facebook]
  BANK[Cổng thanh toán,<br/>ngân hàng]
  EDGE[CDN/WAF → Traefik + CrowdSec]
  subgraph APP[Ứng dụng: một codebase, hai kiểu chạy]
    API[API]
    WRK[Worker<br/>đồng bộ kênh, hóa đơn, cảnh báo]
  end
  PG[(PostgreSQL<br/>RLS + outbox)]
  RO[(Bản sao đọc<br/>báo cáo)]
  VK[(Valkey)]
  S3[(S3 tại VN)]
  WORM[(Kho Object Lock<br/>neo nhật ký, backup)]
  EIV[Nhà cung cấp<br/>hóa đơn điện tử]
  POS & WEB & SHOP & ZMA --> EDGE
  EXT & BANK -- webhook --> EDGE
  EDGE --> API
  API --> PG & VK & S3
  PG --> WRK
  WRK --> EXT & EIV
  PG --> RO
  PG --> WORM
```

API và worker chạy từ cùng một bản build nhưng tách tiến trình, để sàn bị chậm không làm chậm quầy thu ngân.

### Module

| Module | Sở hữu | Được phép gọi trực tiếp |
|---|---|---|
| `tenancy` | tenant, brand, store, thiết bị, vai trò, gói cước; đại lý, quyền hỗ trợ, hoa hồng ([ADR-0011](adr/0011-dai-ly-la-mot-loai-tenant.md)) | — |
| `audit` | nhật ký, chuỗi băm, neo băm ra kho ngoài | storage |
| `storage` | kết nối kho chuẩn S3, không có dữ liệu riêng | — |
| `catalog` | sản phẩm, món, giá, tình trạng còn/hết | tenancy |
| `stock` | sổ kho, định lượng (đã có); giữ hàng (chưa) | catalog, ordering (nghe sự kiện gửi bếp, hủy món) |
| `promotion` | voucher, điểm, hạng khách, khách của bill | customer, catalog, ordering (khoản giảm của đơn; nghe sự kiện đóng bill, hoàn tiền, bỏ khoản giảm) |
| `customer` | khách, đồng ý, sổ nợ | tenancy, ordering (tên bill, ngày kinh doanh) |
| `ordering` | đơn, báo giá, hủy, trả, mọi khoản giảm của đơn | catalog. Không biết gì về khách hay voucher |
| `dining` | bàn, phiên bàn, phiếu bếp | ordering |
| `appointment` | người làm và mức hoa hồng, lịch hẹn dịch vụ | catalog (dịch vụ đang bán), ordering (ngày kinh doanh, cài `ServicePeople`), customer (che số điện thoại) |
| `payment` | giao dịch, ca, đối soát | ordering, customer (ghi và trừ nợ) |
| `printing` | sổ phiếu đã in, mẫu in theo cửa hàng | không gọi module nào; `ordering`, `payment`, `stock` cài `PrintSource` để kiểm quyền in và cho tên chứng từ |
| `einvoice` | yêu cầu xuất hóa đơn, số hóa đơn đã xuất ở nơi khác (đã có); gửi nhà cung cấp (chưa) | ordering (đơn đã bán; nghe sự kiện đóng bill, gộp bill), promotion (khách của bill), customer (thông tin xuất hóa đơn; nghe sự kiện xóa khách) |
| `channel` | kết nối, ghép SKU, đồng bộ | catalog, stock, ordering |
| `risk` | luật, cảnh báo, báo tin | nghe sự kiện của ordering, payment rồi hỏi lại hai module đó |
| `reporting` | bảng tổng hợp | chỉ nghe sự kiện, đọc bản sao |

Mọi module được gọi `tenancy` và `audit`. Không module nào đọc bảng của module khác. Đã có code: `tenancy`, `audit`, `catalog`, `ordering`, `dining`, `appointment`, `payment`, `customer`, `promotion`, `stock`, `risk`, `printing`, `einvoice`, `media`, `storage`, `error`. Test của Spring Modulith (`ApplicationModules.verify()`) chặn vi phạm và vòng lặp phụ thuộc trong CI.

## 4. Cách ly tenant

Năm lớp, hỏng một lớp vẫn còn lớp sau:

1. **Đăng nhập:** token chỉ cho biết đây là ai. Header `X-Tenant-ID` là lựa chọn quán, và mỗi request đều được đối chiếu với bảng `membership` trong database. Ngừng nhân viên có hiệu lực ngay.
2. **Ứng dụng** đặt ngữ cảnh đầu mỗi transaction: `select set_config('app.tenant_id', ?, true)`. Tham số `true` khiến giá trị tự mất khi kết thúc transaction, nên không rò sang request khác qua connection pool.
3. **Hibernate** `@TenantId` tự điền và lọc `tenant_id` cho mọi entity.
4. **Database** bật `FORCE ROW LEVEL SECURITY`. Role ứng dụng không sở hữu bảng và không có `BYPASSRLS`. Thiếu ngữ cảnh thì không thấy dòng nào.
5. **Khóa ngoại ghép** `(tenant_id, id)`, vì kiểm tra khóa ngoại không đi qua RLS.

Cài đặt: [V1 migration](../apps/api/src/main/resources/db/migration/V1__tenancy_and_audit.sql), kiểm bằng [TenantIsolationIT](../apps/api/src/test/java/vn/omnistock/tenancy/internal/TenantIsolationIT.java). Bộ test đã đạt trên PostgreSQL 18 ngày 22/12/2026.

Các chỗ dễ sót:

- **Webhook chưa biết tenant.** Dùng một bảng định tuyến toàn cục chỉ chứa `(kênh, shop_id) → tenant_id, connection_id`, không chứa token hay dữ liệu khách.
- **Worker** lấy tác vụ từ hàng đợi toàn cục (chỉ có ID), rồi đặt ngữ cảnh tenant trước khi đọc dữ liệu.
- **Cache, tên file, khóa giới hạn tần suất, chỉ mục tìm kiếm** đều phải có tiền tố tenant.
- **Báo cáo toàn nền tảng** đọc bảng tổng hợp đã ẩn danh, không đọc bảng gốc.
- **Đại lý** là tenant loại `PARTNER`, chỉ gọi được API của đại lý. Ở database chỉ đọc được dòng `tenant` và mốc tiến độ của quán mình mở.
- **Phạm vi cửa hàng** trong cùng tenant do lớp ứng dụng kiểm tra, có test riêng.

Tenant lớn có thể được chuyển sang database riêng sau này vì mọi khóa đã chứa `tenant_id`.

## 5. Dữ liệu lõi

| Bảng | Điểm cần giữ |
|---|---|
| `sales_order`, `order_line` | Trạng thái thực hiện nằm ở từng dòng, không ở đơn. Chụp lại tên, giá, giá vốn, thuế suất lúc bán. Có `source` và mã đơn ngoài, duy nhất theo `(tenant, kết nối, mã ngoài)` |
| `order_event` | Mỗi lần đổi trạng thái là một dòng: ai, thiết bị nào, lý do, người duyệt |
| `payment`, `refund` | `payment` chỉ ghi thêm. Hoàn tiền là dòng mới tham chiếu giao dịch gốc |
| `risk_alert` | Sự việc cần xem lại; kết luận ghi một lần, không xóa |
| `stock_entry` | Sổ kho chỉ ghi thêm; `stock_level` là số dư suy ra và dựng lại được |
| `stock_reservation` | Có hạn; hết hạn tự nhả |
| `table_session` | Một lượt khách ngồi bàn; đơn gắn vào phiên chứ không gắn vào bàn |
| `cash_shift`, `cash_movement` | Ca theo ngăn tiền: đầu ca, thu/chi khác, nộp két, tiền đếm, chênh lệch |
| `invoice_request`, `invoice_record` | Yêu cầu của một đơn; số hóa đơn chỉ ghi thêm, đính chính là dòng mới. Trạng thái gửi, mã cơ quan thuế thêm ở đợt 2 |
| `invoice_code` | Mã QR trên phiếu để khách tự điền, chỉ cho đúng một đơn |
| `channel_connection` | Token mã hóa bằng khóa riêng, hạn token, trạng thái |
| `webhook_inbox` | Nội dung gốc, khóa chống trùng, trạng thái xử lý |

Quy tắc chung: tiền là `bigint` VND; thời gian lưu UTC, "ngày kinh doanh" lưu riêng vì quán đóng cửa sau nửa đêm; ID là UUIDv7, sinh được trên POS khi mất mạng.

## 6. Tính đúng đắn

- **Chống trùng.** Mọi lệnh ghi nhận `Idempotency-Key`; ràng buộc duy nhất nằm ở database, không chỉ ở cache.
- **Không bán âm trên kênh online** (tại quầy được phép âm kèm cảnh báo, xem [08, mục 6](08-nghiep-vu-chuan.md#6-kho)). Giữ hàng bằng một câu lệnh có điều kiện: `UPDATE stock_level SET reserved = reserved + :q WHERE ... AND on_hand - reserved >= :q`. Không cập nhật được dòng nào nghĩa là hết hàng. Đơn nhiều món khóa theo thứ tự SKU để tránh deadlock.
- **Không mất sự kiện.** Ghi nghiệp vụ và sự kiện outbox trong cùng transaction. Bên nhận phải chịu được việc nhận trùng.
- **Không gọi mạng trong transaction.** Lưu ý định → commit → gọi ngoài → lưu kết quả. Hết giờ chờ là "chưa biết", phải hỏi lại trạng thái trước khi thử lại.
- **Đối soát là một phần của thiết kế**, không phải công cụ sửa lỗi: đơn với tiền, đơn với hóa đơn, tồn nội bộ với tồn sàn chạy hằng ngày.

## 7. Bán tại bàn bằng QR

- QR in trên bàn chứa mã ngẫu nhiên dài, không chứa số bàn đoán được, và **không** chứa thông tin chuyển khoản.
- Lượt gọi đầu của mỗi điện thoại chờ nhân viên xác nhận. Bàn chưa mở thì xác nhận cũng là mở bàn.
- Mỗi điện thoại tự sinh một khóa, gửi qua header; không dùng cookie. Đóng bàn thì mọi điện thoại hết quyền. Ảnh chụp QR mang về nhà chỉ gửi được lượt chờ xác nhận, không tới bếp.
- Giới hạn số lượt gọi, số lượng mỗi món và tổng tiền trước khi cần nhân viên xác nhận.
- QR có thể đổi mã từng bàn từ trang quản trị.
- Đường công khai nằm riêng ở `/api/v1/public/`, hạn mức tách khỏi nhân viên; tên miền của khách chỉ tới được đường này. Quy tắc đầy đủ: [DIN-2](specs/DIN-2-khach-quet-qr-goi-mon.md).

## 8. POS khi mất mạng

- Thực đơn, giá, quyền và khuyến mãi được đồng bộ về SQLite có mã hóa.
- Đơn tạo tại máy với UUIDv7 và số thứ tự riêng theo thiết bị. Khi có mạng, gửi lên theo thứ tự với chính ID đó, gửi lại bao nhiêu lần cũng không trùng.
- Khi mất mạng chỉ nhận tiền mặt, hoặc thẻ qua máy quẹt độc lập. Không xác nhận chuyển khoản bằng ảnh chụp.
- Voucher dùng một lần, trừ điểm, hoàn tiền: khóa khi mất mạng.
- Máy mất mạng quá 24 giờ hoặc lệch đồng hồ thì yêu cầu đồng bộ. Số thứ tự bị hụt sinh cảnh báo, vì có thể đơn đã bị xóa tại máy.
- Nhiều POS trong cùng quán khi mất internet: P1 chấp nhận mỗi máy độc lập và in phiếu bếp qua LAN. Đồng bộ nội bộ giữa các máy là việc sau, cần spike.

## 9. AI trong sản phẩm

Làm sau P3, khi đã có dữ liệu sạch. Theo thứ tự đáng làm: gợi ý ghép SKU giữa các kênh, soạn trả lời chat cho nhân viên duyệt, giải thích cảnh báo bất thường cho chủ quán, dự báo nhập hàng.

Ràng buộc: AI chỉ **đề xuất**, không tự hoàn tiền, đổi giá hay hủy đơn. Tin nhắn khách là dữ liệu không đáng tin, có thể chứa lệnh cài cắm. Loại bỏ số điện thoại và địa chỉ trước khi gửi ra ngoài; gửi dữ liệu cá nhân sang nhà cung cấp nước ngoài là chuyển dữ liệu xuyên biên giới.

## 10. Triển khai và vận hành

- Ba môi trường: local, staging, production. Cách dựng, phát hành, sao lưu và phần còn thiếu: [10](10-devops.md).
- Production tối thiểu: 2 máy ứng dụng, PostgreSQL chính và bản sao ở máy khác, sao lưu liên tục (pgBackRest) ra kho khác nhà cung cấp có Object Lock.
- Thay đổi schema theo kiểu mở rộng rồi thu hẹp, để bản cũ và mới chạy song song và lùi lại được.
- Tính năng rủi ro bật bằng cờ theo từng tenant.
- Theo dõi theo nghiệp vụ, không chỉ CPU: số đơn/phút so với cùng giờ tuần trước, tuổi của tác vụ cũ nhất, hóa đơn chưa gửi, token kênh sắp hết hạn, webhook sai chữ ký.

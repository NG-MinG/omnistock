---
name: frontend-conventions
description: Quy ước frontend web của Omnistock - cấu trúc apps/admin, apps/landing, apps/storefront, gọi API, đăng nhập, chọn quán, xử lý lỗi, tiền và giờ Việt Nam, form, test. Dùng mỗi khi viết, sửa hoặc review file .ts, .tsx, .astro, .css, hoặc thêm thư viện npm.
---

# Quy ước frontend của Omnistock

Lý do chọn công nghệ: `docs/adr/0007-nen-tang-frontend.md`. Màn hình quản trị đọc thêm `admin-ui`; trang giới thiệu đọc thêm `landing-page`.

## Cấu trúc

```
apps/admin       React 19 + Vite: quản trị quán, partner, nền tảng
apps/landing     Astro, xuất HTML tĩnh: trang giới thiệu
apps/studio      Blender và Remotion dựng ảnh, phim cho apps/landing; khóa gói riêng, ngoài workspace
apps/storefront  React + Vite: khách quét QR gọi món; không router, không shadcn, biểu tượng lucide-react
packages/shared  giỏ món, hình theo tên món, định dạng tiền, gọi API, bảng màu
apps/admin/src/api            client sinh từ OpenAPI, http.ts
apps/admin/src/components/ui  thành phần shadcn/ui; màu, chữ ở src/app.css
```

Chỉ đưa vào `packages/shared` thứ hai app đang thật sự dùng chung. Luồng có cả khách lẫn nhân viên thì test ở `apps/admin/e2e/guest.spec.ts`.

Trong một app: `routes/` chỉ ghép màn hình; `features/<nghiệp vụ>/` chứa thành phần, hook, test của nghiệp vụ đó. Feature không import ruột của feature khác. Không tạo `index.ts` xuất lại cả thư mục.

- pnpm workspace, khóa đúng phiên bản, commit `pnpm-lock.yaml`. Gói đòi chạy script lúc cài thì xem script trước khi cho phép.
- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. Không `any`, không `@ts-ignore`, không ép kiểu dữ liệu từ API.
- Biome lo định dạng và lint. Tên trong code tiếng Anh, chữ hiện cho người dùng tiếng Việt.

## Gọi API

- Client sinh bằng Orval từ `apps/api/target/openapi.json`. Không sửa file sinh ra, không viết tay kiểu trùng với API. API thiếu gì thì sửa ở backend rồi sinh lại.
- Đổi API xong: `make verify`, rồi `make web-api`, sửa web trong cùng PR. CI chặn khi client lệch API.
- Mọi lời gọi đi qua `http.ts`. Mẫu đã chạy test: [assets/http.ts](assets/http.ts), [assets/http.test.ts](assets/http.test.ts).
- Trang và API cùng một tên miền (`/api/...`): dev dùng proxy của Vite, máy chủ dùng Traefik. Không cần mở CORS.
- Dữ liệu từ máy chủ nằm trong TanStack Query, không chép sang `useState` hay store. Bộ lọc, trang, tab nằm trên URL.
- Đọc: tự thử lại tối đa 2 lần khi mất mạng hoặc 5xx, không thử lại 4xx.
- Ghi: client sinh `crypto.randomUUID()` **một lần khi mở form**, giữ nguyên khi bấm lại. API là `PUT` theo UUID nên gửi lại an toàn; sinh UUID mới mỗi lần bấm sẽ tạo bản trùng.
- Không hiện "thành công" trước khi API trả lời với tiền, đơn, ca, quyền. Cập nhật lạc quan chỉ cho việc đảo lại được, như báo hết món.

## Đăng nhập và chọn quán

- `oidc-client-ts`, luồng Authorization Code + PKCE, client `omnistock-web`. Token nằm **trong bộ nhớ**, không vào `localStorage`/`sessionStorage`; tải lại trang thì đi qua Keycloak một lượt, còn phiên là vào thẳng, không dùng khung ẩn. `state` và `code_verifier` được để ở `sessionStorage` trong lúc chuyển trang.
- **Địa chỉ trang chỉ dùng tiếng Anh**, chữ thường, nối bằng `-`: đường dẫn, tham số (`store`, `view`, `q`, `from`, `to`, `date`), giá trị tab, `#mục`, tệp trong `public/`. Chữ hiện ra vẫn là tiếng Việt.
- Quán đang chọn nằm trên URL (`/shops/$tenantId/...`), để hai tab mở hai quán không lẫn nhau. `http.ts` gửi nó thành `X-Tenant-ID`.
- **Mỗi quán một `QueryClient` mới.** Khóa cache do Orval sinh không có `tenantId`, dùng chung thì dữ liệu quán A hiện ở quán B. Có test chuyển quán.
- Vai trò lấy từ `GET /api/v1/me/tenants`, không đọc từ token. Ẩn nút chỉ để gọn màn hình; API mới là nơi chặn, nên màn hình vẫn phải xử lý 403.

## Lỗi

API trả RFC 9457 với `code` cố định. Rẽ nhánh theo `code`, không theo câu chữ.

| Gặp | Làm |
|---|---|
| `VALIDATION_FAILED` | Gắn `errors[].message` vào đúng trường, đưa tiêu điểm tới trường lỗi đầu tiên |
| `EDIT_CONFLICT` | "Người khác vừa sửa." Tải bản mới, giữ thứ người dùng đang gõ, để họ chọn. Không tự ghi đè |
| `code` nghiệp vụ khác | Hiện `detail` ngay cạnh thao tác |
| 401 | Đăng nhập lại, xong quay về đúng trang |
| 403 `SECOND_FACTOR_REQUIRED` | `SecondFactorNotice`: giải thích rồi dẫn sang Keycloak với `acr_values=2`, xong quay về đúng trang |
| 403 (không có body) | Nói rõ không có quyền; không đăng xuất |
| 404 | Trang không tìm thấy; không đoán "bạn không có quyền xem" |
| `NETWORK`, 5xx | Giữ nguyên dữ liệu đã nhập, có nút thử lại |

Mỗi route có `errorComponent`. Không nuốt lỗi bằng `catch` rỗng.

## Tiền, giờ, chữ

- Tiền là số nguyên VND. Không chia, nhân hay cộng để ra số phải thu; server tính, web hiển thị. Cho xem trước thì ghi "tạm tính".
- Định dạng ở một chỗ: `Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })` ra `1.250.000 ₫` với **dấu cách không ngắt**; test so sánh chuỗi phải tính tới điều này.
- Ô nhập tiền: `inputmode="numeric"`, tự chấm hàng nghìn, giữ giá trị là số nguyên. Không dùng `type="number"`.
- Giờ: `Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })`, luôn ghi múi giờ. **Ngày kinh doanh** là trường riêng từ API; không suy ra từ giờ tạo đơn, vì đơn lúc 01:00 thuộc ngày hôm trước.
- Tìm kiếm phía web phải bỏ dấu: `s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()`.
- `null` có nghĩa riêng (giá `null` là "theo giá chung"). Không đổi thành 0.

## Bảo mật

Chi tiết, gồm CSP đã chạy thử và cách giữ phiên: skill `frontend-security`.

- Không `dangerouslySetInnerHTML` với dữ liệu người dùng nhập. Liên kết do người dùng nhập chỉ nhận `https:`.
- Biến `VITE_*`, `PUBLIC_*` nằm công khai trong gói tải: không để khóa bí mật ở đó.
- Không gửi token, số điện thoại, tên khách, số tiền vào log, công cụ đo lượt xem hay URL.
- CSP không cho script lạ; font, ảnh tự phục vụ. Thêm script bên thứ ba là quyết định cần ADR.

## Mẫu có sẵn, dùng lại trước khi viết mới

| Cần | Dùng |
|---|---|
| Chữ có "món", "quán", "thực đơn", "cửa hàng" | `say('…')` trong `lib/wording.ts`, viết theo lời quán ăn; câu phải khác hẳn thì `sayFor(ăn uống, bán lẻ)`. Hằng cấp module thì dùng getter. Không đưa tên riêng vào `say` |
| Ẩn hiện theo ngành | `servesFood(tenant.trade)` |
| Phiếu nhập bên phải, hỏi khi bỏ dở | `components/editor-sheet.tsx` |
| Quét mã vạch ở bất cứ đâu trên màn, kể cả khi bảng mã chưa tải xong | `lib/use-scanner.ts` |
| Các ô nhập khác, khối trong phiếu | bảng "Phiếu nhập" ở `omnistock-design` |
| Danh sách có cột | `components/data-table.tsx` |
| Nhãn, chú thích, lỗi nối với ô nhập | `components/labeled-field.tsx` |
| Hộp hỏi một, hai điều rồi ghi | `components/action-dialog.tsx` |
| Chọn một trong ít lựa chọn, chạm một lần | `components/choice-grid.tsx` |
| Nút bấm-là-làm, tự tải lại số liệu | `lib/use-action.ts` |
| Màn hình theo cửa hàng, có ô chọn | `features/stores/store-scope.tsx` |
| Ô tiền | `components/money-input.tsx` |
| Danh sách dài | `Paged`, `PagedGroups` trong `components/pager.tsx`; bảng thì `DataTable` lo sẵn |
| Ảnh mẫu theo tên món | `lib/sample-photo.ts`, qua `FoodTile` |
| Lưu có kiểm phiên bản | `lib/versioned-save.tsx` |
| Đang tải, lỗi, không có quyền | `components/page-states.tsx` |
| Báo ngay rồi trả lại khi lỗi | `useSoldOut` trong `features/menu/store-menu.tsx` |

Đổi URL từ giá trị đang có thì truyền **hàm** (`onSearch((now) => …)`), không truyền giá trị đọc từ lần vẽ trước. Ô tìm không điều khiển bằng URL, vì sẽ làm hỏng bộ gõ tiếng Việt.

## Test

- Vitest cho logic và hook. Testing Library tìm phần tử theo vai trò và nhãn, không theo class.
- Playwright cho luồng chính trên API thật chạy local, gồm: đăng nhập, đổi quán không lộ dữ liệu, hai người sửa cùng lúc, mất mạng giữa chừng, bấm hai lần. Chạy `@axe-core/playwright` ở mỗi màn hình.
- Đổi giao diện thì qua `ui-check` trước khi coi là xong.

## Thêm thư viện

Hỏi theo thứ tự: trình duyệt có sẵn chưa, thư viện đang dùng làm được chưa, còn được bảo trì không, nặng bao nhiêu sau nén. Đã chọn: TanStack (Query, Router, Table), React Hook Form + Zod, shadcn/ui, Recharts. Không thêm thư viện thứ hai cho cùng một việc.

## Thành phần dùng chung ở `apps/admin`
- Trạng thái: `StatusPill` với `tone` (`plain`, `busy`, `attention`, `gone`, `urgent`), không tự tô màu nhãn. Việc cần người xem: `Notice`. Số việc chờ trên menu: `PendingCount`.
- Trang con có đường về: đưa vào `back` của `PageHeader`, không đặt lẫn với các nút hành động.
- Lưới có nội dung cuộn ngang hoặc tên dài: ghi `grid-cols-1` ở cỡ nhỏ. `fieldset` trong lưới cần `min-w-0`, nếu không trang bị kéo ngang.
- `.ticket` cắt phần tràn, nên nút dài bên trong phải được xuống dòng.
- Màn hình mới hay đổi giao diện: thêm vào `apps/admin/preview/screens.spec.ts`, chạy `make preview`, mở ảnh ở `apps/admin/preview/anh/`. Dữ liệu mẫu ở `fixtures.ts` có kiểu theo API; đây chỉ là xem hình, không thay `make e2e`.

# ADR-0007: Nền tảng frontend web

**Trạng thái:** Đã chốt 22/12/2026, theo ủy quyền của chủ dự án.

**Bối cảnh.** Cần hai loại trang có yêu cầu ngược nhau: trang giới thiệu phải mở nhanh trên điện thoại và được tìm thấy trên Google; trang quản trị nằm sau đăng nhập, nhiều bảng, form và trạng thái. Đội nhỏ, mạnh Java, không nên nuôi thêm máy chủ Node.

**Quyết định**

| Phần | Chọn | Vì sao |
|---|---|---|
| `apps/landing` | Astro 7, xuất HTML tĩnh, CSS thường | Nội dung có sẵn trong HTML, gần như không cần JavaScript; chỉ cần nơi chứa file tĩnh |
| `apps/admin` | React 19, Vite 8, TanStack Router + Query + Table | Không cần SEO nên không cần dựng phía máy chủ; kiểu dữ liệu chặt từ URL tới API |
| Thành phần | shadcn/ui, nền Base UI, trong `apps/admin/src/components/ui` | Mã nằm trong repo nên sửa được; Base UI là mặc định hiện nay của shadcn/ui |
| Gọi API | Client sinh bằng Orval, đi qua một hàm `http` | Không viết tay kiểu dữ liệu; một chỗ gắn token, quán và xử lý lỗi |
| Form | React Hook Form + Zod | |
| Đăng nhập | `oidc-client-ts`, PKCE, token chỉ ở trong bộ nhớ | Token không nằm lại trên máy dùng chung ở quán |
| Tên miền | Trang quản trị và API cùng tên miền, API ở `/api` | Không phải mở CORS |
| Chất lượng | Biome, Vitest, Playwright + axe | |

**Không chọn**

| | Lý do |
|---|---|
| Next.js | Cần máy chủ Node hoặc bỏ gần hết điểm mạnh của nó khi xuất tĩnh |
| Trang giới thiệu bằng React + Vite | HTML ban đầu rỗng, chậm và khó cho máy tìm kiếm |
| Bộ giao diện quản trị dựng sẵn (Refine, React Admin) | Hợp với thêm/sửa/xóa; luồng của Omnistock là duyệt, đối soát, không có xóa |
| Lưu token ở `localStorage` | Một lỗi XSS là mất phiên |

**Đã thử** ngày 22/12/2026, ngoài dự án: React 19.3.1, Vite 8.4.5, TypeScript 7.1.2, Orval 8.55.0 sinh client từ OpenAPI thật, kiểm kiểu, build và 6 test đều đạt. Astro 7.5.3 với Tailwind 4.3.5 xuất trang tĩnh và sitemap được.

**Hệ quả**

- `apps/landing` ghim **TypeScript 6**: `astro check` từ chối bản 7. Xem lại khi Astro hỗ trợ chính thức.
- OpenAPI đã đủ để sinh client: trường bắt buộc, `operationId` không trùng, dạng lỗi `Problem` (P0-20 xong).
- Khóa cache do Orval sinh không chứa mã quán, nên mỗi quán phải có `QueryClient` riêng.
- Không dùng đăng nhập ngầm bằng khung ẩn: tải lại trang là đi qua Keycloak một lượt. CSP nhờ đó không cần `frame-src`.
- Địa chỉ Keycloak đọc từ `/config.json` lúc chạy, nên một image dùng cho mọi môi trường.
- `packages/shared` (tách 23/12/2026 khi làm `apps/storefront`) chỉ chứa thứ hai app thật sự dùng chung: giỏ món, định dạng tiền, gọi API, bảng màu. Trang khách không dùng shadcn hay router để tải nhẹ trên điện thoại.
- `react-day-picker` (MIT, thêm 23/12/2026) cho lịch chọn ngày, tải riêng khi mở lịch. Bảng lệnh ⌘K, ô chọn, chú thích nổi dùng Base UI, không thêm thư viện.
- Chưa thử: React Compiler.

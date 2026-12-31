---
name: frontend-security
description: Bảo mật khi viết web Omnistock - chống XSS, CSP, đăng nhập Keycloak và giữ token, đăng xuất, liên kết và chuyển hướng, dữ liệu trên máy dùng chung, script bên thứ ba, gói npm, trang QR công khai. Dùng khi làm đăng nhập, phiên, hiển thị nội dung người dùng nhập, cấu hình Vite, Astro, header, thêm gói npm hoặc script ngoài trong apps/admin, apps/landing, apps/storefront.
---

# Bảo mật frontend Omnistock

Đọc cùng `frontend-conventions`. Rà soát trước merge: `owasp-security`.

**Nguyên tắc:** mọi thứ trong trình duyệt đều bị đọc và sửa được. Ẩn nút, kiểm form, giới hạn giảm giá ở web chỉ để tiện dùng; API phải tự chặn. Thấy một quy tắc chỉ có ở web thì đó là lỗi của backend.

Đăng nhập, giữ token, CSP là **mức Đỏ**, dù phần còn lại của giao diện là mức Xanh.

## Chống chèn mã (XSS)

Tên món, ghi chú bàn, tên khách, tin nhắn từ sàn đều do người lạ nhập, và chủ quán là người mở xem.

- Để React và Astro tự thoát ký tự. Cấm `dangerouslySetInnerHTML`, `set:html`, `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`. Thật sự cần HTML (bài viết) thì làm sạch bằng DOMPurify ngay trước khi hiển thị và viết ADR.
- `href`, `src` từ dữ liệu: đi qua một hàm chỉ nhận `https:` (thêm `tel:`, `mailto:` nếu cần). React chặn `javascript:` nhưng không chặn `data:` hay trang lừa đảo.
- Nhúng dữ liệu vào `<script>` (JSON-LD ở Astro): thay `<` bằng `\u003c` sau `JSON.stringify`.
- `postMessage`: kiểm `event.origin` bằng so sánh đúng cả chuỗi.

## CSP

Gửi bằng header từ Traefik hoặc máy chủ file tĩnh, không chỉ bằng thẻ `<meta>` vì `frame-ancestors` không có tác dụng ở đó.

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self';
connect-src 'self' <Keycloak>; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

Đã thử trên Chrome ngày 22/12/2026 với React, Base UI, Recharts, Zod và đăng nhập Keycloak thật; test `apps/admin/e2e` chạy với CSP này. Bản ở máy chủ: `infra/web/nginx.conf.template`. Để không vi phạm phải làm hai việc:

- Bọc ứng dụng bằng `<CSPProvider disableStyleElements>` của `@base-ui/react/csp-provider`, rồi tự thêm CSS ẩn thanh cuộn nếu cần, vì Base UI chèn thẻ `<style>`.
- Gọi `z.config({ jitless: true })` trước khi dùng Zod, vì Zod thử `new Function`.

Thuộc tính `style={{…}}` của React vẫn chạy. **Astro:** mặc định nhúng script nhỏ vào HTML nên bị chặn. Đặt `vite.build.assetsInlineLimit: 0` và `build.inlineStylesheets: 'never'` để tách file; đã thử, chạy đúng với CSP trên.

- Không thêm `unsafe-inline`, `unsafe-eval` hay `*` để hết lỗi. Tìm nguồn gây lỗi.
- CSP mới chạy ở `Content-Security-Policy-Report-Only` trước. Không dùng khung ẩn để đăng nhập ngầm, nên không cần nới `frame-src`.
- Header đi kèm: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS, `Permissions-Policy` tắt thứ không dùng. `index.html` để `no-cache`.

## Đăng nhập và phiên

- Authorization Code + PKCE. Không dùng luồng implicit, không tự làm form nhập mật khẩu, không đưa token lên URL.
- Token chỉ trong bộ nhớ. `localStorage` và `sessionStorage` không chứa token, thông tin khách hay số tiền.
- Địa chỉ quay về sau đăng nhập chỉ nhận đường dẫn nội bộ:

```ts
export function safeReturnPath(value: string | null): string {
  if (!value) return '/'
  try {
    const url = new URL(value, location.origin)
    return url.origin === location.origin && !url.pathname.startsWith('//') ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
}
```

- **Máy ở quầy nhiều người dùng chung.** Đăng xuất phải kết thúc cả phiên Keycloak, xóa cache truy vấn, dữ liệu form đang giữ, và báo các tab khác. Tab kia chỉ xóa màn hình, **không tự tải lại**: phiên Keycloak có thể chưa kịp tắt và sẽ đăng nhập lại người cũ (đã gặp khi test). Không để lại tên người trước.
- Việc nặng (đổi tài khoản nhận tiền, đổi quyền) cần xác thực lại; server kiểm, web chỉ dẫn đường.
- Keycloak: địa chỉ quay về khai đúng từng đường dẫn, không dùng `/*` ở production.

## Lộ dữ liệu

- `VITE_*`, `PUBLIC_*` là công khai. Khóa của Shopee, TikTok, ngân hàng, Zalo chỉ ở backend.
- Không để số điện thoại, tên khách, mã mời trong URL: URL vào lịch sử, log và `Referer`. Mã mời đặt sau dấu `#`, đọc xong thì xóa khỏi thanh địa chỉ.
- Source map không công khai ở production. `console.log` dữ liệu nghiệp vụ không được merge.
- Công cụ báo lỗi phía web phải lọc token, tên, số điện thoại trước khi gửi.
- API trả thừa trường nhạy cảm thì sửa API; không hiện ra màn hình không có nghĩa là không lộ.

## Trang công khai (QR bàn, đặt hàng)

- Mã QR chỉ để **tìm** bàn, không phải bằng chứng đang ngồi ở bàn. Quy tắc lượt gọi đầu cần nhân viên xác nhận nằm ở server.
- Web chỉ gửi ID món và số lượng. Giá, giảm giá, tổng tiền do server tính.
- Không lấy trạng thái "đã thanh toán" từ URL quay về hay từ web; chỉ từ API.
- Khóa điện thoại của khách để ở `localStorage` là ngoại lệ có chủ ý: nó chỉ cho gọi món ở một bàn tới khi bàn đóng, và đổi khi quét mã khác. Token đăng nhập vẫn không được lưu.
- Khách khác quét cùng bàn không thấy số điện thoại của người trước.

## Gói npm và script ngoài

- Cài gói là chạy mã người lạ. Kiểm tên gói đúng chính tả, trang nguồn, lượt tải, ngày phát hành, người bảo trì trước khi thêm. AI có thể bịa tên gói.
- CI dùng `pnpm install --frozen-lockfile`. pnpm chặn script lúc cài; chỉ mở cho từng gói sau khi đọc script. Đặt `minimumReleaseAge` để không cài bản vừa ra, thường là lúc mã độc chưa bị gỡ.
- Không nhúng script từ CDN. Font, biểu tượng, thư viện đều tự phục vụ. Pixel quảng cáo, chat ngoài cần ADR và phần xin đồng ý.

## Test bắt buộc

- [ ] Tạo món tên `<img src=x onerror=alert(1)>`: hiện đúng chữ ở mọi màn hình, bill, file xuất
- [ ] Duyệt luồng chính với CSP bật, không có vi phạm nào trong console
- [ ] `localStorage`, `sessionStorage` không có token sau khi đăng nhập
- [ ] Đăng xuất rồi bấm Quay lại: không thấy dữ liệu cũ
- [ ] `safeReturnPath` với `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:alert(1)`: đều về trang trong
- [ ] Tìm trong thư mục build: không có khóa, địa chỉ nội bộ

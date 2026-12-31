# Omnistock

SaaS quản lý bán lẻ và bán đa kênh tại Việt Nam, không phục vụ quán ăn hay lịch hẹn (`docs/adr/0015-chi-ban-le-da-kenh.md`). Nhiều tenant, nhiều partner (đại lý). Xây mới độc lập: **không** đọc, chép hay đối chiếu theo `emenu`. Đã có backend `apps/api` (module `tenancy`, `audit`, `catalog`, `ordering`, `webshop`, `payment`, `customer`, `promotion`, `stock`, `risk`, `printing`, `einvoice`, `media`, `storage`, `error`), web quản trị `apps/admin`, trang khách đặt hàng `apps/storefront`, trang giới thiệu `apps/landing`, xưởng dựng ảnh và phim cho trang đó `apps/studio` (`docs/adr/0013-xuong-dung-phim.md`); việc tiếp theo nằm ở `docs/06-lo-trinh.md` mục 4 và 5.

## Đọc trước khi làm
- Yêu cầu và mã (ORD-2, CHN-1…): `docs/01-yeu-cau.md`
- Quy tắc nghiệp vụ (đơn, tiền, ca, kho, quyền): `docs/08-nghiep-vu-chuan.md`, nguồn đúng duy nhất
- Kiến trúc, module, stack: `docs/02-giai-phap-ky-thuat.md`; quyết định: `docs/adr/`
- Quy trình, mức rủi ro: `docs/05-ai-sdlc.md`
- Vì sao chọn các mũi nhọn, kế hoạch kiểm chứng: `docs/09-giai-phap-nghiep-vu.md`
- Ngành nào dùng được tới đâu, còn thiếu gì, cách thêm ngành: `docs/11-nghiep-vu-da-nganh.md`
- Đề xuất để chủ cửa hàng tự chỉnh được nhiều hơn, chưa duyệt: `docs/13-de-xuat-tuy-chinh.md`
- Code Java: skill `java-conventions` (đọc trước khi sửa file `.java`), lý do ở `docs/adr/0006-nen-tang-java.md`
- Giao diện: `omnistock-design` trước khi vẽ (nguồn duy nhất về hình thức), `ui-check` sau khi xong. Làm lại nhiều màn hoặc đổi token, thành phần dùng chung: theo `ui-revamp`, trang này cũng chỉ skill công khai nào ứng với skill nào ở đây. **Trừ `apps/landing`**: trang giới thiệu theo skill `landing-page` và plugin `frontend-design`. Ở các app khác không dùng plugin thiết kế trên máy (`frontend-design`, `ui-design-review`, `design`), trừ khi người dùng gọi đích danh hoặc ở bước 1 của `ui-revamp`
- Code web: skill `frontend-conventions`, thêm `admin-ui` hoặc `landing-page`; lý do ở `docs/adr/0007-nen-tang-frontend.md`
- Bảo mật: skill `backend-security`, `frontend-security` khi viết; `owasp-security` khi rà soát thay đổi mức Đỏ
- Môi trường, CI, phát hành, sao lưu: `docs/10-devops.md`
- Kết quả kiểm thử nghiệp vụ, việc còn thiếu: `docs/kiem-thu/README.md`
- Hướng dẫn sử dụng có ảnh, theo vai trò: `docs/huong-dan/README.md`; mọi bài trừ bài 8 tự lên `/guides` của trang giới thiệu
- Pháp lý: `docs/04-phap-ly-tuan-thu.md` · Kênh: `docs/07-tich-hop-kenh.md`

## Luật không được phá
1. Tính năng mức Đỏ/Vàng phải có đặc tả đã duyệt trong `docs/specs/` trước khi code.
2. Mọi bảng nghiệp vụ có `tenant_id`, RLS ép buộc, khóa ngoại ghép. `X-Tenant-ID` chỉ là lựa chọn, luôn đối chiếu với `membership`; quyền đọc từ database.
3. Tiền là số nguyên VND. Server tính. Không xóa hay sửa giao dịch, sổ kho, nhật ký.
4. Mọi lệnh ghi chống trùng ở database. Không gọi mạng trong transaction.
5. Chỉ xác nhận chuyển khoản từ tín hiệu ngân hàng/cổng thanh toán.
6. Không làm chức năng giấu doanh thu.
7. Module không đọc bảng của module khác.
8. Không đọc `.env`, khóa, bản sao lưu. Không đụng production. Không tự merge hay phát hành.
9. Không sửa test cho xanh. Test database chạy trên PostgreSQL thật bằng role ứng dụng.
10. Số liệu pháp lý và API không có nguồn thì ghi "chưa xác minh".

## Quy ước
- Tài liệu và giao diện: tiếng Việt. Tên trong code, bảng, API: tiếng Anh.
- Thời gian lưu UTC, hiển thị `Asia/Ho_Chi_Minh`; "ngày kinh doanh" là trường riêng.
- Dữ liệu qua Spring Data JPA; entity kế thừa `TenantEntity`/`VersionedEntity`, không ra khỏi service. Khi nào được viết SQL: `docs/adr/0005-jpa-hibernate.md`.
- Skill lấy từ ngoài (có dòng "Nguồn:" ở đầu file) là kiến thức chung; tài liệu dự án thắng khi khác nhau.
- PR nhỏ, một mục đích. Quyết định khó đảo ngược thì viết ADR.
- Khi code khác tài liệu, sửa tài liệu trong cùng PR.
- Xong mỗi phần có giao diện, trước khi sang phần khác: viết quy trình nghiệp vụ và hướng dẫn từng bước ở `docs/huong-dan/`, chụp ảnh có đánh số bằng `make guide` (kịch bản ở `apps/admin/guide/`), mở từng ảnh ra xem, và ghi kết quả thử ở `docs/kiem-thu/`.

## Lệnh
Ở thư mục gốc (`make` tự tìm JDK 25): `make test` (nhanh, không cần Docker), `make format`, `make verify` (thêm `*IT` trên PostgreSQL thật, **bắt buộc** khi đụng SQL, migration, transaction), `make up` + `make run` + `make smoke` (chạy thử thật qua Keycloak), `make scan` (khóa bị lộ, lỗ hổng). Không coi là xong nếu `*IT` chưa chạy.

Web: `make web`, `make web-guest` (chạy), `make web-check` (định dạng, kiểu, test, build), `make web-api` (sinh lại client sau khi đổi API), `make e2e` (trình duyệt thật, **bắt buộc** khi đụng đăng nhập, quyền, luồng lưu; chạy cạnh quán mẫu và `make web` đang mở: `make run-test` + `make e2e-aside`, `make guide-aside`, xem `docs/10-devops.md`), `make guide` (chụp lại ảnh hướng dẫn), `make preview` (chụp mọi màn hình với dữ liệu xấu ở ba cỡ, kiểm axe và kéo ngang, không cần Docker; **bắt buộc** khi đổi giao diện, và phải mở ảnh ra xem).

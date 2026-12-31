# 75. Lưu đăng ký chạy thí điểm

**Ngày thử:** 28/12/2026, máy dev · **Đặc tả:** [LND-1](../specs/LND-1-luu-dang-ky-chay-thi-diem.md) · **Hướng dẫn:** [bài 8, mục 7](../huong-dan/8-van-hanh-omnistock.md#7-gọi-lại-người-đăng-ký) · **Kết luận: đạt trên máy dev, mức Đỏ nên chờ người đọc từng dòng**

| Tiêu chí | Cách thử | Kết quả |
|---|---|---|
| AC1. Đủ thông tin và đồng ý thì lưu một dòng | `PilotRequestIT`; gửi thật từ form ở 1440 và 390 rồi xem database | Đạt |
| AC2. Gửi lại cùng mã vẫn một dòng | `PilotRequestIT`; form giữ nguyên mã khi bấm lại sau lỗi | Đạt |
| AC3. Thiếu đồng ý, số sai | 9 kiểu dữ liệu sai đều 400, không lưu | Đạt |
| AC4. Chỉ người vận hành | Chưa đăng nhập 401, chủ quán 403; truy vấn thẳng bằng role ứng dụng thấy 0 dòng | Đạt |
| AC5. Gửi dồn dập | 12 lần từ một địa chỉ bị chặn 429, địa chỉ khác vẫn gửi được | Đạt |
| AC6. Quá 12 tháng | Dòng 12 tháng 1 giờ bị xóa, dòng 11 tháng còn | Đạt |
| AC7. Mất mạng, máy chủ lỗi | Giữ chữ đã gõ, bấm lại được, có nút tự gửi tin | Đạt |
| Hai người cùng ghi kết quả | Người sau nhận `EDIT_CONFLICT` | Đạt |

Test: `PilotRequestIT` 8/8, `contact.spec.ts` 6/6, `pilot-request.spec.ts` 2/2 qua Keycloak thật. Toàn bộ API trên cây đầy đủ, có cả ORD-5: 89 test nhanh và 866 IT, 0 lỗi.

## Còn lại
- `make scan` (29/12/2026) còn đỏ ở bước tìm khóa: gitleaks báo `MAPS_KEY` trong `.env.local` ở máy. Tệp này nằm trong `.gitignore`, không vào image; chưa quyết có bỏ qua nó khi quét hay không. Chạy riêng các bước sau đó đều đạt: Dockerfile, workflow, cấu hình hạ tầng, và hai image không có lỗ hổng mức cao hay nghiêm trọng đã có bản vá.
- Lời đồng ý và trang quyền riêng tư: **chưa xác minh**, cần luật sư.
- Chưa có số liên hệ của Omnistock để người đăng ký nhắn xin xóa.

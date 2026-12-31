---
name: backend-security
description: Bảo mật khi viết backend Omnistock - đường dẫn API và quyền, Spring Security, dữ liệu đầu vào, SQL, webhook và chữ ký, gọi ra ngoài (SSRF), tải file, mã hóa token sàn, giới hạn tần suất, log và dữ liệu cá nhân. Dùng khi thêm hoặc sửa endpoint, filter, SecurityConfig, webhook, HTTP client, upload, xuất file, mã hóa, cấu hình, thư viện trong apps/api.
---

# Bảo mật backend Omnistock

Đọc cùng `tenant-isolation` (dữ liệu giữa các quán) và `fraud-controls` (gian lận nội bộ). Rà soát trước merge: `owasp-security`. Mối đe dọa: `docs/03-chong-gian-lan-pha-hoai.md`, mục 3.

Sửa `SecurityConfig`, `TenantAccessFilter`, mã hóa, webhook, quyền là **mức Đỏ**: cần đặc tả đã duyệt và người đọc từng dòng.

## Đã có, đừng làm lại hay phá

- Mọi đường dẫn mặc định cần đăng nhập **và** cần quán. Chỉ `/actuator/health`, `/api/v1/platform/`, `/api/v1/me/`, `/api/v1/invitations/accept` và `/api/v1/public/` là ngoại lệ.
- `/api/v1/public/` là đường duy nhất không cần đăng nhập (khách đặt web, tự điền hóa đơn; ORD-3, EIN-1): `GuestAccessFilter` đọc mã bàn, giới hạn tần suất rồi mới mở phạm vi quán; controller nhận `Guest`, service phải tìm bàn theo mã trước khi trả bất cứ gì. Hai đường không cần mã: ảnh món, và gửi đăng ký thí điểm (LND-1, chỉ ghi, mức riêng theo IP). Không thêm đường công khai ở chỗ khác.
- Token kiểm chữ ký, hạn, nơi phát hành, `audience`. Vai trò trong quán đọc từ database mỗi request nên ngừng nhân viên có hiệu lực ngay.
- API chỉ nhận Bearer token, không cookie, nên tắt CSRF là đúng. **Ngày nào dùng cookie đăng nhập thì phải bật lại.**
- RLS, tài khoản database ít quyền, log database không kèm giá trị cột, tài liệu API tắt ngoài local.

- Giới hạn tần suất theo người, theo quán, và riêng cho nhận lời mời (`RequestLimitFilter`, mức ở `omnistock.limits`), đếm trong bộ nhớ từng máy. Khách quét QR có mức riêng theo IP, bàn, quán. Đường mới dò được (OTP, tra bill) cần thêm mức riêng.
- Keycloak chặn mật khẩu phổ biến (`infra/keycloak`).
- Hai lớp bắt buộc cho chủ quán và người vận hành: `Identity.secondFactor()` đọc `acr`/`amr`; `TenantAccessFilter`, `OperatorSecondFactorFilter`, `InvitationService` trả `SECOND_FACTOR_REQUIRED`. Luồng ở hai file realm, lý do từng thiết lập ở TEN-1 D4. **Không bật lại client `account`** và không dùng luồng quên mật khẩu mặc định: cả hai gỡ được lớp thứ hai.
- Luật theo đường dẫn mà bỏ sót là **mở cửa** thì so bằng `RequestMatcher` dùng chung với `SecurityConfig`, không so chuỗi `getRequestURI()`: `/api/v1/%70latform` lọt qua so chuỗi (đã gặp).

**Chưa có:** SAST trong CI. Đừng viết code hay tài liệu như thể chúng đã có.

## Endpoint mới

1. Nhận `CurrentUser`; kiểm vai trò và cửa hàng (`canAccessStore`) ở dòng đầu của service. Không kiểm ở controller, không dựa vào việc web đã ẩn nút.
2. Lấy bản ghi theo ID rồi mới kiểm quyền trên **chính bản ghi đó**, kể cả ID nằm trong body hoặc danh sách.
3. Không tìm thấy và không thuộc về: cùng trả 404.
4. Request là record riêng, chỉ có trường client được phép gửi. Không nhận `tenantId`, `role`, `status`, `total`, `approvedBy` từ client; không gắn thẳng JSON vào entity.
5. Mọi chuỗi có `@Size`, danh sách có giới hạn số phần tử, số có min/max, trang có trần. Tập giá trị đóng thì dùng enum.
6. Phản hồi chỉ có trường màn hình cần. Không trả token sàn, băm mã mời, số điện thoại đầy đủ khi chỉ cần 3 số cuối.
7. Đường công khai (đơn web, tra bill) dùng mã ngẫu nhiên từ 128 bit, không dùng số thứ tự; trả tối thiểu dữ liệu và phải có giới hạn tần suất trước khi mở.

## Dữ liệu vào câu lệnh

- JPQL và SQL luôn dùng tham số. Tên cột sắp xếp không truyền tham số được: ánh xạ từ enum, không nối chuỗi.
- `LIKE`: thoát `%`, `_`. Không dùng `ObjectInputStream`, SpEL từ dữ liệu người dùng, `Runtime.exec`, kiểu đa hình mặc định của Jackson.
- XML (hóa đơn điện tử): tắt DTD bằng `disallow-doctype-decl`.
- Xuất CSV/Excel: ô bắt đầu bằng `=`, `+`, `-`, `@`, tab, xuống dòng có thể chạy thành công thức khi mở. Chuỗi thì thêm `'` ở đầu; số ghi đúng kiểu số.

## Webhook

Đường webhook không có token nên chữ ký là lớp chặn duy nhất. Thứ tự: giới hạn kích thước → đọc **byte gốc** → kiểm chữ ký → lưu có khóa duy nhất → trả 200 → worker gọi lại API nguồn để lấy số thật.

```java
static boolean valid(byte[] secret, long timestamp, byte[] rawBody, String signatureHex, Instant now) {
  if (Duration.between(Instant.ofEpochSecond(timestamp), now).abs().compareTo(TOLERANCE) > 0) {
    return false;
  }
  byte[] given;
  try {
    given = HexFormat.of().parseHex(signatureHex);
  } catch (IllegalArgumentException e) {
    return false;
  }
  try {
    var mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret, "HmacSHA256"));
    mac.update((timestamp + ".").getBytes(StandardCharsets.US_ASCII));
    return MessageDigest.isEqual(mac.doFinal(rawBody), given); // không dùng equals
  } catch (GeneralSecurityException e) {
    throw new IllegalStateException(e);
  }
}
```

Mẫu này đã chạy với 6 ca: đúng, sửa nội dung, sửa thời gian, phát lại muộn, chữ ký rác, chữ ký rỗng. **Mỗi bên ghép chuỗi để ký một kiểu**: theo tài liệu chính thức của họ (`docs/07-tich-hop-kenh.md`). Bên nào không ký thời gian thì chống phát lại bằng khóa duy nhất. Thiếu khóa cấu hình thì từ chối, không bỏ qua bước kiểm.

## Gọi ra ngoài

- Địa chỉ gọi tới lấy từ cấu hình. Không gọi URL do người dùng hay webhook gửi. Nếu buộc phải làm: chỉ `https`, danh sách tên miền cho phép, chặn IP nội bộ **sau khi** phân giải tên miền, không tự theo chuyển hướng.
- Luôn đặt hạn kết nối, hạn đọc và trần dung lượng phản hồi. Không gọi mạng trong transaction.
- Không tắt kiểm tra chứng chỉ TLS, kể cả để "thử nhanh".

## File

- Nhận loại theo nội dung thật, giới hạn dung lượng và số điểm ảnh, mã hóa lại ảnh. Không nhận SVG, HTML.
- Tên lưu do server sinh, có tiền tố quán; tên gốc chỉ để hiển thị. Phục vụ từ tên miền riêng, kèm `nosniff`. Tài liệu nhạy cảm qua URL ký ngắn hạn, kiểm quyền trước khi ký.

## Khóa và mã hóa

- Khóa lấy từ biến môi trường, không có giá trị mặc định: thiếu thì ứng dụng không khởi động.
- Mã dùng một lần: `SecureRandom` từ 128 bit, **chỉ lưu băm**, có hạn, dùng xong là hủy.
- Token sàn: AES-256-GCM, nonce mới mỗi lần, dữ liệu kèm theo (AAD) là `tenant_id` + `connection_id` để không tráo được giữa hai quán, có mã phiên bản khóa để đổi khóa. Không tự nghĩ thuật toán.
- Mật khẩu là việc của Keycloak. Ứng dụng không nhận, không lưu.

## Lạm dụng

- Giới hạn tần suất theo người dùng, theo quán và theo IP cho: nhận lời mời, OTP, tra bill, đơn web, xuất file. OTP có thêm trần chi phí mỗi ngày.
- Một quán bị đánh không được làm chậm quán khác: hạn mức tính theo quán.
- Hai request song song phải do database phân xử (ràng buộc duy nhất, cập nhật có điều kiện), không phải "đọc rồi ghi".

## Lỗi và log

- Lỗi khi kiểm quyền hoặc chữ ký thì từ chối. Không `catch` rồi cho đi tiếp.
- Client không thấy stack trace, câu SQL, tên bảng, đường dẫn máy chủ.
- Ghi log: đăng nhập, bị từ chối quyền, chữ ký sai, vượt giới hạn; kèm mã trace, quán, mã người dùng. Không ghi token, mã mời, OTP, email, số điện thoại, nội dung webhook. Chuỗi người dùng nhập phải bỏ ký tự xuống dòng.
- Thao tác nhạy cảm ghi `AuditLog` trong cùng transaction.

## Test bắt buộc

- [ ] Không token → 401; thiếu vai trò → 403; ID của quán khác → 404; nhân viên cửa hàng khác → bị từ chối
- [ ] Gửi thêm trường cấm (`role`, `tenantId`, `total`) → không có tác dụng
- [ ] Vượt giới hạn độ dài, số phần tử, số âm → 400
- [ ] Gửi lại và gửi song song → một kết quả
- [ ] Webhook: đủ 6 ca chữ ký, thêm ca gửi trùng
- [ ] Phản hồi và log không chứa dữ liệu nhạy cảm
- [ ] `make verify` và `make scan` đều đạt

---
name: java-conventions
description: Quy ước viết code Java/Spring của Omnistock - cấu trúc module, Lombok, entity JPA, service, controller, lỗi nghiệp vụ, cấu hình, null, log, test. Dùng mỗi khi viết, sửa hoặc review file .java, thêm thư viện vào pom.xml, thêm endpoint, entity, service, cấu hình trong apps/api.
---

# Quy ước Java của Omnistock

Dòng có **[máy]** đã được kiểm tự động, vi phạm thì build đỏ. Mẫu để làm theo: `catalog/internal` (`Item`, `MenuService`, `MenuController`, `MenuIT`).

## Module
- `vn.omnistock.<module>` là API cho module khác, giữ thật nhỏ; phần còn lại ở `internal`, package-private. **[máy]**
- Module gọi nhau qua interface công khai (như `StoreDirectory`), không đọc bảng, không import entity của nhau. **[máy]**
- Giữa hai aggregate chỉ giữ ID, không `@ManyToOne`.

## Lombok
| Dùng | Ở đâu |
|---|---|
| `@RequiredArgsConstructor` | Mọi `@Service`, `@RestController`, `@Repository`; field `private final` |
| `@Slf4j` | Nơi cần log |
| `@NoArgsConstructor(access = PROTECTED)` | Entity |
| `@Getter(AccessLevel.PACKAGE)` | Trên class entity; nếu entity có tập con thì đặt trên từng field, còn tập con tự viết để trả bản sao |

- Accessor là `name()`, không phải `getName()`, giống record (`lombok.config`).
- Cấm `@Data`, `@Value`, `@Setter`, `@ToString`, `@EqualsAndHashCode`, `@SneakyThrows`. **[máy]** Trên entity chúng kéo dữ liệu lazy, gọi vòng, hoặc mở đường sửa bỏ qua quy tắc. Dữ liệu không đổi thì dùng `record`.
- Không dùng MapStruct: chuyển đổi viết tay bằng `view()` hoặc `of(...)`, ngắn và được trình biên dịch kiểm.

## Entity
- Kế thừa `VersionedEntity` (sửa được) hoặc `TenantEntity` (chỉ ghi thêm, có `@Immutable`). **[máy]**
- Đổi trạng thái bằng method có tên nghiệp vụ (`markSoldOut`, `changePrice`), không có setter.
- Bảng chỉ cho sửa một số cột (`GRANT UPDATE (…)`) thì entity cần `@DynamicUpdate`.
- Điền đủ dữ liệu rồi mới `save`. Entity không ra khỏi service; trả record.
- Tiền là `long`; `Long` + `@Nullable` chỉ khi "không có giá" mang nghĩa riêng. Không `double`, `float`, `BigDecimal`. **[máy]**

## Service
- `@Transactional` ở method của service, `readOnly = true` khi chỉ đọc. Gọi method có `@Transactional` trong cùng class thì annotation không có tác dụng.
- Kiểm quyền ở dòng đầu, nhận `CurrentUser` làm tham số.
- Không biết gì về HTTP. **[máy]** Từ chối vì nghiệp vụ: `throw BusinessException.conflict("LAST_OWNER", "Quán phải còn ít nhất một chủ quán")`. `code` không đổi về sau vì client dựa vào nó. Không có và không thuộc về: cùng một `BusinessException.notFound()`. Thiếu quyền: `AccessDeniedException`.
- Ghi nhật ký (`AuditLog`) trong cùng transaction với thao tác nhạy cảm.
- Module dưới báo việc cho module trên bằng sự kiện: record công khai, `ApplicationEventPublisher`, phát **sau** `AuditLog.record`; bên nghe dùng `@EventListener` và chạy cùng transaction. Mẫu: `ItemsCancelledAfterBill` → `RiskRules`. Việc gọi mạng không được làm ở đây.
- Duyệt việc của người khác: `StaffDirectory.requireNotOwnRequest`. Thứ tự khóa: phiên bàn → bàn → đơn → ca → nhật ký.
- Cần transaction theo đoạn thì nhận `TransactionTemplate`.

## Controller
- Chỉ kiểm hình thức (`@Valid`), gọi service, chọn mã HTTP. Không dùng repository. **[máy]**
- Trường số và boolean bắt buộc dùng kiểu có thể null + `@NotNull`: thiếu giá phải bị từ chối, không thành 0 đồng.
- Không `try/catch`; `ApiExceptionHandler` lo việc trả lỗi theo RFC 9457.

## Null, cấu hình, log
- Mặc định không có `null`. Giá trị có thể thiếu thì ghi `@Nullable` (org.jspecify). **[máy: NullAway]** Kết quả "có thể không có" trả `Optional`. Không tắt cảnh báo, trừ `NullAway.Init` ở constructor entity.
- Cấu hình là record `@ConfigurationProperties("omnistock.<module>")` + `@Validated`, có mặc định. Không `@Value`, không rẽ nhánh theo profile.
- Log bằng tham số (`log.warn("Từ chối ghi: {}", x)`). Không log email, số điện thoại, tên khách, token, mã mời. Đã ném lỗi thì không log thêm.

## Test
- `*Test` chạy không cần Docker; `*IT` kế thừa `ShopIT` (quán hai cửa hàng, có sẵn `member`, `ok`, `refusal`, `overlap`) hoặc `PostgresIT`, chạy bằng role ứng dụng. Tên test nói hành vi.
- Endpoint mới: có ca tenant khác, ca thiếu quyền, ca gửi lại. Đường đọc mở cho nhân viên thì khai ở `ReadAccessIT`. **[máy]** API đọc danh sách: có test đếm câu lệnh.
- Tranh chấp phải ép chắc chắn xảy ra (mẫu trong `MenuIT`), không dựa vào may rủi hay `Thread.sleep`.

## Thêm thư viện
Chỉ thêm khi có chỗ dùng ngay trong PR đó. Nêu lý do, giấy phép; phiên bản để Spring Boot quản nếu được. Đã cân nhắc và lý do chưa thêm: `docs/adr/0006-nen-tang-java.md`.

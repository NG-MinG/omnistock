# ADR-0006: Công cụ nền cho code Java

**Trạng thái:** Đã chốt 22/12/2026 theo yêu cầu của chủ dự án.

**Bối cảnh.** Bản đầu có nhiều constructor, accessor viết tay, lỗi HTTP ném thẳng từ service, chưa có tài liệu API, đo độ phủ hay theo dõi. Quy ước chỉ nằm trong đầu người viết.

**Quyết định.** Cái gì máy kiểm được thì để máy kiểm; phần còn lại ghi trong skill [`java-conventions`](../../.claude/skills/java-conventions/SKILL.md).

| Thêm | Để làm gì |
|---|---|
| Lombok, giới hạn bằng `lombok.config` | Bỏ constructor, accessor, logger viết tay. `@Data`, `@Setter`, `@ToString`... bị cấm vì gây lỗi với entity JPA |
| Error Prone + NullAway | Bắt lỗi lúc biên dịch. Trong Omnistock, giá `null` có nghĩa riêng ("theo giá chung") nên phải ghi rõ chỗ nào được `null` |
| ArchUnit (có sẵn trong Modulith) | Kiểm quy ước: tiền không phân số, controller không dùng repository, service không biết HTTP |
| Module `error` | `BusinessException` và một định dạng lỗi RFC 9457 có `code` cố định cho client |
| springdoc | Sinh OpenAPI. Tắt mặc định, chỉ bật ở local |
| OpenTelemetry starter | Trace, metric; mã trace có sẵn trong log |
| JaCoCo | Nhánh ≥ 80%, gộp cả test PostgreSQL thật |
| CycloneDX, Enforcer, Maven wrapper, DevTools | Danh sách thành phần; chặn sai JDK; ai cũng build cùng một bản Maven; tự nạp lại khi sửa code |

**Chưa thêm, và lý do**

| Thư viện | Lý do |
|---|---|
| `spring-boot-docker-compose` | **Không dùng.** Nó tự nối database bằng tài khoản trong compose, tức là superuser, và RLS bị bỏ qua mà không ai thấy |
| MapStruct | Chuyển đổi hiện ngắn, viết tay dễ đọc hơn. Xem lại khi có DTO lớn từ sàn |
| Spring Data Redis, Bucket4j | Giới hạn tần suất hiện đếm trong bộ nhớ bằng một class ngắn (`RequestLimits`), đủ cho một máy. Thêm khi chạy từ hai bản API hoặc cần cache chung |
| JobRunr, outbox | Xem [ADR-0010](0010-hang-doi-viec-sau-commit.md) |
| Spring Cloud, Kafka | Một khối ứng dụng, chưa cần |

**Hệ quả.** Error Prone cần cờ JVM trong `.mvn/jvm.config`, và mỗi lần lên JDK phải chờ nó hỗ trợ. Người mới cần cài plugin Lombok cho IDE.

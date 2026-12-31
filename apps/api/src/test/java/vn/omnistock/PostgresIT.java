package vn.omnistock;

import java.nio.file.Path;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.MountableFile;
import vn.omnistock.tenancy.TenantContext;

/** Chạy bằng đúng role ứng dụng trên PostgreSQL thật; superuser sẽ bỏ qua RLS và cho đạt giả. */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class PostgresIT {
  protected static final PostgreSQLContainer DB =
      new PostgreSQLContainer("postgres:18-alpine")
          .withDatabaseName("omnistock")
          .withCopyFileToContainer(
              MountableFile.forHostPath(Path.of("../../infra/local/postgres-init.sql")),
              "/docker-entrypoint-initdb.d/init.sql");

  protected static final GenericContainer<?> STORAGE =
      new GenericContainer<>("versity/versitygw:v1.12.0")
          .withEnv("ROOT_ACCESS_KEY", "local-only")
          .withEnv("ROOT_SECRET_KEY", "local-only")
          .withCreateContainerCmdModifier(c -> c.withEntrypoint("sh", "-c"))
          .withCommand(
              new String[] {
                "mkdir -p /data/omnistock && exec versitygw --health /health posix /data"
              })
          .withExposedPorts(7070)
          .waitingFor(Wait.forHttp("/health"));

  /** Kho neo nhật ký: tài khoản khác, có phiên bản để bật được Object Lock. */
  protected static final GenericContainer<?> VAULT =
      new GenericContainer<>("versity/versitygw:v1.12.0")
          .withEnv("ROOT_ACCESS_KEY", "vault-local-only")
          .withEnv("ROOT_SECRET_KEY", "vault-local-only")
          .withCreateContainerCmdModifier(c -> c.withEntrypoint("sh", "-c"))
          .withCommand(
              new String[] {
                "mkdir -p /vault/data /vault/versions && exec versitygw --health /health posix"
                    + " --versioning-dir /vault/versions /vault/data"
              })
          .withExposedPorts(7070)
          .waitingFor(Wait.forHttp("/health"));

  static {
    // Lần lượt: khởi động song song ở đây sẽ kẹt, vì luồng phụ phải chờ lớp này nạp xong.
    DB.start();
    STORAGE.start();
    VAULT.start();
  }

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry registry) {
    registry.add("DB_URL", DB::getJdbcUrl);
    registry.add("DB_APP_PASSWORD", () -> "local-only");
    registry.add("DB_OWNER_PASSWORD", () -> "local-only");
    registry.add(
        "S3_ENDPOINT", () -> "http://" + STORAGE.getHost() + ":" + STORAGE.getMappedPort(7070));
    registry.add("S3_REGION", () -> "us-east-1");
    registry.add("S3_BUCKET", () -> "omnistock");
    registry.add("S3_ACCESS_KEY", () -> "local-only");
    registry.add("S3_SECRET_KEY", () -> "local-only");
    registry.add(
        "AUDIT_S3_ENDPOINT", () -> "http://" + VAULT.getHost() + ":" + VAULT.getMappedPort(7070));
    registry.add("AUDIT_S3_REGION", () -> "us-east-1");
    registry.add("AUDIT_S3_BUCKET", () -> "omnistock-audit");
    registry.add("AUDIT_S3_ACCESS_KEY", () -> "vault-local-only");
    registry.add("AUDIT_S3_SECRET_KEY", () -> "vault-local-only");
    registry.add("omnistock.audit.anchor.cron", () -> "-"); // test tự gọi, không chờ tới giờ
  }

  @Autowired protected MockMvc mvc;
  @Autowired protected JdbcClient jdbc;
  @Autowired protected PlatformTransactionManager transactions;
  @MockitoBean JwtDecoder jwtDecoder;

  protected long count(String table) {
    return jdbc.sql("select count(*) from " + table).query(Long.class).single();
  }

  protected <T> T inTenant(UUID tenant, Supplier<T> work) {
    return TenantContext.<T, RuntimeException>callAs(
        tenant, () -> new TransactionTemplate(transactions).execute(s -> work.get()));
  }

  protected static String randomTaxCode() {
    return "%012d"
        .formatted(Math.floorMod(UUID.randomUUID().getMostSignificantBits(), 1_000_000_000_000L));
  }

  /** Người đã đăng nhập Keycloak bằng hai lớp, với email đã xác minh. */
  protected static RequestPostProcessor login(UUID userId, String email) {
    return login(userId, email, "2");
  }

  /** Như {@link #login}, nhưng mới chỉ qua mật khẩu. */
  protected static RequestPostProcessor passwordOnly(UUID userId, String email) {
    return login(userId, email, "1");
  }

  private static RequestPostProcessor login(UUID userId, String email, String acr) {
    return SecurityMockMvcRequestPostProcessors.jwt()
        .jwt(t ->
            t.subject(userId.toString())
                .claim("email", email)
                .claim("email_verified", true)
                .claim("acr", acr))
        .authorities();
  }

  protected static RequestPostProcessor operator() {
    return SecurityMockMvcRequestPostProcessors.jwt()
        .jwt(t -> t.subject(UUID.randomUUID().toString()).claim("acr", "2"))
        .authorities(new SimpleGrantedAuthority("ROLE_PLATFORM_OPERATOR"));
  }
}

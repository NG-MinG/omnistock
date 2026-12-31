package vn.omnistock.audit.internal;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.slf4j.LoggerFactory;
import tools.jackson.core.JacksonException;
import vn.omnistock.audit.internal.AnchorVault.Stored;
import vn.omnistock.storage.S3Account;

/**
 * Đối chiếu nhật ký với các tệp neo. Chạy riêng, không cần ứng dụng: {@code java -cp app.jar
 * vn.omnistock.audit.internal.AuditCheck [--from=2026-12-24T00:00:00Z]}. Thoát 0 là khớp, 1 là có
 * sai lệch, 2 là chưa kiểm được. Quy tắc: docs/specs/RSK-1.
 */
@RequiredArgsConstructor
class AuditCheck {
  enum Problem {
    CHAIN_BROKEN,
    ANCHOR_MISMATCH,
    ROWS_MISSING,
    NOT_ANCHORED,
    ANCHOR_TAMPERED,
    ANCHOR_STALE,
    ANCHOR_UNLOCKED
  }

  record Finding(Problem problem, String detail) {}

  record Result(List<Finding> findings, long rows, long files, long skippedFiles) {}

  static final Duration STALE_AFTER = Duration.ofHours(3);

  /** Dòng ghi sát lúc neo có thể commit ngay sau khi đã đọc danh sách. */
  private static final Duration COMMIT_SLACK = Duration.ofMinutes(10);

  private static final byte[] CHAIN_START = {0};
  private static final int MAX_FINDINGS = 200;

  private final Connection database;
  private final AnchorVault vault;
  private final List<Finding> findings = new ArrayList<>();
  private final Map<UUID, TreeMap<Long, String>> anchors = new HashMap<>();

  /** Chỉ in lỗi đầu tiên của mỗi loại ở mỗi cửa hàng: một chỗ sai kéo theo mọi dòng phía sau. */
  private final HashSet<String> reported = new HashSet<>();

  static void main(String[] args) {
    // Không có Spring nên logback in cả DEBUG, gồm từng request tới kho.
    ((Logger) LoggerFactory.getLogger(Logger.ROOT_LOGGER_NAME)).setLevel(Level.ERROR);
    int exit;
    try {
      exit = compare(args) ? 0 : 1;
    } catch (SQLException | RuntimeException e) {
      System.err.println("CHƯA KIỂM ĐƯỢC: " + e);
      exit = 2; // khác 1, để hỏng mạng không bị đọc thành nhật ký bị sửa
    }
    System.exit(exit);
  }

  private static boolean compare(String[] args) throws SQLException {
    var from =
        Arrays.stream(args)
            .filter(a -> a.startsWith("--from="))
            .map(a -> Instant.parse(a.substring("--from=".length())))
            .findFirst()
            .orElse(Instant.EPOCH);
    var account =
        new S3Account(
            URI.create(env("AUDIT_S3_ENDPOINT")),
            env("AUDIT_S3_REGION"),
            env("AUDIT_S3_ACCESS_KEY"),
            env("AUDIT_S3_SECRET_KEY"));
    try (var s3 = account.connect();
        var database =
            DriverManager.getConnection(
                env("DB_URL"), env("DB_OWNER_USER"), env("DB_OWNER_PASSWORD"))) {
      database.setReadOnly(true);
      database.setAutoCommit(false); // cần để đọc cuốn chiếu
      var result =
          new AuditCheck(database, new AnchorVault(s3, env("AUDIT_S3_BUCKET")))
              .run(from, Instant.now());
      result.findings().forEach(f -> System.out.println(f.problem() + " " + f.detail()));
      System.out.printf(
          "nhật ký: %d dòng, tệp neo: %d, bỏ qua: %d, sai lệch: %d%n",
          result.rows(), result.files(), result.skippedFiles(), result.findings().size());
      System.out.println(result.findings().isEmpty() ? "ĐẠT" : "KHÔNG ĐẠT");
      return result.findings().isEmpty();
    }
  }

  private static String env(String name) {
    var value = System.getenv(name);
    if (value == null || value.isBlank()) {
      throw new IllegalStateException("Thiếu biến môi trường " + name);
    }
    return value;
  }

  Result run(Instant from, Instant now) throws SQLException {
    var contents = vault.list();
    var files = contents.versions().stream().filter(f -> !f.storedAt().isBefore(from)).toList();
    contents.deletedKeys().forEach(k -> report(Problem.ANCHOR_TAMPERED, k, "có dấu xóa: " + k));
    // Đọc kho trước, database sau: nhật ký chỉ dài thêm nên không báo nhầm là mất dòng.
    readAnchors(files);
    var newest = files.stream().max(Comparator.comparing(Stored::storedAt)).orElse(null);
    checkNewest(newest, now);
    long rows = checkRows(newest == null ? Instant.MIN : newest.storedAt().minus(COMMIT_SLACK));
    return new Result(
        List.copyOf(findings), rows, files.size(), contents.versions().size() - files.size());
  }

  private void readAnchors(List<Stored> files) {
    var keys = new HashSet<String>();
    for (var file : files) {
      if (!keys.add(file.key())) {
        report(Problem.ANCHOR_TAMPERED, file.key(), "bị ghi đè: " + file.key());
      }
      try {
        for (var head : vault.read(file)) {
          var known =
              anchors
                  .computeIfAbsent(head.tenant(), t -> new TreeMap<>())
                  .putIfAbsent(head.seq(), head.hash());
          if (known != null && !known.equals(head.hash())) {
            report(
                Problem.ANCHOR_TAMPERED,
                head.tenant(),
                "hai tệp neo khác nhau ở cửa hàng %s dòng %d".formatted(head.tenant(), head.seq()));
          }
        }
      } catch (JacksonException e) {
        report(Problem.ANCHOR_TAMPERED, file.key(), "không đọc được: " + file.key());
      }
    }
  }

  private void checkNewest(@Nullable Stored newest, Instant now) {
    if (newest == null) {
      report(Problem.ANCHOR_STALE, "", "chưa có tệp neo nào");
      return;
    }
    if (newest.storedAt().isBefore(now.minus(STALE_AFTER))) {
      report(Problem.ANCHOR_STALE, "", "lần neo mới nhất: " + newest.storedAt());
    }
    if (!vault.locked(newest, now)) {
      report(Problem.ANCHOR_UNLOCKED, "", "tệp không bị khóa: " + newest.key());
    }
  }

  /** Tự tính lại băm. Công thức phải khớp hàm {@code audit_hash} trong V1. */
  private long checkRows(Instant mustBeAnchored) throws SQLException {
    long rows = 0;
    try (var statement = database.createStatement()) {
      statement.setFetchSize(1000);
      try (var row =
          statement.executeQuery(
              """
              select tenant_id, seq, occurred_at, prev_hash, hash,
                jsonb_build_array(tenant_id, seq, extract(epoch from occurred_at),
                  actor_id, action, payload)::text
              from public.audit_log order by tenant_id, seq\
              """)) {
        var sha256 = MessageDigest.getInstance("SHA-256");
        UUID tenant = null;
        long lastSeq = 0;
        byte[] lastHash = CHAIN_START;
        TreeMap<Long, String> expected = new TreeMap<>();
        while (row.next()) {
          rows++;
          var current = row.getObject(1, UUID.class);
          if (!current.equals(tenant)) {
            finish(tenant, lastSeq, expected);
            tenant = current;
            lastSeq = 0;
            lastHash = CHAIN_START;
            expected = anchors.getOrDefault(tenant, new TreeMap<>());
            anchors.remove(tenant);
          }
          long seq = row.getLong(2);
          byte[] hash = row.getBytes(5);
          sha256.update(row.getBytes(4));
          sha256.update(row.getString(6).getBytes(StandardCharsets.UTF_8));
          var where = "cửa hàng %s dòng %d".formatted(current, seq);
          if (seq != lastSeq + 1
              || !Arrays.equals(row.getBytes(4), lastHash)
              || !Arrays.equals(hash, sha256.digest())) {
            sha256.reset();
            report(Problem.CHAIN_BROKEN, current, where);
          }
          var known = expected.get(seq);
          if (known != null && !known.equals(HexFormat.of().formatHex(hash))) {
            report(Problem.ANCHOR_MISMATCH, current, where);
          }
          if ((expected.isEmpty() || seq > expected.lastKey())
              && row.getTimestamp(3).toInstant().isBefore(mustBeAnchored)) {
            report(Problem.NOT_ANCHORED, current, where);
          }
          lastSeq = seq;
          lastHash = hash;
        }
        finish(tenant, lastSeq, expected);
      }
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e); // mọi JDK đều có SHA-256
    }
    anchors.forEach((t, expected) -> finish(t, 0, expected));
    return rows;
  }

  private void finish(@Nullable UUID tenant, long lastSeq, TreeMap<Long, String> expected) {
    if (tenant != null && !expected.isEmpty() && expected.lastKey() > lastSeq) {
      report(
          Problem.ROWS_MISSING,
          tenant,
          "cửa hàng %s: đã neo tới dòng %d, còn tới dòng %d"
              .formatted(tenant, expected.lastKey(), lastSeq));
    }
  }

  private void report(Problem problem, Object where, String detail) {
    if (findings.size() < MAX_FINDINGS && reported.add(problem + " " + where)) {
      findings.add(new Finding(problem, detail));
    }
  }
}

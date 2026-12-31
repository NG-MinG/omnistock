package vn.omnistock.audit.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.S3Exception;
import vn.omnistock.ShopIT;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.audit.internal.AuditCheck.Finding;
import vn.omnistock.audit.internal.AuditCheck.Problem;
import vn.omnistock.storage.S3Account;

/**
 * Tiêu chí của docs/specs/RSK-1. Việc phá nhật ký làm bằng superuser trong một transaction không
 * bao giờ commit, nên không ảnh hưởng test khác. Mỗi test một bucket, vì tệp neo không xóa được.
 */
@ExtendWith(OutputCaptureExtension.class)
class AuditAnchorIT extends ShopIT {
  private static final Duration KEEP = Duration.ofHours(1);

  @Autowired AuditLog audit;
  @Autowired HeadReader reader;
  @Autowired AnchorProperties properties;

  S3Client s3;
  String bucket;
  AnchorVault vault;
  AuditAnchor anchor;
  Connection root;

  @BeforeEach
  void freshVault() throws SQLException {
    s3 = account(properties.endpoint()).connect();
    bucket = "neo-" + UUID.randomUUID();
    s3.createBucket(r -> r.bucket(bucket).objectLockEnabledForBucket(true));
    vault = new AnchorVault(s3, bucket);
    anchor = new AuditAnchor(reader, vault, KEEP);
    root = DB.createConnection("");
    root.setAutoCommit(false);
    write("MỘT");
    write("HAI");
    write("BA");
  }

  @AfterEach
  void undoTheDamage() throws SQLException {
    root.rollback();
    root.close();
    s3.close();
  }

  @Test
  void everyHourLeavesAFileEvenWhenNothingHappened() throws SQLException {
    anchor.anchor();
    anchor.anchor();
    write("BỐN");
    anchor.anchor();
    var files = vault.list().versions();
    assertThat(files).hasSize(3).allMatch(f -> vault.locked(f, Instant.now()));
    var sizes = files.stream().map(f -> vault.read(f).size()).sorted().toList();
    assertThat(sizes.get(0)).isZero();
    assertThat(sizes.get(1)).isEqualTo(1);
    assertThat(sizes.get(2)).isGreaterThan(1);
    assertThat(check()).isEmpty();
  }

  @Test
  void losingTheLastRowsIsNoticed() throws SQLException {
    var gone = openShop();
    inTenant(
        gone.id(),
        () -> {
          audit.record(gone.owner(), "TEST", Map.of());
          return null;
        });
    anchor.anchor();
    damage("delete from audit_log where tenant_id = '%s' and seq = 3".formatted(shop.id()));
    damage("delete from audit_log where tenant_id = '%s'".formatted(gone.id()));
    assertThat(databaseSaysBad()).isZero();
    assertThat(check())
        .extracting(Finding::problem)
        .containsExactly(Problem.ROWS_MISSING, Problem.ROWS_MISSING);
  }

  @Test
  void rewritingTheWholeChainIsNoticed() throws SQLException {
    anchor.anchor();
    rewriteChainFrom(2);
    assertThat(databaseSaysBad()).isZero();
    assertThat(check())
        .containsExactly(
            new Finding(Problem.ANCHOR_MISMATCH, "cửa hàng %s dòng 3".formatted(shop.id())));
  }

  @Test
  void aLaterAnchorDoesNotCoverUpAnEarlierOne() throws SQLException {
    anchor.anchor();
    rewriteChainFrom(1);
    vault.write(List.of(headOnRoot()), KEEP); // kẻ phá neo luôn chuỗi đã sửa
    assertThat(check())
        .extracting(Finding::problem)
        .contains(Problem.ANCHOR_TAMPERED)
        .hasSizeBetween(1, 2);
  }

  @Test
  void anEditIsNoticedEvenIfTheDatabaseFunctionLies() throws SQLException {
    anchor.anchor();
    damage(
        "update audit_log set payload = '{\"sửa\": 1}' where tenant_id = '%s' and seq = 2"
            .formatted(shop.id()));
    damage(
        """
        create or replace function audit_hash(r audit_log) returns bytea
        language sql stable as $$ select r.hash $$\
        """);
    assertThat(databaseSaysBad()).isZero();
    assertThat(check())
        .containsExactly(
            new Finding(Problem.CHAIN_BROKEN, "cửa hàng %s dòng 2".formatted(shop.id())));
  }

  @Test
  void onlyRowsOlderThanTheNewestAnchorMustBeInIt() throws SQLException {
    anchor.anchor();
    write("BỐN");
    assertThat(check()).isEmpty();
    // Danh sách trả ra bị đóng băng: tệp neo vẫn đều đặn nhưng thiếu một dòng đã cũ.
    damage(
        "update audit_log set occurred_at = now() - interval '1 hour' where tenant_id = '%s' and seq = 4"
            .formatted(shop.id()));
    rewriteChainFrom(4);
    assertThat(check())
        .containsExactly(
            new Finding(Problem.NOT_ANCHORED, "cửa hàng %s dòng 4".formatted(shop.id())));
  }

  @Test
  void anchorsCannotBeDeletedAndHidingThemIsNoticed() throws SQLException {
    anchor.anchor();
    var file = vault.list().versions().getFirst();
    assertThatThrownBy(() ->
            s3.deleteObject(r ->
                r.bucket(bucket)
                    .key(file.key())
                    .versionId(file.versionId())
                    .bypassGovernanceRetention(true)))
        .isInstanceOf(S3Exception.class);
    s3.putObject(r -> r.bucket(bucket).key(file.key()), RequestBody.fromString("{\"heads\":[]}"));
    s3.deleteObject(r -> r.bucket(bucket).key(file.key()));
    damage("delete from audit_log where tenant_id = '%s' and seq = 3".formatted(shop.id()));
    assertThat(check())
        .extracting(Finding::problem)
        .contains(Problem.ANCHOR_TAMPERED, Problem.ROWS_MISSING);
  }

  @Test
  void unreadableOrUnlockedFilesAreReported() throws SQLException {
    anchor.anchor();
    s3.putObject(
        r -> r.bucket(bucket).key("anchors/9999.json"), RequestBody.fromString("không phải json"));
    assertThat(check()).extracting(Finding::problem).contains(Problem.ANCHOR_TAMPERED);
    var plain = "thuong-" + UUID.randomUUID();
    s3.createBucket(r -> r.bucket(plain));
    s3.putObject(
        r -> r.bucket(plain).key("anchors/1.json"), RequestBody.fromString("{\"heads\":[]}"));
    var unlocked = new AnchorVault(s3, plain);
    assertThat(new AuditCheck(root, unlocked).run(Instant.EPOCH, Instant.now()).findings())
        .extracting(Finding::problem)
        .contains(Problem.ANCHOR_UNLOCKED);
  }

  @Test
  void silenceIsAProblem() throws SQLException {
    assertThat(check()).containsExactly(new Finding(Problem.ANCHOR_STALE, "chưa có tệp neo nào"));
    anchor.anchor();
    var later = Instant.now().plus(AuditCheck.STALE_AFTER).plusSeconds(1);
    assertThat(new AuditCheck(root, vault).run(Instant.EPOCH, later).findings())
        .extracting(Finding::problem)
        .contains(Problem.ANCHOR_STALE);
  }

  @Test
  void afterARestoreOlderAnchorsCanBeSetAside() throws Exception {
    anchor.anchor();
    damage("delete from audit_log where tenant_id = '%s' and seq = 3".formatted(shop.id()));
    Thread.sleep(1_100); // kho ghi giờ tới giây
    vault.write(headsOnRoot(), KEEP);
    assertThat(check()).extracting(Finding::problem).containsExactly(Problem.ROWS_MISSING);
    // --from so với đồng hồ của kho, không phải đồng hồ máy chạy đối chiếu.
    var restored =
        vault.list().versions().stream()
            .map(AnchorVault.Stored::storedAt)
            .max(Instant::compareTo)
            .orElseThrow();
    var result = new AuditCheck(root, vault).run(restored, Instant.now());
    assertThat(result.findings()).isEmpty();
    assertThat(result.skippedFiles()).isEqualTo(1);
  }

  @Test
  void aBrokenVaultOnlyDelaysTheAnchor(CapturedOutput output) throws SQLException {
    var down = new AnchorVault(account(URI.create("http://127.0.0.1:1")).connect(), bucket);
    var unlucky = new AuditAnchor(reader, down, KEEP);
    unlucky.hourly();
    assertThat(output).contains("Chưa neo được nhật ký").doesNotContain("vault-local-only");
    assertThat(vault.list().versions()).isEmpty();
    // Lần hỏng không được ghi nhớ là đã neo.
    assertThatThrownBy(unlucky::anchor).isNotNull();
    anchor.anchor();
    assertThat(check()).isEmpty();
  }

  @Test
  void theAppSeesOnlyHashesOfOtherShops() {
    assertThat(jdbc.sql("select count(*) from audit_heads()").query(Long.class).single())
        .isPositive();
    assertThat(jdbc.sql("select count(*) from audit_log").query(Long.class).single()).isZero();
    var other = openShop();
    assertThat(
            inTenant(
                other.id(),
                () -> jdbc.sql("select count(*) from audit_log").query(Long.class).single()))
        .isZero();
  }

  @Test
  void keysStayOutOfTheLog() {
    assertThat(properties.toString()).doesNotContain("vault-local-only");
    assertThat(account(properties.endpoint()).toString()).doesNotContain("vault-local-only");
  }

  private S3Account account(URI endpoint) {
    return new S3Account(
        endpoint, properties.region(), properties.accessKey(), properties.secretKey());
  }

  private void write(String action) {
    inTenant(
        shop.id(),
        () -> {
          audit.record(shop.owner(), action, Map.of("tiền", 1_000));
          return null;
        });
  }

  private List<Finding> check() throws SQLException {
    return new AuditCheck(root, vault).run(Instant.EPOCH, Instant.now()).findings();
  }

  private void damage(String sql) throws SQLException {
    try (var statement = root.createStatement()) {
      statement.execute(sql);
    }
  }

  /** Sửa một dòng rồi tính lại băm của nó và mọi dòng sau, như người hiểu rõ hệ thống sẽ làm. */
  private void rewriteChainFrom(int seq) throws SQLException {
    damage(
        """
        do $$
        declare r audit_log; prev bytea;
        begin
          select hash into prev from audit_log where tenant_id = '%1$s' and seq = %2$d - 1;
          for r in select * from audit_log where tenant_id = '%1$s' and seq >= %2$d order by seq loop
            if r.seq = %2$d then r.payload := '{"sửa": true}'; end if;
            r.prev_hash := coalesce(prev, '\\x00'::bytea);
            r.hash := audit_hash(r);
            update audit_log set payload = r.payload, prev_hash = r.prev_hash, hash = r.hash
             where tenant_id = r.tenant_id and seq = r.seq;
            prev := r.hash;
          end loop;
        end $$\
        """
            .formatted(shop.id(), seq));
  }

  private long databaseSaysBad() throws SQLException {
    try (var statement = root.createStatement();
        var rows = statement.executeQuery("select count(*) from audit_verify()")) {
      rows.next();
      return rows.getLong(1);
    }
  }

  private Head headOnRoot() throws SQLException {
    return headsOnRoot().stream().filter(h -> h.tenant().equals(shop.id())).findFirst().get();
  }

  private List<Head> headsOnRoot() throws SQLException {
    var heads = new ArrayList<Head>();
    try (var statement = root.createStatement();
        var rows =
            statement.executeQuery(
                "select tenant_id, seq, encode(hash, 'hex') from audit_heads()")) {
      while (rows.next()) {
        heads.add(new Head(rows.getObject(1, UUID.class), rows.getLong(2), rows.getString(3)));
      }
    }
    return heads;
  }
}

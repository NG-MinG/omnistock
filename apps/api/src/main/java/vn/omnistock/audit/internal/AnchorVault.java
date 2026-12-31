package vn.omnistock.audit.internal;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.ChecksumAlgorithm;
import software.amazon.awssdk.services.s3.model.ObjectLockMode;
import software.amazon.awssdk.services.s3.model.ObjectLockRetentionMode;
import software.amazon.awssdk.services.s3.model.S3Exception;
import tools.jackson.databind.json.JsonMapper;
import vn.omnistock.audit.internal.Head.Heads;

/** Kho giữ tệp neo. Bucket phải bật Object Lock từ lúc tạo. */
@RequiredArgsConstructor
class AnchorVault {
  private static final String FOLDER = "anchors/";
  private static final DateTimeFormatter PATH =
      DateTimeFormatter.ofPattern("yyyy/MM/dd/HHmmss").withZone(ZoneOffset.UTC);
  private static final JsonMapper JSON = JsonMapper.shared();

  private final S3Client s3;
  private final String bucket;

  /** Một phiên bản của một tệp. {@code storedAt} theo đồng hồ của kho. */
  record Stored(String key, String versionId, Instant storedAt) {}

  record Contents(List<Stored> versions, List<String> deletedKeys) {}

  void write(List<Head> heads, Duration keep) {
    var now = Instant.now();
    var key = FOLDER + PATH.format(now) + "-" + UUID.randomUUID() + ".json";
    s3.putObject(
        r ->
            r.bucket(bucket)
                .key(key)
                .contentType("application/json")
                .checksumAlgorithm(ChecksumAlgorithm.SHA256) // S3 đòi khi tệp có khóa
                .objectLockMode(ObjectLockMode.COMPLIANCE)
                .objectLockRetainUntilDate(now.plus(keep)),
        RequestBody.fromBytes(JSON.writeValueAsBytes(new Heads(heads))));
  }

  /** Mọi phiên bản, kể cả bản đã bị ghi đè hay bị dấu xóa che: khóa không cấm hai việc đó. */
  Contents list() {
    var pages = s3.listObjectVersionsPaginator(r -> r.bucket(bucket).prefix(FOLDER));
    return new Contents(
        pages.versions().stream()
            .map(v -> new Stored(v.key(), v.versionId(), v.lastModified()))
            .toList(),
        pages.deleteMarkers().stream().map(m -> m.key()).distinct().toList());
  }

  List<Head> read(Stored file) {
    var json =
        s3.getObjectAsBytes(r -> r.bucket(bucket).key(file.key()).versionId(file.versionId()));
    return JSON.readValue(json.asByteArray(), Heads.class).heads();
  }

  boolean locked(Stored file, Instant now) {
    try {
      var retention =
          s3.getObjectRetention(r -> r.bucket(bucket).key(file.key()).versionId(file.versionId()))
              .retention();
      return retention.mode() == ObjectLockRetentionMode.COMPLIANCE
          && retention.retainUntilDate().isAfter(now);
    } catch (S3Exception e) {
      if (e.statusCode() == 404 || e.statusCode() == 400) {
        return false; // tệp hoặc cả bucket không có khóa
      }
      throw e;
    }
  }
}

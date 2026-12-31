package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần đổi của một phần cấu hình. Chỉ thêm (docs/specs/TEN-18). */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ConfigVersion extends TenantEntity {
  enum Cause {
    EDIT,
    COPY,
    RESTORE
  }

  /**
   * @param id mã của bản sẽ ghi; trống thì tự sinh
   * @param sourceId chỉ khi trả về: như trước lần đổi nào
   */
  record Origin(Cause cause, @Nullable UUID id, @Nullable UUID sourceId) {
    static final Origin EDITED = new Origin(Cause.EDIT, null, null);
    static final Origin COPIED = new Origin(Cause.COPY, null, null);
  }

  @Id private UUID id;
  private @Nullable UUID storeId;

  @Enumerated(EnumType.STRING)
  private ConfigKey part;

  @JdbcTypeCode(SqlTypes.JSON)
  private String before;

  @JdbcTypeCode(SqlTypes.JSON)
  private String after;

  @Enumerated(EnumType.STRING)
  private Cause cause;

  private @Nullable UUID sourceId;
  private UUID actorId;
  private Instant changedAt;

  ConfigVersion(
      Origin origin,
      ConfigKey part,
      @Nullable UUID storeId,
      String before,
      String after,
      UUID actorId) {
    id = origin.id() == null ? UUID.randomUUID() : origin.id();
    this.storeId = storeId;
    this.part = part;
    this.before = before;
    this.after = after;
    cause = origin.cause();
    sourceId = origin.sourceId();
    this.actorId = actorId;
    changedAt = Instant.now();
  }
}

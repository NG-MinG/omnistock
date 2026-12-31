package vn.omnistock.dining.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Khách ở bàn đang mở nhờ nhân viên tới. */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class TableCall extends VersionedEntity {
  enum CallKind {
    STAFF,
    BILL
  }

  @Id private UUID id;
  private UUID storeId;
  private UUID sessionId;

  @Enumerated(EnumType.STRING)
  private CallKind kind;

  private Instant createdAt;
  private @Nullable UUID doneBy;
  private @Nullable Instant doneAt;

  TableCall(TableSession session, CallKind kind) {
    id = UUID.randomUUID();
    storeId = session.storeId();
    sessionId = session.id();
    this.kind = kind;
    createdAt = Instant.now();
  }

  void done(UUID by) {
    if (doneAt == null) {
      doneBy = by;
      doneAt = Instant.now();
    }
  }
}

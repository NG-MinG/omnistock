package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;

/**
 * Người muốn chạy thí điểm, gửi từ trang giới thiệu (docs/specs/LND-1). Chưa có cửa hàng nên không
 * có {@code tenant_id}; RLS chỉ cho người vận hành đọc (docs/adr/0014). Dòng mới do {@link
 * PilotRequestRepository#add} ghi, vì người gửi không được đọc lại bảng này.
 */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class PilotRequest {
  enum Outcome {
    NO_ANSWER,
    INTERESTED,
    DECLINED
  }

  @Id private UUID id;

  @Column(updatable = false)
  private String name;

  @Column(updatable = false)
  private String phone;

  @Column(updatable = false)
  private String trade;

  @Column(updatable = false)
  private @Nullable String shopSize;

  @Column(updatable = false)
  private @Nullable String note;

  @Column(updatable = false)
  private Instant createdAt;

  @Enumerated(EnumType.STRING)
  private @Nullable Outcome outcome;

  private @Nullable String outcomeNote;
  private @Nullable UUID handledBy;
  private @Nullable Instant handledAt;

  @Version private int version;

  void recordOutcome(Outcome result, @Nullable String text, UUID operatorId, Instant now) {
    outcome = result;
    outcomeNote = text;
    handledBy = operatorId;
    handledAt = now;
  }
}

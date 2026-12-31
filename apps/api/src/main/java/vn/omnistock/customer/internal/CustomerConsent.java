package vn.omnistock.customer.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần khách đồng ý hoặc rút lại, chỉ ghi thêm. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class CustomerConsent extends TenantEntity {
  /** Đổi câu chữ xin đồng ý trên web thì đổi số này. Câu chữ chưa qua luật sư. */
  static final String TEXT_VERSION = "nhap-2026-12-24";

  enum Purpose {
    MARKETING
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID customerId;

  @Enumerated(EnumType.STRING)
  private Purpose purpose;

  private boolean granted;
  private String textVersion;
  private UUID actorId;
  private Instant at;

  CustomerConsent(UUID customerId, boolean granted, UUID actorId) {
    this.customerId = customerId;
    purpose = Purpose.MARKETING;
    this.granted = granted;
    textVersion = TEXT_VERSION;
    this.actorId = actorId;
    at = Instant.now();
  }
}

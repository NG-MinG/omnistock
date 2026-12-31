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
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.dining.BillProblem;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.TenantEntity;

/** Lời khách báo bill sai, giữ nguyên như khách gửi. */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class BillReport extends TenantEntity {
  /** Điều khách nói. */
  record Claim(BillProblem problem, @Nullable Long asked, @Nullable String message) {}

  @Id private UUID id;
  private UUID storeId;
  private UUID sessionId;
  private UUID orderId;
  private String guestHash;

  @Enumerated(EnumType.STRING)
  private BillProblem problem;

  private long shown;
  private @Nullable Long asked;
  private @Nullable String message;
  private Instant createdAt;

  BillReport(UUID id, TableSession root, Guest guest, long shown, Claim claim) {
    this.id = id;
    storeId = root.storeId();
    sessionId = root.id();
    orderId = root.mainOrderId();
    guestHash = guest.deviceHash();
    this.shown = shown;
    problem = claim.problem();
    asked = claim.asked();
    message = claim.message();
    createdAt = Instant.now();
  }

  boolean sameAs(UUID otherId, Guest guest, Claim claim) {
    return id.equals(otherId)
        && guestHash.equals(guest.deviceHash())
        && new Claim(problem, asked, message).equals(claim);
  }
}

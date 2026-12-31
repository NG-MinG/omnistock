package vn.omnistock.payment.internal;

import jakarta.persistence.Column;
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
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.TenantEntity;

/**
 * Một dòng sổ sàn hoặc đơn vị giao hàng còn nợ cửa hàng, chỉ ghi thêm. Dương là nợ thêm, âm là bớt
 * nợ.
 */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelEntry extends TenantEntity {
  enum EntryKind {
    /** Thu hộ một bill. */
    CHARGE,
    /** Hoàn tiền cho khách của bill đó. */
    RETURNED,
    /** Đã trả cửa hàng, gồm cả phí giữ lại. */
    SETTLED,
    /** Hủy một lần đối soát ghi sai. */
    REVERSED
  }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private @Nullable Long id;

  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private @Nullable SalesChannel channel;

  private @Nullable UUID courierId;

  /** Database suy ra từ hai cột trên, chỉ để đọc. */
  @Column(insertable = false, updatable = false)
  private @Nullable String account;

  private UUID orderId;

  @Enumerated(EnumType.STRING)
  private EntryKind kind;

  private long amount;
  private UUID sourceId;
  private UUID actorId;
  private Instant at;

  ChannelEntry(EntryKind kind, Payment payment, UUID sourceId, long amount, UUID actorId) {
    this(kind, payment.storeId(), payment.holder(), payment.orderId(), sourceId, amount, actorId);
  }

  ChannelEntry(EntryKind kind, ChannelPayout payout, UUID orderId, long amount) {
    this(kind, payout.storeId(), payout.holder(), orderId, payout.id(), amount, payout.createdBy());
  }

  private ChannelEntry(
      EntryKind kind,
      UUID storeId,
      Holder holder,
      UUID orderId,
      UUID sourceId,
      long amount,
      UUID actorId) {
    this.kind = kind;
    this.storeId = storeId;
    channel = holder.channel();
    courierId = holder.courierId();
    this.orderId = orderId;
    this.sourceId = sourceId;
    this.amount = amount;
    this.actorId = actorId;
    at = Instant.now();
  }
}

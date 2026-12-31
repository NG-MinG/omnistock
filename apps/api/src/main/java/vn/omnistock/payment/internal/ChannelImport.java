package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.TenantEntity;

/** Một lần nhập đơn từ file sàn, gửi lên thành nhiều lô. Đơn nào của lần nào thì xem ở đơn. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelImport extends TenantEntity {
  @Id private UUID id;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private SalesChannel channel;

  /** Đơn trong file mà người nhập không gửi lên: chưa thanh toán, đã hủy, bỏ chọn. */
  private int skipped;

  private UUID createdBy;
  private Instant createdAt;

  ChannelImport(UUID id, UUID storeId, SalesChannel channel, int skipped, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    this.channel = channel;
    this.skipped = skipped;
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  boolean sameAs(UUID store, SalesChannel sold, int notSent, UUID person) {
    return storeId.equals(store)
        && channel == sold
        && skipped == notSent
        && createdBy.equals(person);
  }
}

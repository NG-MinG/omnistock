package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.TenantEntity;

/**
 * Một lần cửa hàng ghi là sàn hoặc đơn vị giao hàng đã trả tiền. Ghi sai thì thêm bản ghi ngược
 * dấu.
 */
@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ChannelPayout extends TenantEntity {
  @Id private UUID id;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private @Nullable SalesChannel channel;

  private @Nullable UUID courierId;

  /** Tổng các đơn theo sổ của cửa hàng; phần hơn số nhận được là phí họ giữ lại. */
  private long owed;

  private long received;
  private LocalDate paidOn;
  private @Nullable String note;

  /** Bản ghi này hủy lần đối soát kia. */
  private @Nullable UUID reverses;

  private UUID createdBy;
  private Instant createdAt;

  /** Nội dung người ghi gửi lên. */
  record Received(
      Holder holder, long owed, long received, LocalDate paidOn, @Nullable String note) {}

  ChannelPayout(UUID id, UUID storeId, Received content, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    channel = content.holder().channel();
    courierId = content.holder().courierId();
    owed = content.owed();
    received = content.received();
    paidOn = content.paidOn();
    note = content.note();
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  Holder holder() {
    return new Holder(channel, courierId);
  }

  ChannelPayout reversal(String reason, UUID by) {
    var back =
        new ChannelPayout(
            UUID.randomUUID(),
            storeId,
            new Received(holder(), -owed, -received, paidOn, reason),
            by);
    back.reverses = id;
    return back;
  }

  boolean sameAs(UUID store, Received content) {
    return storeId.equals(store)
        && holder().equals(content.holder())
        && owed == content.owed()
        && received == content.received()
        && paidOn.equals(content.paidOn())
        && Objects.equals(note, content.note());
  }
}

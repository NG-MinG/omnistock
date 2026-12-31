package vn.omnistock.payment.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một khoản khách đặt cọc. Còn giữ bao nhiêu thì cộng từ {@link DepositEntry}. */
@Entity
@DynamicUpdate // database chỉ cho sửa tên, số điện thoại, ghi chú
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Deposit extends VersionedEntity {
  static final String FORGOTTEN = "Đã xóa tên";

  /** Đã chuẩn hóa. */
  record Content(
      String guestName,
      @Nullable String phone,
      @Nullable String note,
      @Nullable UUID bookingId,
      long amount) {}

  @Id private UUID id;
  private UUID storeId;
  private String guestName;
  private @Nullable String phone;
  private @Nullable String note;
  private @Nullable UUID bookingId;
  private long amount;
  private UUID createdBy;
  private Instant createdAt;

  Deposit(UUID id, UUID storeId, Content content, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    guestName = content.guestName();
    phone = content.phone();
    note = content.note();
    bookingId = content.bookingId();
    amount = content.amount();
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  Content content() {
    return new Content(guestName, phone, note, bookingId, amount);
  }

  void forgetGuest() {
    guestName = FORGOTTEN;
    phone = null;
    note = null;
  }
}

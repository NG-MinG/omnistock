package vn.omnistock.dining.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lần khách đặt bàn. Bàn có thể chọn sau. */
@Entity
@DynamicUpdate // database chỉ cho sửa một số cột
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class TableBooking extends VersionedEntity {
  enum BookingStatus {
    /** Khách gửi từ web, quán chưa trả lời: chưa giữ bàn nào. */
    REQUESTED,
    BOOKED,
    SEATED,
    CANCELLED,
    NO_SHOW
  }

  enum CancelReason {
    GUEST_CANCELLED,
    SHOP_CANNOT,
    MISTAKE
  }

  static final String FORGOTTEN = "Đã xóa tên";

  /** Phần người ghi sửa được, đã chuẩn hóa. */
  record Content(
      String guestName,
      @Nullable String phone,
      int guests,
      Instant startsAt,
      int minutes,
      @Nullable UUID tableId,
      @Nullable String note) {}

  @Id private UUID id;
  private UUID storeId;
  private String guestName;
  private @Nullable String phone;
  private int guests;
  private Instant startsAt;
  private Instant endsAt;
  private LocalDate businessDate;
  private @Nullable UUID tableId;
  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  private BookingStatus status;

  @Enumerated(EnumType.STRING)
  private @Nullable CancelReason reason;

  private @Nullable UUID sessionId;
  private @Nullable UUID createdBy;

  /** Băm khóa điện thoại của khách tự đặt; trống khi nhân viên ghi. */
  private @Nullable String guestHash;

  private Instant createdAt;
  private @Nullable UUID endedBy;
  private @Nullable Instant endedAt;

  TableBooking(UUID id, UUID storeId, Content content, @Nullable UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    this.createdBy = createdBy;
    createdAt = Instant.now();
    status = BookingStatus.BOOKED;
    apply(content);
  }

  static TableBooking requested(UUID id, UUID storeId, Content content, String guestHash) {
    var booking = new TableBooking(id, storeId, content, null);
    booking.guestHash = guestHash;
    booking.status = BookingStatus.REQUESTED;
    return booking;
  }

  final void apply(Content content) {
    guestName = content.guestName();
    phone = content.phone();
    guests = content.guests();
    startsAt = content.startsAt();
    endsAt = startsAt.plus(Duration.ofMinutes(content.minutes()));
    businessDate = BusinessDay.of(startsAt);
    tableId = content.tableId();
    note = content.note();
  }

  Content content() {
    return new Content(guestName, phone, guests, startsAt, minutes(), tableId, note);
  }

  int minutes() {
    return (int) Duration.between(startsAt, endsAt).toMinutes();
  }

  boolean waiting() {
    return status == BookingStatus.BOOKED;
  }

  boolean requested() {
    return status == BookingStatus.REQUESTED;
  }

  void confirm(Content content) {
    status = BookingStatus.BOOKED;
    apply(content);
  }

  void withdraw() {
    reason = CancelReason.GUEST_CANCELLED;
    end(BookingStatus.CANCELLED, null);
  }

  /** Quá hạn giữ thông tin của khách tự đặt. */
  void forgetGuest() {
    guestName = FORGOTTEN;
    note = null;
    phone = PhoneNumber.masked(phone);
  }

  void seat(TableSession session, UUID by) {
    tableId = session.tableId();
    sessionId = session.id();
    end(BookingStatus.SEATED, by);
  }

  void cancel(CancelReason why, UUID by) {
    reason = why;
    end(BookingStatus.CANCELLED, by);
  }

  void noShow(UUID by) {
    end(BookingStatus.NO_SHOW, by);
  }

  /** Không còn phải gọi khách nữa, nên không giữ số điện thoại đầy đủ. */
  private void end(BookingStatus outcome, @Nullable UUID by) {
    status = outcome;
    endedBy = by;
    endedAt = Instant.now();
    phone = PhoneNumber.masked(phone);
  }
}

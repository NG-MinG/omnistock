package vn.omnistock.appointment.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.VersionedEntity;

/** Một lần khách hẹn giờ. Người làm có thể chọn sau. */
@Entity
@DynamicUpdate // database chỉ cho sửa một số cột
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Appointment extends VersionedEntity {
  enum AppointmentStatus {
    BOOKED,
    ARRIVED,
    CANCELLED,
    NO_SHOW
  }

  enum AppointmentCancelReason {
    GUEST_CANCELLED,
    SHOP_CANNOT,
    MISTAKE
  }

  /** Tên chụp lúc ghi; giá thì không, vì tính theo lúc bán. */
  @Embeddable
  record Booked(UUID itemId, String name) {}

  /** Phần người ghi sửa được, đã chuẩn hóa. */
  record Content(
      String guestName,
      @Nullable String phone,
      Instant startsAt,
      int minutes,
      @Nullable UUID workerId,
      @Nullable String note) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private UUID storeId;

  private String guestName;
  private @Nullable String phone;

  @Getter(AccessLevel.PACKAGE)
  private Instant startsAt;

  private Instant endsAt;

  @Getter(AccessLevel.PACKAGE)
  private LocalDate businessDate;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID workerId;

  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private AppointmentStatus status;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private @Nullable AppointmentCancelReason reason;

  private UUID createdBy;
  private Instant createdAt;
  private @Nullable UUID endedBy;
  private @Nullable Instant endedAt;

  @ElementCollection
  @CollectionTable(name = "appointment_service", joinColumns = @JoinColumn(name = "appointment_id"))
  @OrderColumn(name = "position")
  private List<Booked> services = new ArrayList<>();

  Appointment(UUID id, UUID storeId, Content content, List<Booked> services, UUID createdBy) {
    this.id = id;
    this.storeId = storeId;
    this.createdBy = createdBy;
    createdAt = Instant.now();
    status = AppointmentStatus.BOOKED;
    apply(content, services);
  }

  final void apply(Content content, List<Booked> wanted) {
    guestName = content.guestName();
    phone = content.phone();
    startsAt = content.startsAt();
    endsAt = startsAt.plus(Duration.ofMinutes(content.minutes()));
    businessDate = BusinessDay.of(startsAt);
    workerId = content.workerId();
    note = content.note();
    if (!services.equals(wanted)) {
      services.clear();
      services.addAll(wanted);
    }
  }

  Content content() {
    return new Content(guestName, phone, startsAt, minutes(), workerId, note);
  }

  int minutes() {
    return (int) Duration.between(startsAt, endsAt).toMinutes();
  }

  List<Booked> services() {
    return List.copyOf(services);
  }

  boolean waiting() {
    return status == AppointmentStatus.BOOKED;
  }

  void arrive(UUID by) {
    end(AppointmentStatus.ARRIVED, by);
  }

  void cancel(AppointmentCancelReason why, UUID by) {
    reason = why;
    end(AppointmentStatus.CANCELLED, by);
  }

  void noShow(UUID by) {
    end(AppointmentStatus.NO_SHOW, by);
  }

  /** Không còn phải gọi khách nữa, nên không giữ số điện thoại đầy đủ. */
  private void end(AppointmentStatus outcome, UUID by) {
    status = outcome;
    endedBy = by;
    endedAt = Instant.now();
    phone = PhoneNumber.masked(phone);
  }
}

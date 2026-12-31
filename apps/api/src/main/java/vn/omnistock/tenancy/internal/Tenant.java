package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.TenantContext;

/** Chính là ranh giới tenant nên không có {@code tenant_id}; RLS lọc theo {@code id}. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Tenant {
  enum Status {
    ACTIVE,
    SUSPENDED
  }

  enum Kind {
    SHOP,
    PARTNER
  }

  /** Ngành hàng (TEN-8): chỉ quyết định câu chữ và mục nào hiện ra. */
  enum Trade {
    FOOD,
    RETAIL,
    BOTH
  }

  @Id private UUID id;

  @Enumerated(EnumType.STRING)
  @Column(updatable = false)
  private Kind kind;

  /** Đại lý đã mở quán này (PAR-1); trống là mở trực tiếp. Chưa có đường nào đổi được. */
  @Column(updatable = false)
  private @Nullable UUID partnerId;

  @Column(updatable = false)
  private @Nullable String partnerName;

  private String name;
  private String taxCode;

  @Enumerated(EnumType.STRING)
  private Status status = Status.ACTIVE;

  @Enumerated(EnumType.STRING)
  private Trade trade = Trade.FOOD;

  /** Trống là chưa chọn: mọi mục hiện như trước khi có ngành cụ thể. */
  @Enumerated(EnumType.STRING)
  @Column(name = "business_line")
  private @Nullable BusinessLine line;

  /** Giờ sáng chốt ngày kinh doanh (TEN-9). */
  private int dayClosesAt = TenantContext.DAY_CLOSES_AT_STANDARD;

  /** Ảnh ở module media (TEN-6). */
  private @Nullable UUID logoId;

  @Embedded private @Nullable TenantContact contact;

  /** Gói đang dùng (TEN-4), chép từ {@link PlanTerm}. Trống là không giới hạn. */
  private @Nullable String planName;

  private @Nullable LocalDate planEndsOn;
  private @Nullable Integer maxStores;
  private @Nullable Integer maxStaff;

  /** Phần trăm hoa hồng của đại lý (PAR-3), áp cho lần quán đóng tiền sau. */
  private int commissionPercent;

  private @Nullable Instant suspendedAt;
  private @Nullable String suspendedReason;

  /** Quán thật mà quán tập huấn này chép từ đó (docs/specs/TEN-5-tap-huan); trống là quán thật. */
  @Column(updatable = false)
  private @Nullable UUID trainingOf;

  @Column(updatable = false)
  private @Nullable Instant trainingEndsAt;

  /** Database tự điền lúc tạo. */
  @Column(insertable = false, updatable = false)
  private @Nullable Instant createdAt;

  @Version private @Nullable Integer version;

  Tenant(
      UUID id,
      Kind kind,
      String name,
      String taxCode,
      TenantRegistration.@Nullable Partner partner) {
    this.id = id;
    this.kind = kind;
    if (partner != null) {
      partnerId = partner.id();
      partnerName = partner.name();
    }
    this.name = name;
    this.taxCode = taxCode;
  }

  static Tenant trainingOf(Tenant shop, UUID id, String name, Instant endsAt) {
    var training = new Tenant(id, Kind.SHOP, name, shop.taxCode, null);
    training.trade = shop.trade;
    training.line = shop.line;
    training.dayClosesAt = shop.dayClosesAt;
    training.trainingOf = shop.id;
    training.trainingEndsAt = endsAt;
    return training;
  }

  boolean trainingRunsAt(Instant now) {
    return !suspended() && trainingEndsAt != null && now.isBefore(trainingEndsAt);
  }

  boolean suspended() {
    return status == Status.SUSPENDED;
  }

  void changeTrade(Trade next, @Nullable BusinessLine nextLine) {
    trade = next;
    line = nextLine;
  }

  void closeDaysAt(int hour) {
    dayClosesAt = hour;
  }

  /** Hibernate trả null khi mọi cột đều trống. */
  TenantContact contact() {
    return Objects.requireNonNullElse(contact, TenantContact.NONE);
  }

  void changeContact(TenantContact next) {
    contact = next;
  }

  void changeLogo(@Nullable UUID photoId) {
    logoId = photoId;
  }

  void usePlan(@Nullable PlanTerm term) {
    planName = term == null ? null : term.planName();
    planEndsOn = term == null ? null : term.endsOn();
    maxStores = term == null ? null : term.maxStores();
    maxStaff = term == null ? null : term.maxStaff();
  }

  void payCommission(int percent) {
    commissionPercent = percent;
  }

  void suspend(String reason, Instant now) {
    status = Status.SUSPENDED;
    suspendedAt = now;
    suspendedReason = reason;
  }

  void reopen() {
    status = Status.ACTIVE;
    suspendedAt = null;
    suspendedReason = null;
  }
}

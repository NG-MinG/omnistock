package vn.omnistock.customer.internal;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Khách của cửa hàng, dùng chung mọi cửa hàng. */
@Entity
@DynamicUpdate // database chỉ cho sửa một số cột
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Customer extends VersionedEntity {
  static final String ERASED_NAME = "Khách đã xóa";

  /** {@code details} trống: nơi gọi không gửi, giữ như cũ. */
  record Profile(
      String name,
      @Nullable String phone,
      boolean marketing,
      long creditLimit,
      int creditDays,
      @Nullable UUID priceGroupId,
      @Nullable CustomerDetails details) {
    Profile keeping(CustomerDetails known) {
      return details != null
          ? this
          : new Profile(name, phone, marketing, creditLimit, creditDays, priceGroupId, known);
    }
  }

  @Id private UUID id;
  private String name;
  private @Nullable String phone;
  private String search;

  /** Khách đồng ý nhận tin quảng cáo; từng lần đổi nằm ở {@link CustomerConsent}. */
  private boolean marketing;

  /** 0 là không được nợ. */
  private long creditLimit;

  private int creditDays;
  private @Nullable UUID priceGroupId;
  @Embedded private @Nullable CustomerDetails details;
  private @Nullable Instant erasedAt;
  private UUID createdBy;
  private Instant createdAt;

  Customer(UUID id, Profile profile, UUID createdBy) {
    this.id = id;
    this.createdBy = createdBy;
    createdAt = Instant.now();
    apply(profile);
  }

  final void apply(Profile profile) {
    name = profile.name();
    phone = profile.phone();
    details = Objects.requireNonNullElse(profile.details(), CustomerDetails.NONE);
    search = details.searchWith(name);
    marketing = profile.marketing();
    creditLimit = profile.creditLimit();
    creditDays = profile.creditDays();
    priceGroupId = profile.priceGroupId();
  }

  /** Xóa dữ liệu cá nhân; dòng sổ và bill vẫn trỏ về đây. */
  void erase() {
    name = ERASED_NAME;
    phone = null;
    search = "";
    marketing = false;
    creditLimit = 0;
    priceGroupId = null;
    details = CustomerDetails.NONE;
    erasedAt = Instant.now();
  }

  boolean erased() {
    return erasedAt != null;
  }

  /** Hibernate trả null khi mọi cột đều trống. */
  CustomerDetails details() {
    return details == null ? CustomerDetails.NONE : details;
  }

  Profile profile() {
    return new Profile(name, phone, marketing, creditLimit, creditDays, priceGroupId, details());
  }
}

package vn.omnistock.tenancy.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

/**
 * Gọi ai ở cửa hàng hay đại lý này. Đại lý đã mở cửa hàng và Omnistock cũng thấy
 * (docs/specs/TEN-13).
 */
@Embeddable
record TenantContact(
    @Column(name = "contact_name")
        @Size(max = 100)
        @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String person,
    @Column(name = "contact_phone")
        @Size(max = 30)
        @Pattern(regexp = "|" + ContactText.PHONE, message = ContactText.BAD_PHONE)
        @Nullable String phone,
    @Column(name = "contact_address")
        @Size(max = 200)
        @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String address) {
  static final TenantContact NONE = new TenantContact(null, null, null);

  TenantContact cleaned() {
    return new TenantContact(
        ContactText.clean(person), ContactText.clean(phone), ContactText.clean(address));
  }
}

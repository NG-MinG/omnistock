package vn.omnistock.stock.internal;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

/** Phần hồ sơ chỉ chủ và quản lý thấy (docs/specs/TEN-13). */
@Embeddable
record SupplierDetails(
    @Size(max = 100) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String contactName,
    @Email @Size(max = 254) @Nullable String email,
    @Size(max = 200) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String address,
    @Pattern(regexp = "|" + ContactText.TAX_CODE, message = ContactText.BAD_TAX_CODE)
        @Nullable String taxCode,
    @Size(max = 500) @Nullable String note) {
  static final SupplierDetails NONE = new SupplierDetails(null, null, null, null, null);

  SupplierDetails cleaned() {
    return new SupplierDetails(
        ContactText.clean(contactName),
        ContactText.clean(email),
        ContactText.clean(address),
        ContactText.clean(taxCode),
        ContactText.clean(note));
  }
}

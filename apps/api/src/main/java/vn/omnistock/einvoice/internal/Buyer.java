package vn.omnistock.einvoice.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

/** Người mua ghi trên hóa đơn. Dữ liệu cá nhân: không vào nhật ký, không vào log. */
@Embeddable
record Buyer(
    @NotNull @Enumerated(EnumType.STRING) @Column(name = "buyer_kind") Kind kind,
    @NotBlank
        @Size(max = 200)
        @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Column(name = "buyer_name")
        String name,
    @Pattern(regexp = "|" + ContactText.TAX_CODE, message = ContactText.BAD_TAX_CODE)
        @Nullable String taxCode,
    @Size(max = 300) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String address,
    @Email @Size(max = 254) @Nullable String email) {
  enum Kind {
    PERSON,
    COMPANY
  }

  static final Buyer ERASED = new Buyer(Kind.PERSON, "Đã xóa thông tin", null, null, null);

  @AssertTrue(message = "Đơn vị phải có mã số thuế và địa chỉ")
  boolean isCompanyComplete() {
    return kind != Kind.COMPANY
        || (ContactText.clean(taxCode) != null && ContactText.clean(address) != null);
  }

  Buyer cleaned() {
    return new Buyer(
        kind,
        name.strip(),
        ContactText.clean(taxCode),
        ContactText.clean(address),
        ContactText.clean(email));
  }
}

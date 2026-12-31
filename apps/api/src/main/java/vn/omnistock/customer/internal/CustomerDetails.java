package vn.omnistock.customer.internal;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.Year;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

/** Phần hồ sơ chỉ chủ và quản lý thấy (docs/specs/TEN-13). */
@Embeddable
record CustomerDetails(
    @Email @Size(max = 254) @Nullable String email,
    @Past @Nullable LocalDate birthday,
    @Size(max = 200) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String address,
    @Size(max = 500) @Nullable String note,
    @Size(max = 200) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String companyName,
    @Pattern(regexp = "|" + ContactText.TAX_CODE, message = ContactText.BAD_TAX_CODE)
        @Nullable String taxCode,
    @Size(max = 200) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
        @Nullable String billingAddress) {
  static final CustomerDetails NONE = new CustomerDetails(null, null, null, null, null, null, null);
  private static final int OLDEST = 1900;

  @AssertTrue(message = "Ngày sinh chưa đúng")
  boolean isBirthdayPossible() {
    return birthday == null || !birthday.isBefore(Year.of(OLDEST).atDay(1));
  }

  CustomerDetails cleaned() {
    return new CustomerDetails(
        ContactText.clean(email),
        birthday,
        ContactText.clean(address),
        ContactText.clean(note),
        ContactText.clean(companyName),
        ContactText.clean(taxCode),
        ContactText.clean(billingAddress));
  }

  /** Quầy tìm khách theo tên người lẫn tên đơn vị. */
  String searchWith(String name) {
    return PlainText.of(
        Stream.of(name, companyName).filter(Objects::nonNull).collect(Collectors.joining(" ")));
  }
}

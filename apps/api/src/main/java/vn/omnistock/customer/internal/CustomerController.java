package vn.omnistock.customer.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.customer.internal.Customer.Profile;
import vn.omnistock.customer.internal.CustomerViews.CustomerLedger;
import vn.omnistock.customer.internal.CustomerViews.CustomerList;
import vn.omnistock.customer.internal.CustomerViews.CustomerMatch;
import vn.omnistock.customer.internal.CustomerViews.CustomerView;
import vn.omnistock.customer.internal.CustomerViews.SiteDebt;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/customers")
@RequiredArgsConstructor
class CustomerController {
  /** Một tỷ đồng: quá đó gần như chắc là gõ thừa số 0. */
  private static final long MAX_AMOUNT = 1_000_000_000L;

  private final CustomerService customers;
  private final DebtBook book;

  record CustomerSearch(@NotNull @Size(max = 100) String query) {}

  record CustomerRequest(
      @NotBlank @Size(max = 100) String name,
      @Size(max = 20) @Nullable String phone,
      @NotNull Boolean marketing,
      @NotNull @Min(0) @Max(MAX_AMOUNT) Long creditLimit,
      @NotNull @Min(1) @Max(365) Integer creditDays,
      @Nullable UUID priceGroupId,
      @Valid @Nullable CustomerDetails details,
      @Nullable Integer version) {}

  record EnrolmentRequest(
      @NotBlank @Size(max = 100) String name, @NotBlank @Size(max = 20) String phone) {}

  record CustomerAdjustmentRequest(
      @NotNull UUID storeId,
      @NotNull @Min(-MAX_AMOUNT) @Max(MAX_AMOUNT) Long amount,
      @NotBlank @Size(max = 200) String note) {
    @AssertTrue(message = "số tiền phải khác 0")
    boolean isAmountGiven() {
      return amount == null || amount != 0;
    }
  }

  @GetMapping("/owing")
  CustomerList listOwingCustomers(CurrentUser user) {
    return customers.debtors(user);
  }

  /** Tìm bằng POST: tên và số điện thoại không được nằm trên URL, vì URL vào log máy chủ. */
  @PostMapping("/search")
  CustomerList searchCustomers(CurrentUser user, @Valid @RequestBody CustomerSearch body) {
    return customers.list(user, body.query());
  }

  @PostMapping("/lookup")
  List<CustomerMatch> lookupCustomers(CurrentUser user, @Valid @RequestBody CustomerSearch body) {
    return customers.lookup(user, body.query());
  }

  @PutMapping("/{id}")
  CustomerView putCustomer(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody CustomerRequest body) {
    var profile =
        new Profile(
            body.name().strip(),
            PhoneNumber.of(body.phone()),
            body.marketing(),
            body.creditLimit(),
            body.creditDays(),
            body.priceGroupId(),
            body.details() == null ? null : body.details().cleaned());
    return customers.save(user, id, profile, body.version());
  }

  @PutMapping("/{id}/enrolment")
  CustomerMatch putCustomerEnrolment(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody EnrolmentRequest body) {
    return customers.enrol(
        user, id, body.name().strip(), Objects.requireNonNull(PhoneNumber.of(body.phone())));
  }

  @GetMapping("/{id}/ledger")
  CustomerLedger getCustomerLedger(
      CurrentUser user,
      @PathVariable UUID id,
      @RequestParam @Nullable Long before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return customers.ledger(user, id, before, size);
  }

  @GetMapping("/{id}/site-debts")
  List<SiteDebt> listCustomerSiteDebts(CurrentUser user, @PathVariable UUID id) {
    return customers.siteDebts(user, id);
  }

  @PutMapping("/{id}/adjustments/{adjustmentId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCustomerAdjustment(
      CurrentUser user,
      @PathVariable UUID id,
      @PathVariable UUID adjustmentId,
      @Valid @RequestBody CustomerAdjustmentRequest body) {
    book.adjust(user, body.storeId(), id, adjustmentId, body.amount(), body.note().strip());
  }

  @PutMapping("/{id}/erasure")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCustomerErasure(CurrentUser user, @PathVariable UUID id) {
    customers.erase(user, id);
  }
}

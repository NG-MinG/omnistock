package vn.omnistock.customer.internal;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.customer.internal.CustomerEntry.EntryKind;
import vn.omnistock.customer.internal.CustomerEntry.Reason;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Nơi duy nhất ghi sổ nợ. Luôn khóa khách trước khi cộng, nên hai máy không vượt hạn mức. */
@Service
@RequiredArgsConstructor
class DebtBook implements Customers {
  private final CustomerRepository customers;
  private final CustomerEntryRepository entries;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, String> names(Collection<UUID> customerIds) {
    if (customerIds.isEmpty()) {
      return Map.of();
    }
    return customers.findAllById(customerIds).stream()
        .collect(Collectors.toMap(Customer::id, Customer::name));
  }

  @Override
  @Transactional(readOnly = true)
  public Optional<Member> find(UUID customerId) {
    return customers.findById(customerId).filter(c -> !c.erased()).map(this::member);
  }

  @Override
  @Transactional(readOnly = true)
  public Optional<Billing> billing(UUID customerId) {
    return customers
        .findById(customerId)
        .filter(c -> !c.erased())
        .map(c -> {
          var d = c.details();
          var address = d.billingAddress() == null ? d.address() : d.billingAddress();
          return new Billing(c.name(), d.companyName(), d.taxCode(), address, d.email());
        });
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<Member> lock(UUID customerId) {
    return customers.lock(customerId).filter(c -> !c.erased()).map(this::member);
  }

  private Member member(Customer c) {
    return new Member(c.id(), c.name(), PhoneNumber.masked(c.phone()), overdue(c));
  }

  @Override
  @Transactional(readOnly = true)
  public boolean hasPhone(UUID customerId, String typed) {
    var phone = PhoneNumber.of(typed);
    return phone != null
        && customers.findById(customerId).filter(c -> phone.equals(c.phone())).isPresent();
  }

  @Override
  @Transactional(readOnly = true)
  public long debt(UUID customerId) {
    return entries.debt(customerId);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void charge(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount) {
    var customer = require(customerId);
    if (entries.debt(customerId) + amount > customer.creditLimit()) {
      throw BusinessException.conflict("CREDIT_LIMIT", "Vượt hạn mức nợ của khách này");
    }
    if (user.role() == Role.CASHIER && overdue(customer)) {
      throw BusinessException.conflict(
          "CREDIT_OVERDUE", "Khách có khoản nợ quá hạn, cần quản lý ghi");
    }
    write(user, storeId, customerId, new Reason(EntryKind.CHARGE, sourceId, orderId, null), amount);
  }

  private boolean overdue(Customer customer) {
    return entries.owing(customer.id()).stream()
        .anyMatch(o -> CustomerService.overdue(customer, o.getSince()));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void paid(CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, long amount) {
    require(customerId);
    if (amount > entries.debt(customerId)) {
      throw BusinessException.conflict("DEBT_OVERPAID", "Số thu lớn hơn số khách đang nợ");
    }
    write(user, storeId, customerId, new Reason(EntryKind.PAID, sourceId, null, null), -amount);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void returned(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount) {
    require(customerId);
    if (amount > entries.debt(customerId)) {
      throw BusinessException.conflict(
          "DEBT_CHANGED", "Khách vừa trả nợ nên số tiền hoàn đã đổi. Từ chối rồi lập lại");
    }
    write(
        user,
        storeId,
        customerId,
        new Reason(EntryKind.RETURNED, sourceId, orderId, null),
        -amount);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void moved(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount) {
    require(customerId);
    write(user, storeId, customerId, new Reason(EntryKind.CHARGE, sourceId, orderId, null), amount);
  }

  /** Nợ đầu kỳ, xóa nợ khó đòi, sửa sai. Dương là nợ thêm; không xét hạn mức. */
  @Transactional
  public void adjust(
      CurrentUser user, UUID storeId, UUID customerId, UUID id, long amount, String note) {
    user.require(Role.OWNER);
    stores.requireAccess(user, storeId);
    require(customerId);
    var reason = new Reason(EntryKind.ADJUSTED, id, null, note);
    var sent = entries.findBySourceId(id);
    if (sent.isPresent()) {
      if (sent.get().sameAs(customerId, storeId, reason, amount)) {
        return;
      }
      throw BusinessException.conflict("ENTRY_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    if (entries.debt(customerId) + amount < 0) {
      throw BusinessException.conflict("DEBT_OVERPAID", "Số bớt lớn hơn số khách đang nợ");
    }
    write(user, storeId, customerId, reason, amount);
  }

  private Customer require(UUID customerId) {
    return customers
        .lock(customerId)
        .filter(c -> !c.erased())
        .orElseThrow(BusinessException::notFound);
  }

  private void write(CurrentUser user, UUID storeId, UUID customerId, Reason reason, long amount) {
    entries.saveAndFlush(new CustomerEntry(customerId, storeId, reason, amount, user.userId()));
    audit.record(
        user.userId(),
        "CUSTOMER_DEBT_" + reason.kind(),
        Map.of(
            "customerId", customerId,
            "storeId", storeId,
            "sourceId", reason.sourceId(),
            "amount", amount));
  }
}

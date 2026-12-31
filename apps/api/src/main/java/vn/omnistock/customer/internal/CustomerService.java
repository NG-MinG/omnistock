package vn.omnistock.customer.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.PriceGroups;
import vn.omnistock.customer.CustomerErased;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.customer.internal.Customer.Profile;
import vn.omnistock.customer.internal.CustomerEntryRepository.Owing;
import vn.omnistock.customer.internal.CustomerEntryRepository.Unpaid;
import vn.omnistock.customer.internal.CustomerViews.CustomerEntryView;
import vn.omnistock.customer.internal.CustomerViews.CustomerLedger;
import vn.omnistock.customer.internal.CustomerViews.CustomerList;
import vn.omnistock.customer.internal.CustomerViews.CustomerMatch;
import vn.omnistock.customer.internal.CustomerViews.CustomerView;
import vn.omnistock.customer.internal.CustomerViews.SiteDebt;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Hồ sơ khách và xem sổ nợ. Quy tắc và quyền: docs/specs/PAY-5. */
@Service
@RequiredArgsConstructor
class CustomerService {
  private static final Role[] MANAGERS = {Role.OWNER, Role.MANAGER};
  private static final Role[] CASH_HANDLERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};
  private static final int LIST_LENGTH = 100;
  private static final Limit MATCHES = Limit.of(10);
  private static final int SHORTEST_SEARCH = 3;

  private final CustomerRepository customers;
  private final CustomerEntryRepository entries;
  private final CustomerConsentRepository consents;
  private final Orders orders;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;
  private final Settings settings;
  private final PriceGroups priceGroups;

  /** Mọi khách còn nợ: quá hạn trước, rồi nợ nhiều trước. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public CustomerList debtors(CurrentUser user) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var owing = owing(null);
    var debtors =
        customers.findAllById(owing.keySet()).stream()
            .map(c -> view(c, owing.get(c.id())))
            .sorted(
                Comparator.comparing(CustomerView::overdue)
                    .thenComparing(CustomerView::debt)
                    .reversed()
                    .thenComparing(CustomerView::name))
            .toList();
    return new CustomerList(debtors, false);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public CustomerList list(CurrentUser user, String typed) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var found = search(typed, Limit.of(LIST_LENGTH + 1));
    var owing = owing(null);
    return new CustomerList(
        found.stream().limit(LIST_LENGTH).map(c -> view(c, owing.get(c.id()))).toList(),
        found.size() > LIST_LENGTH);
  }

  /** Cho thu ngân: phải biết khách là ai mới tìm được, không lướt được cả danh sách. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<CustomerMatch> lookup(CurrentUser user, String typed) {
    user.require(CASH_HANDLERS);
    user.requireAnyRight(Right.LOOKUP, Right.CREDIT, Right.DEBT);
    if (PlainText.of(typed).length() < SHORTEST_SEARCH) {
      throw BusinessException.invalid("SEARCH_TOO_SHORT", "Gõ từ 3 ký tự của tên hoặc số");
    }
    return search(typed, MATCHES).stream().map(c -> match(current(c))).toList();
  }

  private static CustomerMatch match(CustomerView c) {
    return new CustomerMatch(
        c.id(),
        c.name(),
        PhoneNumber.masked(c.phone()),
        c.debt(),
        Math.max(0, c.creditLimit() - c.debt()),
        c.overdue(),
        c.priceGroupId());
  }

  private List<Customer> search(String typed, Limit limit) {
    var plain = PlainText.of(typed);
    var digits = typed.replaceAll("\\D", "");
    return customers.search(plain, digits.length() < SHORTEST_SEARCH ? "" : digits, limit);
  }

  /** Thêm nhanh ở quầy để tích điểm: chỉ tên và số điện thoại, không được nợ. */
  @Transactional
  public CustomerMatch enrol(CurrentUser user, UUID id, String name, String phone) {
    user.require(CASH_HANDLERS);
    user.requireRight(Right.LOOKUP);
    var wanted =
        new Profile(
            name, phone, false, 0, settings.ofShop().count(Setting.CREDIT_TERM), null, null);
    var existing = customers.findById(id);
    if (existing.isPresent()
        && !existing.get().profile().equals(wanted.keeping(existing.get().details()))) {
      throw BusinessException.conflict("CUSTOMER_REUSED", "Khách này đã có với thông tin khác");
    }
    return match(write(user, id, wanted, null));
  }

  @Transactional
  public CustomerView save(CurrentUser user, UUID id, Profile wanted, @Nullable Integer version) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    return write(user, id, wanted, version);
  }

  private CustomerView write(CurrentUser user, UUID id, Profile sent, @Nullable Integer version) {
    var existing = customers.lock(id);
    var known = existing.map(Customer::details).orElse(CustomerDetails.NONE);
    var wanted = sent.keeping(known);
    if (existing.isPresent()) {
      var customer = existing.get();
      if (customer.erased()) {
        throw BusinessException.notFound();
      }
      if (customer.profile().equals(wanted)) {
        return current(customer);
      }
      if (!Objects.equals(customer.version(), version)) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa khách này, hãy tải lại");
      }
    }
    if (wanted.phone() != null && customers.existsByPhoneAndIdNot(wanted.phone(), id)) {
      throw BusinessException.conflict("PHONE_TAKEN", "Số điện thoại này đã có khách khác dùng");
    }
    var before = existing.map(Customer::profile).orElse(null);
    var group = wanted.priceGroupId();
    if (!Objects.equals(before == null ? null : before.priceGroupId(), group)) {
      priceGroups.requireAssigner(user);
      if (group != null) {
        priceGroups.requireGroup(group);
      }
    }
    var customer = existing.orElseGet(() -> new Customer(id, wanted, user.userId()));
    customer.apply(wanted);
    customers.saveAndFlush(customer);
    if (before == null ? wanted.marketing() : before.marketing() != wanted.marketing()) {
      consents.save(new CustomerConsent(id, wanted.marketing(), user.userId()));
    }
    // Nhật ký không xóa được nên không ghi tên, số điện thoại vào đó.
    var payload = new HashMap<String, Object>(); // Map.of không nhận null
    payload.put("id", id);
    payload.put("creditLimitBefore", before == null ? 0 : before.creditLimit());
    payload.put("creditLimit", wanted.creditLimit());
    payload.put("creditDays", wanted.creditDays());
    payload.put("priceGroupBefore", before == null ? null : before.priceGroupId());
    payload.put("priceGroup", group);
    payload.put("details", audit.changedFields(known, customer.details()));
    audit.record(user.userId(), before == null ? "CUSTOMER_CREATED" : "CUSTOMER_CHANGED", payload);
    return current(customer);
  }

  /** {@code before}: mã dòng cũ nhất đã hiện; trống là từ dòng mới nhất. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public CustomerLedger ledger(CurrentUser user, UUID id, @Nullable Long before, int size) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var customer = customers.findById(id).orElseThrow(BusinessException::notFound);
    long from = before == null ? Long.MAX_VALUE : before;
    var latest = entries.findAllByCustomerIdAndIdLessThanOrderByIdDesc(id, from, Limit.of(size));
    var names = staff.displayNames(latest.stream().map(CustomerEntry::actorId).distinct().toList());
    var labels =
        orders.labels(
            latest.stream()
                .map(CustomerEntry::orderId)
                .filter(Objects::nonNull)
                .distinct()
                .toList());
    var storeNames = stores.names();
    var view = current(customer);
    var rows = new ArrayList<CustomerEntryView>();
    long balance = view.debt() - entries.sumFrom(id, from);
    for (var e : latest) {
      rows.add(
          new CustomerEntryView(
              Objects.requireNonNull(e.id()),
              e.kind(),
              e.amount(),
              balance,
              e.orderId(),
              e.orderId() == null ? null : labels.get(e.orderId()),
              storeNames.getOrDefault(e.storeId(), ""),
              e.note(),
              names.getOrDefault(e.actorId(), ""),
              e.at()));
      balance -= e.amount();
    }
    return new CustomerLedger(view, rows);
  }

  /** Nợ chia theo công trình, nhiều trước; khách không có đơn báo giá nào còn nợ thì rỗng. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<SiteDebt> siteDebts(CurrentUser user, UUID id) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var _ = customers.findById(id).orElseThrow(BusinessException::notFound);
    var unpaid = entries.unpaid(id, entries.debt(id));
    var sites =
        orders.sites(unpaid.stream().map(Unpaid::getOrderId).filter(Objects::nonNull).toList());
    if (sites.isEmpty()) {
      return List.of();
    }
    var bySite = new LinkedHashMap<String, SiteDebt>();
    for (var u : unpaid) {
      var site = u.getOrderId() == null ? null : sites.get(u.getOrderId());
      bySite.merge(
          site == null ? "" : "=" + site.toLowerCase(Locale.ROOT),
          new SiteDebt(site, u.getAmount(), u.getOrderId() == null ? 0 : 1),
          (a, b) -> new SiteDebt(a.site(), a.debt() + b.debt(), a.orders() + b.orders()));
    }
    return bySite.values().stream()
        .sorted(
            Comparator.comparing((SiteDebt d) -> d.site() == null)
                .thenComparing(Comparator.comparingLong(SiteDebt::debt).reversed()))
        .toList();
  }

  /** Khách yêu cầu xóa: bỏ tên, số điện thoại; giữ dòng sổ vì đó là chứng từ tiền. */
  @Transactional
  public void erase(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    var customer = customers.lock(id).orElseThrow(BusinessException::notFound);
    if (customer.erased()) {
      return;
    }
    if (entries.debt(id) != 0) {
      throw BusinessException.conflict("CUSTOMER_OWES", "Khách còn nợ, thu hết rồi mới xóa được");
    }
    if (customer.marketing()) {
      consents.save(new CustomerConsent(id, false, user.userId()));
    }
    customer.erase();
    publisher.publishEvent(new CustomerErased(id, user.userId()));
    audit.record(user.userId(), "CUSTOMER_ERASED", Map.of("id", id));
  }

  private CustomerView current(Customer customer) {
    return view(customer, owing(customer.id()).get(customer.id()));
  }

  private Map<UUID, Owing> owing(@Nullable UUID only) {
    return entries.owing(only).stream()
        .collect(Collectors.toMap(Owing::getCustomerId, Function.identity()));
  }

  private static CustomerView view(Customer c, @Nullable Owing owing) {
    var since = owing == null ? null : owing.getSince();
    return new CustomerView(
        c.id(),
        c.name(),
        c.phone(),
        c.marketing(),
        c.creditLimit(),
        c.creditDays(),
        owing == null ? 0 : owing.getDebt(),
        since,
        overdue(c, since),
        c.priceGroupId(),
        c.details(),
        c.version());
  }

  static boolean overdue(Customer customer, @Nullable LocalDate since) {
    return since != null
        && since.plusDays(customer.creditDays()).isBefore(BusinessDay.of(Instant.now()));
  }
}

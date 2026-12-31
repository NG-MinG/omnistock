package vn.omnistock.einvoice.internal;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.einvoice.internal.InvoiceRecord.Correction;
import vn.omnistock.einvoice.internal.InvoiceRequestRepository.Asked;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceDetail;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceRecordView;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceSum;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceSummary;
import vn.omnistock.einvoice.internal.InvoiceViews.InvoiceView;
import vn.omnistock.einvoice.internal.InvoiceViews.MissingInvoice;
import vn.omnistock.einvoice.internal.InvoiceViews.OrderInvoice;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Orders.Sale;
import vn.omnistock.ordering.Orders.SaleState;
import vn.omnistock.ordering.Orders.Sold;
import vn.omnistock.ordering.Period;
import vn.omnistock.promotion.BillMembers;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Yêu cầu xuất hóa đơn. Không phát hành hóa đơn. Quy tắc: docs/specs/EIN-1. */
@Service
@RequiredArgsConstructor
class InvoiceService {
  private static final int MOST_EXPORTED = 5_000;
  private static final int CENTURY = 100;
  private static final Set<InvoiceStatus> READY =
      Set.of(InvoiceStatus.WAITING, InvoiceStatus.RECORDED);

  private final InvoiceRequestRepository requests;
  private final InvoiceRecordRepository records;
  private final InvoiceCodeRepository codes;
  private final Orders orders;
  private final BillMembers members;
  private final Customers customers;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final Settings settings;
  private final AuditLog audit;

  /**
   * @param buyer đã làm sạch
   * @param fromCustomer thông tin lấy từ hồ sơ khách gắn với đơn
   * @param version chỉ cần khi sửa
   */
  record Ask(UUID orderId, Buyer buyer, boolean fromCustomer, @Nullable Integer version) {}

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public OrderInvoice ofOrder(CurrentUser user, UUID storeId, UUID orderId) {
    requireAsker(user, storeId);
    orders.requireInStore(storeId, orderId);
    var current = requests.findCurrent(orderId);
    return new OrderInvoice(
        current.map(this::view).orElse(null),
        current.isPresent() ? null : suggested(orderId).orElse(null));
  }

  private Optional<Buyer> suggested(UUID orderId) {
    return members
        .of(orderId)
        .flatMap(customers::billing)
        .map(b -> {
          var company = b.companyName();
          return company != null && b.taxCode() != null && b.address() != null
              ? new Buyer(Buyer.Kind.COMPANY, company, b.taxCode(), b.address(), b.email())
              : new Buyer(Buyer.Kind.PERSON, b.name(), b.taxCode(), b.address(), b.email());
        });
  }

  @Transactional
  public InvoiceView ask(CurrentUser user, UUID storeId, UUID id, Ask wanted) {
    requireAsker(user, storeId);
    var sale = orders.lockSale(storeId, wanted.orderId());
    var existing = requests.findById(id);
    if (existing.isPresent()) {
      return view(change(user, sale, existing.get(), wanted));
    }
    var request =
        create(new InvoiceRequest(id, storeId, sale, wanted.buyer(), user.userId(), null), sale);
    if (wanted.fromCustomer()) {
      request.from(members.of(sale.id()).orElse(null));
    }
    requests.saveAndFlush(request);
    audit.record(user.userId(), "INVOICE_ASKED", Map.of("orderId", sale.id(), "requestId", id));
    return view(request);
  }

  /**
   * Nơi gọi đang giữ khóa đơn, nên hai người cùng gửi thì người sau thấy yêu cầu của người trước.
   */
  InvoiceRequest create(InvoiceRequest request, Sale sale) {
    if (requests.findCurrent(sale.id()).isPresent()) {
      throw BusinessException.conflict("INVOICE_ASKED", "Đơn này đã có yêu cầu hóa đơn");
    }
    if (sale.state() == SaleState.GONE) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã hủy hoặc đã dồn sang bill khác");
    }
    if (sale.state() == SaleState.COMPLETED) {
      if (sale.kept() <= 0) {
        throw BusinessException.conflict("NOTHING_PAID", "Đơn này không còn tiền để xuất hóa đơn");
      }
      request.ready(sale.kept());
    }
    return request;
  }

  private InvoiceRequest change(CurrentUser user, Sale sale, InvoiceRequest request, Ask wanted) {
    if (!request.orderId().equals(sale.id())) {
      throw BusinessException.conflict("REQUEST_REUSED", "Mã này đã dùng cho đơn khác");
    }
    var before = request.buyer();
    if (request.status() != InvoiceStatus.CANCELLED && before.equals(wanted.buyer())) {
      return request;
    }
    requireEditable(request);
    if (!Objects.equals(request.version(), wanted.version())) {
      throw BusinessException.conflict(
          "EDIT_CONFLICT", "Người khác vừa sửa yêu cầu này, hãy tải lại");
    }
    request.change(wanted.buyer());
    requests.flush();
    audit.record(
        user.userId(),
        "INVOICE_BUYER_CHANGED",
        Map.of("requestId", request.id(), "fields", audit.changedFields(before, wanted.buyer())));
    return request;
  }

  private static void requireEditable(InvoiceRequest request) {
    if (!request.editable()) {
      throw request.status() == InvoiceStatus.RECORDED
          ? BusinessException.conflict("INVOICE_RECORDED", "Đơn này đã ghi số hóa đơn")
          : BusinessException.conflict("INVOICE_CANCELLED", "Yêu cầu này đã hủy");
    }
  }

  @Transactional
  public InvoiceView cancel(CurrentUser user, UUID storeId, UUID id, String reason) {
    requireAsker(user, storeId);
    var request = lock(storeId, id);
    if (request.status() == InvoiceStatus.CANCELLED) {
      return view(request);
    }
    requireEditable(request);
    request.cancel(user.userId(), reason);
    audit.record(
        user.userId(), "INVOICE_CANCELLED", Map.of("orderId", request.orderId(), "requestId", id));
    return view(request);
  }

  /** Khóa đơn trước rồi mới tới yêu cầu, cùng thứ tự với lúc đóng đơn. */
  private InvoiceRequest lock(UUID storeId, UUID id) {
    var orderId = requests.findOrderId(id, storeId).orElseThrow(BusinessException::notFound);
    var _ = orders.lockSale(storeId, orderId);
    return requests.lock(id, storeId).orElseThrow(BusinessException::notFound);
  }

  @Transactional
  public InvoiceDetail record(
      CurrentUser user,
      UUID storeId,
      UUID id,
      UUID recordId,
      IssuedInvoice issued,
      @Nullable Correction correction) {
    requireKeeper(user, storeId);
    var request = lock(storeId, id);
    var sent = records.findById(recordId);
    if (sent.isPresent()) {
      if (!sent.get().sameAs(id, issued, correction)) {
        throw BusinessException.conflict("RECORD_REUSED", "Mã này đã dùng cho lần ghi khác");
      }
      return detail(request);
    }
    requirePlausible(issued);
    switch (request.status()) {
      case HELD ->
          throw BusinessException.conflict(
              "NOT_FULLY_PAID", "Đơn này chưa thu đủ tiền hoặc chưa đóng");
      case CANCELLED -> throw BusinessException.conflict("INVOICE_CANCELLED", "Yêu cầu này đã hủy");
      case WAITING -> {
        if (correction != null) {
          throw BusinessException.conflict("NOTHING_TO_CORRECT", "Đơn này chưa ghi số hóa đơn");
        }
      }
      case RECORDED -> requireLatest(id, correction);
    }
    if (requests.numberTaken(issued.symbol(), issued.number(), id)) {
      throw BusinessException.conflict(
          "INVOICE_NUMBER_TAKEN", "Số hóa đơn này đã ghi cho một đơn khác");
    }
    records.save(new InvoiceRecord(recordId, id, issued, correction, user.userId()));
    request.recorded(issued);
    audit.record(
        user.userId(),
        correction == null ? "INVOICE_RECORDED" : "INVOICE_CORRECTED",
        Map.of(
            "orderId", request.orderId(),
            "requestId", id,
            "symbol", issued.symbol(),
            "number", issued.number()));
    return detail(request);
  }

  private void requireLatest(UUID id, @Nullable Correction correction) {
    if (correction == null) {
      throw BusinessException.conflict("INVOICE_RECORDED", "Đơn này đã ghi số hóa đơn");
    }
    var latest = records.findFirstByRequestIdOrderByRecordedAtDescIdDesc(id);
    if (latest == null || !latest.id().equals(correction.record())) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa đính chính, hãy tải lại");
    }
  }

  private static void requirePlausible(IssuedInvoice issued) {
    if (issued.issuedOn().isAfter(BusinessDay.clockAt(Instant.now()).toLocalDate())) {
      throw BusinessException.invalid("INVOICE_DATE", "Ngày hóa đơn không ở tương lai");
    }
    if (Integer.parseInt(issued.symbol().substring(2, 4))
        != issued.issuedOn().getYear() % CENTURY) {
      throw BusinessException.invalid("INVOICE_YEAR", "Năm trong ký hiệu không khớp ngày hóa đơn");
    }
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<InvoiceView> list(
      CurrentUser user,
      UUID storeId,
      Period period,
      InvoiceStatus status,
      @Nullable UUID before,
      int size) {
    requireKeeper(user, storeId);
    var statuses = Set.of(status);
    if (before == null) {
      return views(requests.list(storeId, period.from(), period.to(), statuses, Limit.of(size)));
    }
    var last =
        requests.findByIdAndStoreId(before, storeId).orElseThrow(BusinessException::notFound);
    return views(
        requests.listAfter(
            storeId,
            period.from(),
            statuses,
            last.businessDate(),
            last.askedAt(),
            last.id(),
            Limit.of(size)));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public InvoiceDetail get(CurrentUser user, UUID storeId, UUID id) {
    requireKeeper(user, storeId);
    return detail(
        requests.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public InvoiceSummary summary(CurrentUser user, UUID storeId, Period period) {
    requireKeeper(user, storeId);
    var asked =
        requests.asked(storeId, period.from(), period.to()).stream()
            .collect(Collectors.toMap(Asked::orderId, Asked::status));
    var sold = orders.soldBetween(storeId, period);
    return new InvoiceSummary(
        sum(sold),
        sum(sold.stream().filter(s -> asked.containsKey(s.orderId())).toList()),
        sum(sold.stream().filter(s -> !asked.containsKey(s.orderId())).toList()),
        asked.values().stream().filter(s -> s == InvoiceStatus.WAITING).count(),
        asked.values().stream().filter(s -> s == InvoiceStatus.RECORDED).count());
  }

  private static InvoiceSum sum(List<Sold> sold) {
    return new InvoiceSum(sold.size(), sold.stream().mapToLong(Sold::total).sum());
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<MissingInvoice> missing(
      CurrentUser user, UUID storeId, Period period, @Nullable UUID before, int size) {
    requireKeeper(user, storeId);
    var asked =
        requests.asked(storeId, period.from(), period.to()).stream()
            .map(Asked::orderId)
            .collect(Collectors.toSet());
    var after = orders.soldBetween(storeId, period).stream();
    if (before != null) {
      after = after.dropWhile(s -> !s.orderId().equals(before)).skip(1);
    }
    var shown = after.filter(s -> !asked.contains(s.orderId())).limit(size).toList();
    var sales = orders.sales(shown.stream().map(Sold::orderId).toList());
    return shown.stream()
        .map(s -> Objects.requireNonNull(sales.get(s.orderId())))
        .map(s ->
            new MissingInvoice(s.id(), s.title(), s.number(), s.day(), s.closedAt(), s.total()))
        .toList();
  }

  /** Có dữ liệu cá nhân của nhiều khách nên ghi nhật ký ai đã lấy. */
  @Transactional
  public List<InvoiceView> export(CurrentUser user, UUID storeId, Period period) {
    requireKeeper(user, storeId);
    var found =
        requests.list(storeId, period.from(), period.to(), READY, Limit.of(MOST_EXPORTED + 1));
    if (found.size() > MOST_EXPORTED) {
      throw BusinessException.conflict("TOO_MANY", "Kỳ này quá nhiều đơn, hãy chọn kỳ ngắn hơn");
    }
    audit.record(
        user.userId(),
        "INVOICES_EXPORTED",
        Map.of(
            "storeId", storeId,
            "from", period.from(),
            "to", period.to(),
            "rows", found.size()));
    return views(found);
  }

  /** Ai in được phiếu cho khách thì lấy được mã để in lên phiếu đó. */
  @Transactional
  public String code(CurrentUser user, UUID storeId, UUID orderId) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER, Role.SELLER);
    user.requireRight(Right.BILL);
    stores.requireAccess(user, storeId);
    if (!settings.at(storeId).on(Setting.INVOICE_BY_GUEST)) {
      throw BusinessException.conflict(
          "GUEST_INVOICE_OFF", "Cửa hàng không cho khách tự điền hóa đơn");
    }
    var _ = orders.lockSale(storeId, orderId);
    var code =
        codes.findById(orderId).orElseGet(() -> codes.save(new InvoiceCode(orderId, storeId)));
    return new PublicCode(user.tenantId(), code.secret()).text();
  }

  private void requireAsker(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    user.requireRight(Right.INVOICE_ASK);
    stores.requireAccess(user, storeId);
  }

  private void requireKeeper(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.INVOICE);
    stores.requireAccess(user, storeId);
  }

  private InvoiceDetail detail(InvoiceRequest request) {
    var all = records.findAllByRequestIdOrderByRecordedAtDescIdDesc(request.id());
    var names = staff.displayNames(all.stream().map(InvoiceRecord::recordedBy).distinct().toList());
    return new InvoiceDetail(
        view(request),
        all.stream()
            .map(r ->
                new InvoiceRecordView(
                    r.id(),
                    r.invoice(),
                    r.reason(),
                    names.getOrDefault(r.recordedBy(), ""),
                    r.recordedAt()))
            .toList());
  }

  private InvoiceView view(InvoiceRequest request) {
    requests.flush();
    return views(List.of(request)).getFirst();
  }

  private List<InvoiceView> views(Collection<InvoiceRequest> found) {
    var sales = orders.sales(found.stream().map(InvoiceRequest::orderId).toList());
    var names =
        new HashMap<>(
            staff.displayNames(
                found.stream()
                    .map(InvoiceRequest::askedBy)
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList()));
    return found.stream()
        .map(r -> {
          var sale = Objects.requireNonNull(sales.get(r.orderId()));
          var amount = r.amount();
          var by = r.askedBy();
          return new InvoiceView(
              r.id(),
              r.orderId(),
              sale.title(),
              sale.number(),
              r.businessDate(),
              r.status(),
              r.buyer(),
              amount,
              amount != null && sale.kept() != amount,
              r.invoice(),
              by == null ? null : names.getOrDefault(by, ""),
              r.askedAt(),
              r.cancelReason(),
              Objects.requireNonNullElse(r.version(), 0));
        })
        .toList();
  }
}

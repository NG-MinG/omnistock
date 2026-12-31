package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.ServiceCommissions;
import vn.omnistock.ordering.ServicePeople;
import vn.omnistock.ordering.internal.ServiceWork.WorkRow;
import vn.omnistock.ordering.internal.ServiceWork.WorkerRow;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

@Service
@RequiredArgsConstructor
class ServiceWorkService implements ServiceCommissions {
  /** Sau số ngày này thì tiền đã chia cho người làm, sửa đơn sẽ lệch sổ. */
  private static final int EDITABLE_DAYS = 31;

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderReturnRepository returns;
  private final SalesRefundRepository refunds;
  private final OrderDiscountRepository discounts;
  private final OrderService views;
  private final ServicePeople people;
  private final StoreDirectory stores;
  private final AuditLog audit;

  /** {@code workerId} trống là bỏ người đang ghi. */
  @Transactional
  public OrderView assign(CurrentUser user, UUID storeId, UUID lineId, @Nullable UUID workerId) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    user.requireAnyRight(Right.ORDER, Right.COUNTER);
    stores.requireAccess(user, storeId);
    var orderId = lines.findOrderId(lineId, storeId).orElseThrow(BusinessException::notFound);
    var order = orders.lock(orderId).orElseThrow(BusinessException::notFound);
    var line = lines.findLocked(lineId, orderId);
    requireEditable(user, order, line);
    if (Objects.equals(line.workerId(), workerId)) {
      return views.view(order); // gửi lại
    }
    people.requireUnpaid(
        storeId,
        Stream.of(line.workerId(), workerId).filter(Objects::nonNull).toList(),
        order.businessDate());
    var before = work(line);
    line.doneBy(workerId == null ? null : people.find(storeId, List.of(workerId)).get(workerId));
    lines.saveAndFlush(line);
    var details = new HashMap<String, Object>(Map.of("orderId", orderId, "lineId", lineId));
    details.put("from", before);
    details.put("to", work(line));
    audit.record(user.userId(), "SERVICE_WORKER_CHANGED", details);
    return views.view(order);
  }

  private static void requireEditable(CurrentUser user, SalesOrder order, OrderLine line) {
    if (!line.charged()) {
      throw BusinessException.conflict("LINE_CHANGED", line.name() + " đã hủy");
    }
    if (order.open()) {
      return;
    }
    user.require(Role.OWNER, Role.MANAGER);
    if (order.businessDate().plusDays(EDITABLE_DAYS).isBefore(BusinessDay.of(Instant.now()))) {
      throw BusinessException.conflict(
          "TOO_LATE", "Đơn đã quá " + EDITABLE_DAYS + " ngày, không đổi người làm được nữa");
    }
  }

  private static Map<String, Object> work(OrderLine line) {
    var id = line.workerId();
    return id == null
        ? Map.of()
        : Map.of("workerId", id, "percent", Objects.requireNonNull(line.commissionPercent()));
  }

  /** Các dòng của một người, mới nhất trước. {@code workerId} trống: dịch vụ chưa ghi người làm. */
  @Transactional(readOnly = true)
  public List<WorkRow> of(CurrentUser user, UUID storeId, Period period, @Nullable UUID workerId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WORKER_PAY);
    stores.requireAccess(user, storeId);
    return all(storeId, period)
        .filter(d -> Objects.equals(d.workerId(), workerId))
        .map(Done::row)
        .sorted(Comparator.comparing(WorkRow::date).reversed().thenComparing(WorkRow::orderLabel))
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  public Earned of(UUID storeId, UUID workerId, Period period) {
    var done = all(storeId, period).filter(d -> workerId.equals(d.workerId())).toList();
    if (done.isEmpty()) {
      return new Earned(0, 0, 0);
    }
    var total = total(done);
    return new Earned(total.services(), total.paid() - total.refunded(), total.commission());
  }

  @Override
  @Transactional(readOnly = true)
  public Optional<String> anyOpen(UUID storeId, Period period) {
    return orders.findOpenLabels(storeId, period.to(), Limit.of(1)).stream().findFirst();
  }

  /** Nơi gọi đã kiểm quyền. Người chưa ghi đứng cuối. */
  List<WorkerRow> totals(UUID storeId, Period period) {
    return all(storeId, period)
        .collect(Collectors.groupingBy(d -> Objects.toString(d.workerId(), "")))
        .values()
        .stream()
        .map(ServiceWorkService::total)
        .sorted(
            Comparator.comparing((WorkerRow r) -> r.workerId() == null)
                .thenComparing(Comparator.comparingLong(WorkerRow::paid).reversed())
                .thenComparing(r -> Objects.toString(r.name(), "")))
        .toList();
  }

  private static WorkerRow total(List<Done> done) {
    // Người đổi tên giữa kỳ thì lấy tên ở đơn mới nhất.
    var last = done.stream().max(Comparator.comparing(d -> d.row().date())).orElse(done.getFirst());
    return new WorkerRow(
        last.workerId(),
        last.workerName(),
        done.stream().map(Done::row).filter(r -> !r.refund()).mapToLong(WorkRow::quantity).sum(),
        done.stream().map(Done::row).filter(r -> !r.refund()).mapToLong(WorkRow::paid).sum(),
        -done.stream().map(Done::row).filter(WorkRow::refund).mapToLong(WorkRow::paid).sum(),
        done.stream().map(Done::row).mapToLong(WorkRow::commission).sum());
  }

  private record Done(@Nullable UUID workerId, @Nullable String workerName, WorkRow row) {}

  private Stream<Done> all(UUID storeId, Period period) {
    var narrow =
        discounts.findNarrow(storeId, period.from(), period.to()).stream()
            .collect(Collectors.groupingBy(OrderDiscount::orderId));
    var sold =
        lines.soldWithServices(storeId, period.from(), period.to()).stream()
            .collect(Collectors.groupingBy(OrderLineRepository.SoldLine::orderId))
            .values()
            .stream()
            .flatMap(
                order -> shares(order, narrow.getOrDefault(order.getFirst().orderId(), List.of())));
    var back =
        returns.servicesBack(storeId, period.from(), period.to()).stream()
            .map(l -> done(l, true, -l.amount()));
    return Stream.of(sold, back, moneyBack(storeId, period)).flatMap(Function.identity());
  }

  /**
   * Hoàn tiền mà không chỉ rõ dòng nào thì chia theo số khách còn trả cho từng dòng lúc đó, nên
   * dịch vụ gánh phần của mình.
   */
  private Stream<Done> moneyBack(UUID storeId, Period period) {
    var loose = refunds.looseOnServices(storeId, period.from(), period.to());
    if (loose.isEmpty()) {
      return Stream.empty();
    }
    var ids = loose.stream().map(SalesRefundRepository.Loose::orderId).distinct().toList();
    var sold =
        lines.soldIn(ids).stream()
            .collect(Collectors.groupingBy(OrderLineRepository.SoldLine::orderId));
    var wholes =
        discounts.findWholes(ids, DiscountStatus.APPROVED).stream()
            .collect(Collectors.groupingBy(OrderDiscount::orderId));
    var returned =
        returns.back(ids).stream()
            .collect(Collectors.groupingBy(OrderReturnRepository.Back::orderId));
    return loose.stream()
        .flatMap(refund -> {
          var order = sold.getOrDefault(refund.orderId(), List.of());
          var left = new HashMap<>(paid(order, wholes.getOrDefault(refund.orderId(), List.of())));
          returned.getOrDefault(refund.orderId(), List.of()).stream()
              .filter(b -> b.decidedAt().isBefore(refund.at()))
              .forEach(b -> left.merge(b.lineId(), -b.amount(), Long::sum));
          long base = left.values().stream().mapToLong(Long::longValue).sum();
          return order.stream()
              .filter(l -> l.service() && left.getOrDefault(l.lineId(), 0L) > 0)
              .map(l ->
                  done(
                      l.on(refund.date()),
                      true,
                      -PaidShares.part(refund.amount(), left.getOrDefault(l.lineId(), 0L), base)));
        });
  }

  /** Phải chia khoản giảm trên cả đơn rồi mới lấy các dòng dịch vụ. */
  private static Stream<Done> shares(
      List<OrderLineRepository.SoldLine> order, List<OrderDiscount> narrow) {
    var paid = paid(order, narrow);
    return order.stream()
        .filter(OrderLineRepository.SoldLine::service)
        .map(l -> done(l, false, paid.getOrDefault(l.lineId(), 0L)));
  }

  private static Map<UUID, Long> paid(
      List<OrderLineRepository.SoldLine> order, List<OrderDiscount> wholes) {
    return OrderPricing.paid(
        order.stream()
            .map(l -> new OrderPricing.Sold(l.lineId(), l.itemId(), l.amount(), l.giftId() != null))
            .toList(),
        order.getFirst().discount(),
        wholes);
  }

  private static Done done(OrderLineRepository.SoldLine l, boolean refund, long paid) {
    var percent = l.percent();
    long commission = percent == null ? 0 : PaidShares.part(paid, percent, 100);
    return new Done(
        l.workerId(),
        l.workerName(),
        new WorkRow(
            l.orderId(),
            l.billNo() == 1 ? l.label() : l.label() + ", bill " + l.billNo(),
            l.date(),
            l.lineId(),
            l.name(),
            l.quantity(),
            refund,
            paid,
            percent,
            commission));
  }
}

package vn.omnistock.ordering.internal;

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
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BenefitReleased;
import vn.omnistock.ordering.BillReducedAfterPrint;
import vn.omnistock.ordering.OrderBenefits;
import vn.omnistock.ordering.internal.DiscountPolicy.Limits;
import vn.omnistock.ordering.internal.OrderDiscount.DiscountKind;
import vn.omnistock.ordering.internal.OrderDiscount.Terms;
import vn.omnistock.ordering.internal.OrderDiscount.Why;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.ordering.internal.OrderPricing.Charges;
import vn.omnistock.ordering.internal.OrderPricing.Group;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Giảm giá, tặng món và duyệt. Quy tắc: docs/specs/ORD-7. */
@Service
@RequiredArgsConstructor
class DiscountService implements OrderBenefits {
  private static final Role[] GIVERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderDiscountRepository discounts;
  private final DiscountPolicyRepository policies;
  private final CancelRequestRepository cancelRequests;
  private final OrderEventRepository events;
  private final OrderPricing pricing;
  private final BillService bills;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final ConfigHistory history;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Transactional
  public DiscountStatus discountOrder(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, Terms terms, Why why) {
    requireGiver(user, storeId);
    var order = lock(Optional.of(orderId), storeId);
    var existing = discounts.findById(id);
    if (existing.isPresent()) {
      return replay(existing.get(), orderId, terms, why);
    }
    order.requireOpen();
    if (discounts.existsWhole(orderId, terms.kind() == DiscountKind.POINTS)) {
      throw terms.kind() == DiscountKind.POINTS
          ? BusinessException.conflict(
              "POINTS_EXIST", "Bill này đã dùng điểm, bỏ lần cũ rồi dùng lại")
          : BusinessException.conflict(
              "DISCOUNT_EXISTS", "Đơn này đã có giảm giá, bỏ khoản cũ rồi giảm lại");
    }
    return give(user, order, new OrderDiscount(id, order, terms, why, user.userId()), null);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Bill find(UUID storeId, UUID orderId) {
    return bill(
        orders.findByIdAndStoreId(orderId, storeId).orElseThrow(BusinessException::notFound));
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Bill lock(UUID storeId, UUID orderId) {
    return bill(lock(Optional.of(orderId), storeId));
  }

  private Bill bill(SalesOrder order) {
    var charged = pricing.charges(order.id());
    var sold =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(order.id()).stream()
            .filter(OrderLine::charged)
            .toList();
    return new Bill(
        order.open() && !order.awaitingReturn(),
        charged.dishes(),
        charged.gross() - order.discount(),
        charged.dishesByItem(),
        pricing.paidItems(order, sold),
        order.channel(),
        order.priceGroupName() != null);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean useVoucher(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, VoucherTerms voucher) {
    var why = new Why(DiscountReason.PROMOTION, voucher.code());
    return discountOrder(user, storeId, orderId, id, Terms.voucher(voucher), why)
        == DiscountStatus.PENDING;
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public boolean usePoints(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, long points, int billPercent) {
    var why = new Why(DiscountReason.REGULAR_CUSTOMER, null);
    return discountOrder(user, storeId, orderId, id, Terms.points(points, billPercent), why)
        == DiscountStatus.PENDING;
  }

  /** Tặng một phần thì tách dòng trước, như khi hủy một phần. */
  @Transactional
  public DiscountStatus giftLine(
      CurrentUser user, UUID storeId, UUID lineId, UUID id, int quantity, Why why) {
    requireGiver(user, storeId);
    var order = lock(lines.findOrderId(lineId, storeId), storeId);
    var line = lines.findLocked(lineId, order.id());
    var terms = Terms.gift(lineId);
    var existing = discounts.findById(id);
    if (existing.isPresent()) {
      if (line.quantity() != quantity) {
        throw reused();
      }
      return replay(existing.get(), order.id(), terms, why);
    }
    order.requireOpen();
    if (!line.charged()) {
      throw BusinessException.conflict("LINE_CHANGED", line.name() + " đã được hủy");
    }
    if (line.giftId() != null) {
      throw BusinessException.conflict("LINE_CHANGED", line.name() + " đã là món tặng");
    }
    if (cancelRequests.existsByLineIdAndStatus(lineId, ApprovalStatus.PENDING)) {
      throw BusinessException.conflict("CANCEL_PENDING", "Món này đang chờ duyệt hủy");
    }
    if (discounts.existsByLineIdAndStatus(lineId, DiscountStatus.PENDING)) {
      throw BusinessException.conflict("DISCOUNT_PENDING", "Món này đang chờ duyệt tặng");
    }
    if (quantity > line.quantity()) {
      throw BusinessException.conflict(
          "TOO_MANY", "%s chỉ còn %d phần".formatted(line.name(), line.quantity()));
    }
    if (quantity < line.quantity()) {
      var rest = lines.save(line.splitOff(quantity));
      events.save(
          new OrderEvent(Kind.LINE_SPLIT, user.userId(), order.id(), rest.id(), lineId, null));
    }
    return give(user, order, new OrderDiscount(id, order, terms, why, user.userId()), line);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<DiscountRequestView> pending(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DISCOUNT_DECIDE);
    stores.requireAccess(user, storeId);
    var pending =
        discounts.findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
            storeId, DiscountStatus.PENDING);
    var orderIds = pending.stream().map(OrderDiscount::orderId).distinct().toList();
    var orderById =
        orders.findAllById(orderIds).stream()
            .collect(Collectors.toMap(SalesOrder::id, Function.identity()));
    var lineById =
        lines
            .findAllById(
                pending.stream().map(OrderDiscount::lineId).filter(Objects::nonNull).toList())
            .stream()
            .collect(Collectors.toMap(OrderLine::id, Function.identity()));
    var charges = pricing.chargesOf(orderIds);
    var groups =
        pricing.groups(orderById.values().stream().map(SalesOrder::groupId).distinct().toList());
    var wholes =
        discounts.findWholes(orderIds, DiscountStatus.APPROVED).stream()
            .collect(Collectors.groupingBy(OrderDiscount::orderId));
    var names = staff.displayNames(pending.stream().map(OrderDiscount::requestedBy).toList());
    var limits = limits(storeId);
    boolean ownToo = staff.runsShopAlone(user);
    return pending.stream()
        .map(d -> {
          var order = Objects.requireNonNull(orderById.get(d.orderId()));
          var line = d.lineId() == null ? null : lineById.get(d.lineId());
          var charged = charges.getOrDefault(d.orderId(), Charges.NONE);
          long after = after(charged, wholes.getOrDefault(d.orderId(), List.of()), d, line);
          boolean needsOwner =
              !d.benefit()
                  && !within(
                      limits.managerPercent(),
                      order,
                      after,
                      groups.getOrDefault(order.groupId(), Group.EMPTY));
          return new DiscountRequestView(
              d.id(),
              d.orderId(),
              order.title(),
              d.kind(),
              line == null ? null : line.name(),
              line == null ? null : line.quantity(),
              d.percent(),
              after - order.discount(),
              order.totalAfter(charged.gross(), after),
              d.reason(),
              d.note(),
              order.billPrintedAt() != null,
              names.getOrDefault(d.requestedBy(), ""),
              d.requestedAt(),
              needsOwner,
              (ownToo || !d.requestedBy().equals(user.userId()))
                  && (user.role() == Role.OWNER || !needsOwner));
        })
        .toList();
  }

  @Transactional
  public void decide(CurrentUser user, UUID storeId, UUID id, boolean approve) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DISCOUNT_DECIDE);
    stores.requireAccess(user, storeId);
    var order = lock(discounts.findOrderId(id, storeId), storeId);
    var discount = find(id, order);
    if (discount.status() == (approve ? DiscountStatus.APPROVED : DiscountStatus.REJECTED)) {
      return;
    }
    if (!discount.pending()) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Yêu cầu này đã có người quyết định");
    }
    staff.requireNotOwnRequest(user, discount.requestedBy());
    var line = lineOf(discount);
    if (approve) {
      var charged = pricing.charges(order.id());
      long after = after(charged, pricing.wholes(order.id()), discount, line);
      if (user.role() != Role.OWNER
          && !discount.benefit()
          && !within(limits(storeId).managerPercent(), order, after, group(order))) {
        throw BusinessException.conflict(
            "NEEDS_OWNER", "Tổng giảm vượt hạn mức của quản lý, cần chủ quán duyệt");
      }
      requireNotBelowPaid(order, charged, after);
    }
    apply(user, order, discount, line, approve);
    if (!approve) {
      release(user, discount);
    }
  }

  private void release(CurrentUser user, OrderDiscount discount) {
    if (discount.benefit()) {
      publisher.publishEvent(
          new BenefitReleased(
              discount.storeId(), discount.orderId(), discount.id(), user.userId()));
    }
  }

  /** Bỏ khoản đang có hiệu lực hoặc rút khoản đang chờ. Bấm lại thì không đổi gì. */
  @Transactional
  public void remove(CurrentUser user, UUID storeId, UUID id) {
    requireGiver(user, storeId);
    var order = lock(discounts.findOrderId(id, storeId), storeId);
    var discount = find(id, order);
    if (discount.status() == DiscountStatus.REMOVED) {
      return;
    }
    order.requireOpen();
    if (discount.status() == DiscountStatus.REJECTED) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Khoản này đã bị từ chối");
    }
    long before = order.discount();
    discount.remove(user.userId());
    lines.findAllByGiftId(id).forEach(OrderLine::ungift);
    pricing.reprice(order);
    record(user, order, discount, Kind.DISCOUNT_REMOVED, before);
    release(user, discount);
  }

  @Transactional(readOnly = true)
  public Limits policy(CurrentUser user, UUID storeId) {
    requireGiver(user, storeId);
    return limits(storeId);
  }

  @Transactional
  public Limits changePolicy(CurrentUser user, UUID storeId, Limits wanted) {
    user.require(Role.OWNER);
    stores.requireAccess(user, storeId);
    history.lock(ConfigKey.DISCOUNT_LIMITS, storeId);
    var from = limits(storeId);
    if (!from.equals(wanted)) {
      var policy = policies.findById(storeId).orElseGet(() -> new DiscountPolicy(storeId));
      policy.change(wanted);
      policies.save(policy);
      history.record(user, ConfigKey.DISCOUNT_LIMITS, storeId, from, wanted);
      audit.record(
          user.userId(),
          "DISCOUNT_POLICY_CHANGED",
          Map.of("storeId", storeId, "from", from, "to", wanted));
    }
    return wanted;
  }

  private DiscountStatus give(
      CurrentUser user, SalesOrder order, OrderDiscount discount, @Nullable OrderLine line) {
    var charged = pricing.charges(order.id());
    if (charged.gross() == 0) {
      throw BusinessException.conflict("NOTHING_TO_DISCOUNT", "Đơn chưa có món nào tính tiền");
    }
    long after = after(charged, pricing.wholes(order.id()), discount, line);
    requireNotBelowPaid(order, charged, after);
    discounts.saveAndFlush(discount); // lượt voucher có khóa ngoại tới dòng này
    boolean now =
        user.role() == Role.OWNER
            || (order.billPrintedAt() == null
                && (discount.benefit()
                    || within(
                        limits(order.storeId()).of(user.role()), order, after, group(order))));
    if (now) {
      apply(user, order, discount, line, true);
    } else {
      record(user, order, discount, Kind.DISCOUNT_REQUESTED, order.discount());
    }
    return discount.status();
  }

  private void apply(
      CurrentUser user,
      SalesOrder order,
      OrderDiscount discount,
      @Nullable OrderLine line,
      boolean approve) {
    long before = order.discount();
    discount.decide(approve, user.userId());
    if (approve) {
      if (line != null) {
        line.gift(discount.id());
      }
      pricing.reprice(order);
    }
    record(
        user, order, discount, approve ? Kind.DISCOUNT_APPROVED : Kind.DISCOUNT_REJECTED, before);
    // Chủ quán đã biết khoản mình cho, không cần nhắc lại.
    if (approve && order.billPrintedAt() != null && user.role() != Role.OWNER) {
      publisher.publishEvent(
          new BillReducedAfterPrint(
              order.storeId(),
              order.groupId(),
              discounts.approvedAfterBill(order.groupId()).stream()
                  .flatMap(d -> Stream.of(d.requestedBy(), Objects.requireNonNull(d.decidedBy())))
                  .distinct()
                  .toList(),
              events.reducedAfterBill(order.groupId())));
    }
  }

  private void record(
      CurrentUser user, SalesOrder order, OrderDiscount discount, Kind kind, long before) {
    events.save(
        new OrderEvent(
            kind, user.userId(), order.id(), discount.lineId(), before, order.discount()));
    var payload = new HashMap<String, Object>();
    payload.put("orderId", order.id());
    payload.put("discountId", discount.id());
    payload.put("kind", discount.kind());
    payload.put("lineId", discount.lineId());
    payload.put("percent", discount.percent());
    payload.put("amount", discount.amount());
    payload.put("reason", discount.reason());
    payload.put("requestedBy", discount.requestedBy());
    payload.put("discountBefore", before);
    payload.put("discountAfter", order.discount());
    payload.put("billPrinted", order.billPrintedAt() != null);
    audit.record(user.userId(), kind.name(), payload);
  }

  /** Tổng giảm của đơn nếu khoản này có hiệu lực. */
  private static long after(
      Charges charged,
      List<OrderDiscount> wholes,
      OrderDiscount discount,
      @Nullable OrderLine line) {
    return line == null
        ? charged.discount(Stream.concat(wholes.stream(), Stream.of(discount)).toList())
        : charged.gifting(line).discount(wholes);
  }

  /** Hạn mức tính trên cả nhóm bill, để tách bill không nới được hạn mức. */
  private static boolean within(int percent, SalesOrder order, long after, Group group) {
    return Math.multiplyExact(group.discount() - order.discount() + after, 100L)
        <= Math.multiplyExact(group.gross(), (long) percent);
  }

  private Group group(SalesOrder order) {
    return pricing.groups(List.of(order.groupId())).getOrDefault(order.groupId(), Group.EMPTY);
  }

  /** Khoản tặng có thể vừa đi theo món sang bill khác. */
  private OrderDiscount find(UUID id, SalesOrder order) {
    var discount = discounts.findById(id).orElseThrow(BusinessException::notFound);
    if (!discount.orderId().equals(order.id())) {
      throw BusinessException.conflict("LINE_CHANGED", "Món vừa chuyển bill, hãy bấm lại");
    }
    return discount;
  }

  private static void requireNotBelowPaid(SalesOrder order, Charges charged, long discount) {
    if (order.totalAfter(charged.gross(), discount) < order.held()) {
      throw BusinessException.conflict(
          "REFUND_FIRST", "Khách đã trả nhiều hơn số sau giảm, phải hoàn tiền trước");
    }
  }

  private static DiscountStatus replay(OrderDiscount existing, UUID orderId, Terms terms, Why why) {
    if (!existing.sameAs(orderId, terms, why)) {
      throw reused();
    }
    return existing.status();
  }

  private static BusinessException reused() {
    return BusinessException.conflict("DISCOUNT_REUSED", "Khoản này đã gửi với nội dung khác");
  }

  private @Nullable OrderLine lineOf(OrderDiscount discount) {
    return discount.lineId() == null
        ? null
        : lines.findById(discount.lineId()).orElseThrow(BusinessException::notFound);
  }

  Limits limits(UUID storeId) {
    return policies.findById(storeId).map(DiscountPolicy::limits).orElse(DiscountPolicy.DEFAULT);
  }

  private void requireGiver(CurrentUser user, UUID storeId) {
    user.require(GIVERS);
    user.requireRight(Right.DISCOUNT);
    stores.requireAccess(user, storeId);
  }

  private SalesOrder lock(Optional<UUID> orderId, UUID storeId) {
    return bills.lockWithMain(orderId.orElseThrow(BusinessException::notFound), storeId);
  }
}

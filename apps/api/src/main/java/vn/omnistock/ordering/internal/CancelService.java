package vn.omnistock.ordering.internal;

import java.time.Instant;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.ItemCancelled;
import vn.omnistock.ordering.ItemsCancelledAfterBill;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Xin hủy và duyệt hủy món đã gửi bếp. Quy tắc: docs/specs/DIN-1. */
@Service
@RequiredArgsConstructor
class CancelService {
  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final CancelRequestRepository requests;
  private final OrderDiscountRepository discounts;
  private final OrderPricing pricing;
  private final OrderEventRepository events;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final BuffetBook buffets;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;
  private final Settings settings;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<CancelRequestView> pending(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER, Role.KITCHEN);
    user.requireRight(Right.CANCEL_DECIDE);
    stores.requireAccess(user, storeId);
    var pending =
        requests.findAllByStoreIdAndStatusOrderByRequestedAtAscIdAsc(
            storeId, ApprovalStatus.PENDING);
    var lineById =
        lines.findAllById(pending.stream().map(CancelRequest::lineId).toList()).stream()
            .collect(Collectors.toMap(OrderLine::id, Function.identity()));
    var orderById =
        orders
            .findAllById(pending.stream().map(CancelRequest::orderId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(SalesOrder::id, Function.identity()));
    var names = staff.displayNames(pending.stream().map(CancelRequest::requestedBy).toList());
    boolean ownToo = staff.runsShopAlone(user);
    boolean kitchenDecides = settings.at(storeId).on(Setting.KITCHEN_CANCELS);
    return pending.stream()
        .map(r -> {
          var line = Objects.requireNonNull(lineById.get(r.lineId()));
          var order = Objects.requireNonNull(orderById.get(r.orderId()));
          boolean needsManager =
              !kitchenDecides || r.appliedAt() != null || needsManager(order, line);
          return new CancelRequestView(
              r.id(),
              r.orderId(),
              order.title(),
              line.name(),
              line.optionNames(),
              line.quantity(),
              line.amount(),
              line.status(),
              line.goods(),
              r.reason(),
              r.note(),
              names.getOrDefault(r.requestedBy(), ""),
              r.requestedAt(),
              r.appliedAt(),
              needsManager,
              (ownToo || !r.requestedBy().equals(user.userId()))
                  && (user.is(Role.OWNER, Role.MANAGER) || !needsManager));
        })
        .toList();
  }

  /** Xin hủy {@code quantity} phần của một dòng. Tổng tiền chưa đổi cho tới khi được duyệt. */
  @Transactional
  public void request(
      CurrentUser user,
      UUID storeId,
      UUID lineId,
      UUID requestId,
      int quantity,
      CancelReason reason,
      @Nullable String note) {
    user.require(OrderService.ORDER_TAKERS);
    user.requireRight(Right.CANCEL_ASK);
    stores.requireAccess(user, storeId);
    var order = lockOrder(lines.findOrderId(lineId, storeId));
    var line = lines.findLocked(lineId, order.id());
    var existing = requests.findById(requestId);
    if (existing.isPresent()) {
      // Dòng xin hủy đã được tách còn đúng số phần xin hủy, nên so được cả số lượng.
      if (existing.get().sameAs(lineId, reason, note) && line.quantity() == quantity) {
        return;
      }
      throw BusinessException.conflict("REQUEST_REUSED", "Yêu cầu này đã gửi với nội dung khác");
    }
    order.requireOpen();
    if (!line.charged()) {
      throw BusinessException.conflict("LINE_CHANGED", line.name() + " đã được hủy");
    }
    if (requests.existsByLineIdAndStatus(lineId, ApprovalStatus.PENDING)) {
      throw BusinessException.conflict("CANCEL_PENDING", "Món này đang chờ duyệt hủy");
    }
    if (discounts.existsByLineIdAndStatus(lineId, DiscountStatus.PENDING)) {
      throw BusinessException.conflict("DISCOUNT_PENDING", "Món này đang chờ duyệt tặng");
    }
    if (quantity > line.quantity()) {
      throw BusinessException.conflict(
          "TOO_MANY", "%s chỉ còn %d phần".formatted(line.name(), line.quantity()));
    }
    if (line.ticket()) {
      buffets.requireTicketLeft(order.groupId(), quantity);
    }
    if (quantity < line.quantity()) {
      var rest = lines.save(line.splitOff(quantity));
      events.save(
          new OrderEvent(Kind.LINE_SPLIT, user.userId(), order.id(), rest.id(), lineId, null));
    }
    requests.save(new CancelRequest(requestId, order, lineId, reason, note, user.userId()));
    events.save(
        new OrderEvent(
            Kind.CANCEL_REQUESTED, user.userId(), order.id(), lineId, line.status(), reason));
  }

  /** Không ai trả lời thì người xin hủy trước. Yêu cầu vẫn chờ quản lý, và đếm theo người. */
  @Transactional
  public void apply(CurrentUser user, UUID storeId, UUID requestId) {
    user.require(OrderService.ORDER_TAKERS);
    user.requireRight(Right.CANCEL_ASK);
    stores.requireAccess(user, storeId);
    var order = lockOrder(requests.findOrderId(requestId, storeId));
    var request = requests.findById(requestId).orElseThrow(BusinessException::notFound);
    if (!request.requestedBy().equals(user.userId())) {
      throw BusinessException.conflict("NOT_YOUR_REQUEST", "Chỉ người xin mới hủy trước được");
    }
    if (request.appliedAt() != null) {
      return;
    }
    if (request.status() != ApprovalStatus.PENDING) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Yêu cầu này đã có người quyết định");
    }
    order.requireOpen();
    var line = lines.findById(request.lineId()).orElseThrow(BusinessException::notFound);
    var late = LateCancel.of(settings.at(storeId));
    var from = late.from(order, line, request.requestedAt());
    if (from == null) {
      throw BusinessException.conflict("NEEDS_APPROVAL", "Món này phải chờ quản lý duyệt hủy");
    }
    if (from.isAfter(Instant.now())) {
      throw BusinessException.conflict(
          "TOO_EARLY", "Chờ quản lý trả lời %d phút đã".formatted(late.patience().toMinutes()));
    }
    var status = line.status();
    request.apply();
    cancel(user, storeId, order, line, requestId);
    events.save(
        new OrderEvent(
            Kind.CANCEL_APPLIED, user.userId(), order.id(), line.id(), status, line.status()));
    record(user, "ITEM_CANCELLED_FIRST", order, line, request, status);
    // Sau nhật ký, vì dòng nhật ký giữ khóa của cả quán: hai lần cùng lúc không lọt qua số đếm.
    requests.flush();
    if (requests.countApplied(storeId, user.userId(), order.businessDate()) > late.mostTimes()) {
      throw BusinessException.conflict(
          "TOO_MANY_LATE",
          "Hôm nay bạn đã hủy trước %d lần, lần này phải chờ duyệt".formatted(late.mostTimes()));
    }
  }

  @Transactional
  public void decide(CurrentUser user, UUID storeId, UUID requestId, boolean approve) {
    user.require(Role.OWNER, Role.MANAGER, Role.KITCHEN);
    user.requireRight(Right.CANCEL_DECIDE);
    stores.requireAccess(user, storeId);
    var order = lockOrder(requests.findOrderId(requestId, storeId));
    var request = requests.findById(requestId).orElseThrow(BusinessException::notFound);
    var decision = ApprovalStatus.of(approve);
    if (request.status() == decision) {
      return;
    }
    if (request.status() != ApprovalStatus.PENDING) {
      throw BusinessException.conflict("ALREADY_DECIDED", "Yêu cầu này đã có người quyết định");
    }
    staff.requireNotOwnRequest(user, request.requestedBy());
    var line = lines.findById(request.lineId()).orElseThrow(BusinessException::notFound);
    boolean applied = request.appliedAt() != null;
    if (line.ticket() && !user.is(Role.OWNER, Role.MANAGER)) {
      throw new AccessDeniedException("Vé buffet chỉ quản lý duyệt hủy");
    }
    if (!user.is(Role.OWNER, Role.MANAGER)
        && (applied
            || needsManager(order, line)
            || !settings.at(storeId).on(Setting.KITCHEN_CANCELS))) {
      throw BusinessException.conflict("NEEDS_MANAGER", "Món này cần quản lý duyệt hủy");
    }
    var from = line.status();
    if (approve && !applied) {
      cancel(user, storeId, order, line, requestId);
    }
    request.decide(decision, user.userId());
    events.save(
        new OrderEvent(
            approve ? Kind.CANCEL_APPROVED : Kind.CANCEL_REJECTED,
            user.userId(),
            order.id(),
            line.id(),
            from,
            line.status()));
    record(user, approve ? "ITEM_CANCELLED" : "ITEM_CANCEL_REJECTED", order, line, request, from);
    if (approve && !applied && order.billPrintedAt() != null) {
      var cancelled = requests.cancelledAfterBill(order.groupId());
      publisher.publishEvent(
          new ItemsCancelledAfterBill(
              storeId,
              order.groupId(),
              cancelled.stream()
                  .flatMap(c -> Stream.of(c.requestedBy(), c.decidedBy()))
                  .distinct()
                  .toList(),
              cancelled.stream().mapToLong(CancelRequestRepository.Cancelled::amount).sum()));
    }
  }

  /** Bỏ món khỏi bill và báo kho. Gọi trước nhật ký: kho khóa tồn, rồi mới tới nhật ký. */
  private void cancel(
      CurrentUser user, UUID storeId, SalesOrder order, OrderLine line, UUID requestId) {
    if (line.ticket()) {
      buffets.requireTicketLeft(order.groupId(), line.quantity());
    }
    boolean used = line.used();
    line.cancel();
    if (line.ticket()) {
      buffets.ticketsCancelled(order.groupId());
    }
    if (pricing.reprice(order) < order.held()) {
      throw BusinessException.conflict(
          "REFUND_FIRST", "Khách đã trả tiền món này, phải hoàn tiền trước khi hủy");
    }
    publisher.publishEvent(
        new ItemCancelled(
            storeId,
            requestId,
            line.roundId(),
            line.position(),
            line.quantity(),
            used,
            user.userId()));
  }

  private void record(
      CurrentUser user,
      String action,
      SalesOrder order,
      OrderLine line,
      CancelRequest request,
      LineStatus from) {
    audit.record(
        user.userId(),
        action,
        Map.of(
            "orderId", order.id(),
            "lineId", line.id(),
            "name", line.name(),
            "quantity", line.quantity(),
            "amount", line.amount(),
            "lineStatus", from,
            "billPrinted", order.billPrintedAt() != null,
            "reason", request.reason(),
            "requestedBy", request.requestedBy(),
            "cancelledFirst", request.appliedAt() != null));
  }

  private static boolean needsManager(SalesOrder order, OrderLine line) {
    return line.goods() || line.ticket() || line.used() || order.billPrintedAt() != null;
  }

  private SalesOrder lockOrder(Optional<UUID> orderId) {
    return orderId.flatMap(orders::lock).orElseThrow(BusinessException::notFound);
  }
}

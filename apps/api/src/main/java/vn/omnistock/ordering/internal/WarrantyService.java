package vn.omnistock.ordering.internal;

import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.OrderReturns.ReturnCondition;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Ghi serial vào đơn đã bán. Quy tắc và quyền: docs/specs/INV-11. */
@Service
@RequiredArgsConstructor
class WarrantyService {
  private static final Role[] SELLERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final WarrantyRepository warranties;
  private final OrderReturnRepository returns;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public OrderWarranties of(CurrentUser user, UUID storeId, UUID orderId) {
    user.require(SELLERS);
    stores.requireAccess(user, storeId);
    var order =
        orders.findByIdAndStoreId(orderId, storeId).orElseThrow(BusinessException::notFound);
    return view(user, order.id());
  }

  /** Gửi lại cùng mã, cùng nội dung thì không ghi thêm. */
  @Transactional
  public OrderWarranties record(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, UUID itemId, String typed) {
    user.require(SELLERS);
    user.requireAnyRight(Right.ORDER, Right.COUNTER);
    var order = lock(user, storeId, orderId);
    var serial = Warranty.normalized(typed);
    var sent = warranties.findById(id);
    if (sent.isPresent()) {
      var same = sent.get();
      if (same.orderId().equals(orderId)
          && same.itemId().equals(itemId)
          && same.serial().equals(serial)) {
        return view(user, orderId);
      }
      throw BusinessException.conflict("WARRANTY_REUSED", "Mã này đã dùng cho một serial khác");
    }
    if (order.status() != OrderStatus.OPEN && order.status() != OrderStatus.COMPLETED) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã hủy hoặc đã dồn sang bill khác");
    }
    var sold =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
            .filter(l -> l.charged() && l.itemId().equals(itemId))
            .filter(l -> l.warrantyMonths() != null)
            .toList();
    int months =
        sold.stream()
            .map(OrderLine::warrantyMonths)
            .max(Integer::compare)
            .orElseThrow(
                () -> BusinessException.conflict("NOT_TRACKED", "Hàng này không cần ghi serial"));
    requireFree(user, order, itemId, serial);
    long recorded =
        warranties.findAllByOrderIdAndVoidedAtIsNullOrderByRecordedAtAscIdAsc(orderId).stream()
            .filter(w -> w.itemId().equals(itemId))
            .count();
    var back = goodsBack(orderId, EnumSet.of(ApprovalStatus.APPROVED));
    if (recorded >= sold.stream().mapToInt(l -> kept(l, back)).sum()) {
      throw BusinessException.conflict("ENOUGH_SERIALS", "Đã ghi đủ serial cho số máy trong đơn");
    }
    warranties.saveAndFlush(new Warranty(id, order, itemId, serial, months, user.userId()));
    audit.record(
        user.userId(),
        "SERIAL_RECORDED",
        Map.of("orderId", orderId, "itemId", itemId, "serial", serial));
    return view(user, orderId);
  }

  @Transactional
  public OrderWarranties cancel(CurrentUser user, UUID storeId, UUID id) {
    user.require(SELLERS);
    user.requireAnyRight(Right.ORDER, Right.COUNTER);
    stores.requireAccess(user, storeId);
    var orderId = warranties.findOrderId(id, storeId).orElseThrow(BusinessException::notFound);
    lock(user, storeId, orderId);
    var warranty = warranties.findById(id).orElseThrow(BusinessException::notFound);
    if (!warranty.voided()) {
      if (!mayCancel(user, warranty)) {
        throw new AccessDeniedException("Cần quản lý bỏ serial đã ghi");
      }
      cancel(user, warranty);
    }
    return view(user, orderId);
  }

  /**
   * Giữ các serial khách mang trả tới khi phiếu được quyết. Số nào chắc chắn phải theo máy về mà
   * chưa chọn thì từ chối, kẻo máy bán lại vẫn mang tên khách cũ.
   *
   * @param returned phiếu vừa lập, đã lưu
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void hold(OrderReturn returned, List<UUID> chosen) {
    var orderId = returned.orderId();
    var tracked =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
            .filter(l -> l.charged() && l.warrantyMonths() != null)
            .toList();
    if (tracked.isEmpty() && chosen.isEmpty()) {
      return;
    }
    var free =
        warranties.findAllByOrderIdAndVoidedAtIsNullOrderByRecordedAtAscIdAsc(orderId).stream()
            .filter(w -> w.returnId() == null)
            .toList();
    var picked = free.stream().filter(w -> chosen.contains(w.id())).toList();
    if (picked.size() < chosen.size()) {
      throw BusinessException.conflict(
          "SERIAL_CHANGED", "Serial vừa bị bỏ hoặc đang ở phiếu trả khác, hãy tải lại");
    }
    var back = goodsBack(orderId, EnumSet.of(ApprovalStatus.APPROVED, ApprovalStatus.PENDING));
    var coming = goodsBack(Stream.of(returned));
    var byItem = tracked.stream().collect(Collectors.groupingBy(OrderLine::itemId));
    byItem.forEach((itemId, sold) -> {
      long of = picked.stream().filter(w -> w.itemId().equals(itemId)).count();
      int returning = sold.stream().mapToInt(l -> coming.getOrDefault(l.id(), 0)).sum();
      int left = sold.stream().mapToInt(l -> kept(l, back)).sum();
      long recorded = free.stream().filter(w -> w.itemId().equals(itemId)).count();
      var name = sold.getFirst().name();
      if (of > returning) {
        throw BusinessException.conflict(
            "TOO_MANY_SERIALS", "Chọn nhiều serial của " + name + " hơn số máy trả");
      }
      if (of < Math.min(returning, recorded - left)) {
        throw BusinessException.conflict(
            "SERIAL_REQUIRED", "Chọn serial của " + name + " khách đang trả");
      }
    });
    picked.forEach(w -> w.hold(returned.id()));
  }

  /**
   * Máy đã về cửa hàng: thả serial để bán lại được. Dấu vết là phiếu trả ghi trên chính dòng đó.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void release(CurrentUser approver, UUID returnId) {
    warranties
        .findAllByReturnIdAndVoidedAtIsNull(returnId)
        .forEach(w -> w.cancel(approver.userId()));
  }

  /** Phiếu bị từ chối: khách vẫn giữ máy. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void keep(UUID returnId) {
    warranties.findAllByReturnIdAndVoidedAtIsNull(returnId).forEach(w -> w.hold(null));
  }

  /** Mặt hàng vừa sang bill khác: số serial dôi ra ở bill cũ đi theo, số ghi sau đi trước. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void follow(SalesOrder from, SalesOrder to) {
    var recorded =
        warranties.findAllByOrderIdAndVoidedAtIsNullOrderByRecordedAtAscIdAsc(from.id()).stream()
            .collect(Collectors.groupingBy(Warranty::itemId));
    if (recorded.isEmpty()) {
      return;
    }
    var left =
        lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(from.id()).stream()
            .filter(OrderLine::charged)
            .collect(
                Collectors.groupingBy(
                    OrderLine::itemId, Collectors.summingInt(OrderLine::quantity)));
    recorded.forEach((itemId, serials) ->
        serials.stream().skip(left.getOrDefault(itemId, 0)).forEach(w -> w.moveTo(to)));
  }

  /** Phần còn ở chỗ khách. */
  private static int kept(OrderLine line, Map<UUID, Integer> back) {
    return line.quantity() - back.getOrDefault(line.id(), 0);
  }

  private Map<UUID, Integer> goodsBack(UUID orderId, Set<ApprovalStatus> statuses) {
    return goodsBack(
        returns.findAllByOrderIdOrderByRequestedAtAscIdAsc(orderId).stream()
            .filter(r -> statuses.contains(r.status())));
  }

  /** Số phần có hàng về, theo dòng. */
  private static Map<UUID, Integer> goodsBack(Stream<OrderReturn> found) {
    return found
        .flatMap(r -> r.lines().stream())
        .filter(l -> l.condition() != ReturnCondition.NOT_RETURNED)
        .collect(
            Collectors.groupingBy(
                OrderReturn.Line::lineId, Collectors.summingInt(OrderReturn.Line::quantity)));
  }

  /** Database vẫn là nơi chặn cuối khi hai người ghi cùng lúc; ở đây để nêu được đơn đang giữ. */
  private void requireFree(CurrentUser user, SalesOrder order, UUID itemId, String serial) {
    var holding = warranties.findBySerialAndItemIdAndVoidedAtIsNull(serial, itemId).orElse(null);
    if (holding == null) {
      return;
    }
    var other = orders.findById(holding.orderId()).orElseThrow(BusinessException::notFound);
    if (other.status() == OrderStatus.CANCELLED) {
      cancel(user, holding);
      warranties.flush();
      return;
    }
    var where =
        other.id().equals(order.id())
            ? "đơn này"
            : other.storeId().equals(order.storeId())
                ? "%s, số %d ngày %td/%<tm/%<tY"
                    .formatted(other.label(), other.number(), other.businessDate())
                : "một đơn ở chi nhánh khác";
    throw BusinessException.conflict("SERIAL_TAKEN", "Serial này đã ghi ở " + where);
  }

  private void cancel(CurrentUser user, Warranty warranty) {
    warranty.cancel(user.userId());
    audit.record(
        user.userId(),
        "SERIAL_REMOVED",
        Map.of(
            "orderId", warranty.orderId(),
            "itemId", warranty.itemId(),
            "serial", warranty.serial()));
  }

  private static boolean mayCancel(CurrentUser user, Warranty warranty) {
    return user.role() != Role.CASHIER || warranty.justRecordedBy(user.userId());
  }

  private OrderWarranties view(CurrentUser user, UUID orderId) {
    var serials =
        warranties.findAllByOrderIdAndVoidedAtIsNullOrderByRecordedAtAscIdAsc(orderId).stream()
            .collect(
                Collectors.groupingBy(
                    Warranty::itemId,
                    Collectors.mapping(
                        w ->
                            new OrderWarranties.SerialView(
                                w.id(),
                                w.serial(),
                                w.validUntil(),
                                mayCancel(user, w),
                                w.returnId() != null),
                        Collectors.toList())));
    var back = goodsBack(orderId, EnumSet.of(ApprovalStatus.APPROVED));
    var items = new LinkedHashMap<UUID, OrderWarranties.TrackedItem>();
    for (var line : lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId)) {
      var months = line.warrantyMonths();
      if (months != null && line.charged() && kept(line, back) > 0) {
        items.merge(
            line.itemId(),
            new OrderWarranties.TrackedItem(
                line.itemId(),
                line.name(),
                months,
                kept(line, back),
                serials.getOrDefault(line.itemId(), List.of())),
            (a, b) ->
                new OrderWarranties.TrackedItem(
                    a.itemId(),
                    a.name(),
                    Math.max(a.months(), b.months()),
                    a.quantity() + b.quantity(),
                    a.serials()));
      }
    }
    return new OrderWarranties(List.copyOf(items.values()));
  }

  private SalesOrder lock(CurrentUser user, UUID storeId, UUID orderId) {
    stores.requireAccess(user, storeId);
    return orders
        .lock(orderId)
        .filter(o -> o.storeId().equals(storeId))
        .orElseThrow(BusinessException::notFound);
  }
}

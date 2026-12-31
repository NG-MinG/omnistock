package vn.omnistock.ordering.internal;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.OrderMerged;
import vn.omnistock.ordering.internal.OrderEvent.Kind;
import vn.omnistock.tenancy.ApprovalStatus;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Nhiều bill của một bàn. Món chỉ dời chỗ, tổng của cả nhóm không đổi. Quy tắc:
 * docs/specs/DIN-1-gop-ban-tach-bill.
 *
 * <p>Bill chính đã đóng riêng vẫn là mốc của nhóm: khóa, số bill, cảnh báo và hạn mức đều theo nó.
 *
 * <p>Thứ tự khóa: bill chính (theo ID nếu có nhiều), rồi các bill còn lại theo ID.
 */
@Service
@RequiredArgsConstructor
class BillService {
  private static final int MAX_OPEN_BILLS = 20;

  private record MovedLine(String name, int quantity, long amount) {}

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final CancelRequestRepository cancelRequests;
  private final OrderDiscountRepository discounts;
  private final BillMoveRepository moves;
  private final OrderEventRepository events;
  private final OrderPricing pricing;
  private final WarrantyService warranties;
  private final OrderOpening opening;
  private final BuffetBook buffets;
  private final StoreDirectory stores;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  /**
   * Chuyển món sang bill khác cùng nhóm.
   *
   * @param toId null: sang bill mới có ID là {@code moveId}
   * @param wanted số phần chuyển đi của từng dòng
   */
  @Transactional
  public void move(
      CurrentUser user,
      UUID storeId,
      UUID fromId,
      UUID moveId,
      @Nullable UUID toId,
      Map<UUID, Integer> wanted) {
    user.require(OrderService.ORDER_TAKERS);
    user.requireRight(Right.BILL);
    stores.requireAccess(user, storeId);
    var mainId = orders.findMainId(fromId, storeId).orElseThrow(BusinessException::notFound);
    var group = lockGroup(mainId);
    var content = Sha256.hex(toId + " " + new TreeMap<>(wanted));
    var existing = moves.findById(moveId);
    if (existing.isPresent()) {
      if (existing.get().sameAs(fromId, content)) {
        return;
      }
      throw reused();
    }
    var from = inGroup(fromId, mainId);
    from.requireOpen();
    if (from.kind() != OrderKind.DINE_IN) {
      throw BusinessException.conflict("NOT_AT_TABLE", "Chỉ tách bill được với đơn tại bàn");
    }
    SalesOrder to;
    if (toId == null) {
      if (orders.existsById(moveId)) {
        throw reused();
      }
      if (group.stream().filter(SalesOrder::open).count() >= MAX_OPEN_BILLS) {
        throw BusinessException.conflict(
            "TOO_MANY_BILLS", "Mỗi bàn tối đa " + MAX_OPEN_BILLS + " bill");
      }
      to = opening.split(user, moveId, from, orders.lastBillNo(mainId) + 1);
    } else {
      to = inGroup(toId, mainId);
      to.requireOpen();
    }
    boolean emptied = transfer(user, from, to, wanted);
    if (emptied) {
      if (toId == null || from.main()) {
        throw BusinessException.conflict(
            "NOTHING_LEFT", "Phải để lại ít nhất một món ở " + from.title());
      }
      mergeInto(user, from, to);
    }
    moves.save(new BillMove(moveId, fromId, to.id(), content, user.userId()));
  }

  /**
   * Mọi bill đang mở của {@code otherMainId} vào nhóm của {@code mainId}. Trả bill đi theo bàn kia.
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public UUID join(CurrentUser user, UUID mainId, UUID otherMainId, boolean oneBill) {
    Map<UUID, SalesOrder> mains =
        Stream.of(mainId, otherMainId)
            .sorted()
            .map(this::lock)
            .collect(Collectors.toMap(SalesOrder::id, Function.identity()));
    var main = Objects.requireNonNull(mains.get(mainId));
    var other = Objects.requireNonNull(mains.get(otherMainId));
    var others = orders.lockOthers(List.of(mainId, otherMainId));
    var into = receiving(main, openOf(main, others));
    var from = receiving(other, openOf(other, others));
    into.requireOpen();
    from.requireOpen();
    if (openOf(main, others).size() + openOf(other, others).size() > MAX_OPEN_BILLS) {
      throw BusinessException.conflict(
          "TOO_MANY_BILLS", "Mỗi bàn tối đa " + MAX_OPEN_BILLS + " bill");
    }
    buffets.join(main, other);
    openOf(other, others).forEach(o -> o.follow(main));

    Map<UUID, Integer> all =
        charged(from.id()).stream().collect(Collectors.toMap(OrderLine::id, OrderLine::quantity));
    if (oneBill || (all.isEmpty() && !discounts.existsWhole(from.id()))) {
      if (from.held() != 0) {
        throw BusinessException.conflict(
            "BILL_PAID", from.title() + " đã thu tiền, hãy chọn để riêng bill");
      }
      transfer(user, from, into, all);
      mergeInto(user, from, into);
    }
    audit.record(
        user.userId(),
        "TABLES_JOINED",
        Map.of(
            "orderId", mainId,
            "otherOrderId", from.id(),
            "from", from.label(),
            "to", into.label(),
            "oneBill", !from.open()));
    return from.id();
  }

  private static List<SalesOrder> openOf(SalesOrder main, List<SalesOrder> others) {
    return Stream.concat(
            Stream.of(main).filter(SalesOrder::open),
            others.stream().filter(o -> o.groupId().equals(main.id())))
        .toList();
  }

  /**
   * Bill nhận món gọi thêm, trong các bill đang mở của nhóm. Không còn bill mở thì là bill chính.
   */
  static SalesOrder receiving(SalesOrder main, List<SalesOrder> open) {
    return main.open()
        ? main
        : open.stream()
            .min(
                Comparator.comparing((SalesOrder o) -> !o.label().equals(main.label()))
                    .thenComparing(SalesOrder::billNo)
                    .thenComparing(SalesOrder::openedAt)
                    .thenComparing(SalesOrder::id))
            .orElse(main);
  }

  /** Một bill phụ rời nhóm theo bàn {@code label}, thành bill chính của bàn đó. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void separate(CurrentUser user, UUID mainId, UUID orderId, String label) {
    var main = lockGroup(mainId).getFirst();
    var bill = inGroup(orderId, mainId);
    bill.requireOpen();
    if (bill.main()) {
      throw BusinessException.conflict("MAIN_BILL", "Bill chính ở lại với bàn chính");
    }
    var from = bill.title();
    bill.standAlone(label);
    var moved = lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId);
    for (var line : moved) {
      events.save(new OrderEvent(Kind.MOVED, user.userId(), orderId, line.id(), from, label));
    }
    audit.record(
        user.userId(),
        "TABLES_SEPARATED",
        Map.of("orderId", orderId, "mainOrderId", mainId, "from", from, "to", label));
    buffets.separate(user, main, bill);
  }

  /** Bill chính đứng đầu, kể cả khi đã đóng, rồi các bill đang mở còn lại. */
  @Transactional(propagation = Propagation.MANDATORY)
  public List<SalesOrder> lockGroup(UUID mainId) {
    var main = lock(mainId);
    return Stream.concat(Stream.of(main), orders.lockOthers(List.of(mainId)).stream()).toList();
  }

  /** Khóa một bill khi còn phải xét cả nhóm, như hạn mức giảm giá. */
  @Transactional(propagation = Propagation.MANDATORY)
  public SalesOrder lockWithMain(UUID orderId, UUID storeId) {
    var mainId = orders.findMainId(orderId, storeId).orElseThrow(BusinessException::notFound);
    var main = lock(mainId);
    var order = mainId.equals(orderId) ? main : lock(orderId);
    if (!order.groupId().equals(mainId)) {
      throw BusinessException.conflict("TABLE_CHANGED", "Bàn vừa được gộp hoặc tách, hãy thử lại");
    }
    return order;
  }

  /** Trả true nếu {@code from} không còn món nào tính tiền. */
  private boolean transfer(
      CurrentUser user, SalesOrder from, SalesOrder to, Map<UUID, Integer> wanted) {
    if (from.id().equals(to.id())) {
      throw BusinessException.invalid("SAME_BILL", "Hãy chọn một bill khác");
    }
    if (discounts.existsWhole(from.id()) || discounts.existsWhole(to.id())) {
      throw BusinessException.conflict(
          "DISCOUNT_EXISTS", "Bill đang có giảm giá, bỏ giảm giá trước rồi giảm lại sau");
    }
    var before = charged(from.id());
    requireMovable(from, before, wanted);

    var moved =
        before.stream()
            .filter(l -> wanted.containsKey(l.id()))
            .map(l -> part(user, from, l, wanted.getOrDefault(l.id(), 0)))
            .toList();
    for (var line : moved) {
      line.moveTo(to);
      for (var side : List.of(from, to)) {
        events.save(
            new OrderEvent(
                Kind.BILL_MOVED, user.userId(), side.id(), line.id(), from.id(), to.id()));
      }
    }
    discounts
        .findAllById(moved.stream().map(OrderLine::giftId).filter(Objects::nonNull).toList())
        .forEach(d -> d.moveTo(to));
    if (!moved.isEmpty() && from.billPrintedAt() != null && to.billPrintedAt() == null) {
      to.printedAsPartOf(from);
      // Luật R1 đếm món hủy kể từ dòng này.
      events.save(new OrderEvent(Kind.BILL_PRINTED, user.userId(), to.id(), null, from.id(), null));
    }
    if (!moved.isEmpty()) {
      to.capService(from);
    }
    lines.flush();
    warranties.follow(from, to);
    long left = pricing.reprice(from);
    pricing.reprice(to);
    if (left < from.held()) {
      throw BusinessException.conflict(
          "REFUND_FIRST", "Khách đã trả tiền cho " + from.title() + ", phải hoàn tiền trước");
    }
    if (!moved.isEmpty()) {
      audit.record(
          user.userId(),
          "BILL_LINES_MOVED",
          Map.of(
              "fromOrderId", from.id(),
              "toOrderId", to.id(),
              "from", from.title(),
              "to", to.title(),
              "lines",
                  moved.stream()
                      .map(l -> new MovedLine(l.name(), l.quantity(), l.amount()))
                      .toList()));
    }
    return charged(from.id()).isEmpty();
  }

  private void requireMovable(SalesOrder from, List<OrderLine> charged, Map<UUID, Integer> wanted) {
    var byId = charged.stream().collect(Collectors.toMap(OrderLine::id, Function.identity()));
    var cancelling =
        cancelRequests.findAllByOrderIdAndStatus(from.id(), ApprovalStatus.PENDING).stream()
            .map(CancelRequest::lineId)
            .collect(Collectors.toSet());
    var gifting =
        discounts.findCurrent(from.id()).stream()
            .filter(OrderDiscount::pending)
            .map(OrderDiscount::lineId)
            .collect(Collectors.toCollection(HashSet::new));
    var gifts = new HashSet<UUID>();
    wanted.forEach((lineId, quantity) -> {
      var line = byId.get(lineId);
      if (line == null) {
        throw BusinessException.conflict(
            "LINE_CHANGED", "Có món vừa hủy hoặc vừa chuyển bill, hãy tải lại");
      }
      if (cancelling.contains(lineId)) {
        throw BusinessException.conflict("CANCEL_PENDING", line.name() + " đang chờ duyệt hủy");
      }
      if (gifting.contains(lineId)) {
        throw BusinessException.conflict("DISCOUNT_PENDING", line.name() + " đang chờ duyệt tặng");
      }
      if (quantity > line.quantity()) {
        throw BusinessException.conflict(
            "TOO_MANY", "%s chỉ còn %d phần".formatted(line.name(), line.quantity()));
      }
      if (line.giftId() != null) {
        gifts.add(line.giftId());
      }
    });
    // Một khoản tặng có thể nằm ở nhiều dòng do tách; khoản đó chỉ thuộc một bill.
    for (var line : charged) {
      if (line.giftId() != null
          && gifts.contains(line.giftId())
          && !Objects.equals(wanted.get(line.id()), line.quantity())) {
        throw BusinessException.conflict(
            "GIFT_STAYS", line.name() + " là món tặng, phải chuyển hết các phần");
      }
    }
  }

  private OrderLine part(CurrentUser user, SalesOrder from, OrderLine line, int quantity) {
    if (quantity == line.quantity()) {
      return line;
    }
    var taken = lines.save(line.splitOff(line.quantity() - quantity));
    events.save(
        new OrderEvent(Kind.LINE_SPLIT, user.userId(), from.id(), taken.id(), line.id(), null));
    return taken;
  }

  private void mergeInto(CurrentUser user, SalesOrder from, SalesOrder to) {
    from.mergeInto(to);
    pricing.reprice(to);
    events.save(
        new OrderEvent(
            Kind.CLOSED, user.userId(), from.id(), null, OrderStatus.OPEN, OrderStatus.MERGED));
    publisher.publishEvent(new OrderMerged(from.storeId(), from.id(), to.id(), user.userId()));
  }

  private List<OrderLine> charged(UUID orderId) {
    return lines.findAllByOrderIdOrderBySentAtAscPositionAscIdAsc(orderId).stream()
        .filter(OrderLine::charged)
        .toList();
  }

  /** Nơi gọi đã khóa bill chính. */
  SalesOrder inGroup(UUID orderId, UUID mainId) {
    return orders
        .findById(orderId)
        .filter(o -> o.groupId().equals(mainId))
        .orElseThrow(BusinessException::notFound);
  }

  private SalesOrder lock(UUID orderId) {
    return orders.lock(orderId).orElseThrow(BusinessException::notFound);
  }

  private static BusinessException reused() {
    return BusinessException.conflict("MOVE_REUSED", "Lần chuyển này đã gửi với nội dung khác");
  }
}

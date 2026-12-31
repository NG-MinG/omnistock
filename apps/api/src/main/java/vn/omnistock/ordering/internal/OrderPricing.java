package vn.omnistock.ordering.internal;

import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import vn.omnistock.ordering.PaidItem;

/** Nơi duy nhất tính số giảm và phí của đơn. Thứ tự: docs/specs/ORD-7 và DIN-5, quy tắc 1. */
@Component
@RequiredArgsConstructor
class OrderPricing {
  /** Một món trên một đơn, đã gộp các dòng chưa hủy; {@code gifts} là phần được tặng. */
  record ItemCharge(UUID orderId, UUID itemId, long gross, long gifts) {}

  /** Một dòng chưa hủy, để chia khoản giảm. */
  record Sold(UUID lineId, UUID itemId, long amount, boolean gift) {}

  /**
   * Tổng món chưa hủy, và phần trong đó là món tặng.
   *
   * @param dishesByItem tiền từng món sau khi trừ món tặng
   */
  record Charges(long gross, long gifts, Map<UUID, Long> dishesByItem) {
    static final Charges NONE = new Charges(0, 0, Map.of());

    static Charges of(List<ItemCharge> items) {
      return new Charges(
          items.stream().mapToLong(ItemCharge::gross).sum(),
          items.stream().mapToLong(ItemCharge::gifts).sum(),
          items.stream().collect(Collectors.toMap(ItemCharge::itemId, i -> i.gross() - i.gifts())));
    }

    /** Nếu tặng thêm dòng này. */
    Charges gifting(OrderLine line) {
      var left = new HashMap<>(dishesByItem);
      left.merge(line.itemId(), -line.amount(), Long::sum);
      return new Charges(gross, gifts + line.amount(), left);
    }

    /** Tiền món sau khi trừ món tặng. */
    long dishes() {
      return gross - gifts;
    }

    long discount(List<OrderDiscount> wholes) {
      return gifts + wholes.stream().mapToLong(d -> off(d, wholes)).sum();
    }

    /** Khoản này giảm bao nhiêu khi {@code wholes} đang có hiệu lực. Điểm trừ sau cùng. */
    long off(OrderDiscount discount, List<OrderDiscount> wholes) {
      if (!discount.points()) {
        return off(discount);
      }
      long left = dishes() - wholes.stream().filter(d -> !d.points()).mapToLong(this::off).sum();
      return discount.off(left, left);
    }

    private long off(OrderDiscount discount) {
      return discount.off(
          dishes(),
          dishesByItem.entrySet().stream()
              .filter(e -> discount.covers(e.getKey()))
              .mapToLong(Map.Entry::getValue)
              .sum());
    }
  }

  /** Cộng mọi bill của một bàn, kể cả bill đã đóng riêng. */
  record Group(long gross, long discount) {
    static final Group EMPTY = new Group(0, 0);

    Group plus(Group other) {
      return new Group(gross + other.gross, discount + other.discount);
    }
  }

  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final OrderDiscountRepository discounts;

  Charges charges(UUID orderId) {
    return chargesOf(List.of(orderId)).getOrDefault(orderId, Charges.NONE);
  }

  Map<UUID, Charges> chargesOf(Collection<UUID> orderIds) {
    return lines.charges(orderIds).stream()
        .collect(
            Collectors.groupingBy(
                ItemCharge::orderId,
                Collectors.collectingAndThen(Collectors.toList(), Charges::of)));
  }

  Map<UUID, Group> groups(Collection<UUID> mainIds) {
    var bills = orders.findCountedGroups(mainIds);
    var charges = chargesOf(bills.stream().map(SalesOrder::id).toList());
    return bills.stream()
        .collect(
            Collectors.toMap(
                SalesOrder::groupId,
                o -> {
                  var charged = charges.get(o.id());
                  return new Group(charged == null ? 0 : charged.gross(), o.discount());
                },
                Group::plus));
  }

  /** Các khoản giảm toàn đơn đang có hiệu lực: nhiều nhất một khoản giảm và một lần dùng điểm. */
  List<OrderDiscount> wholes(UUID orderId) {
    return discounts.findWholes(List.of(orderId), DiscountStatus.APPROVED);
  }

  Map<UUID, Long> paid(SalesOrder order, List<OrderLine> charged) {
    return paid(
        charged.stream()
            .map(l -> new Sold(l.id(), l.itemId(), l.amount(), l.giftId() != null))
            .toList(),
        order.discount(),
        wholes(order.id()));
  }

  /** Khách thực trả bao nhiêu cho từng món. */
  List<PaidItem> paidItems(SalesOrder order, List<OrderLine> charged) {
    return byItem(charged, paid(order, charged));
  }

  /** Như {@link #paidItems}, chỉ phần khách còn giữ. {@code back}: đã trả bao nhiêu mỗi dòng. */
  List<PaidItem> keptItems(SalesOrder order, List<OrderLine> charged, Map<UUID, Integer> back) {
    var left = new HashMap<>(paid(order, charged));
    for (var line : charged) {
      int returned = back.getOrDefault(line.id(), 0);
      if (returned > 0) {
        left.computeIfPresent(
            line.id(), (_, paid) -> paid - PaidShares.part(paid, returned, line.quantity()));
      }
    }
    return byItem(charged, left);
  }

  private static List<PaidItem> byItem(List<OrderLine> lines, Map<UUID, Long> paidByLine) {
    var items = new LinkedHashMap<UUID, PaidItem>();
    for (var line : lines) {
      long paid = paidByLine.getOrDefault(line.id(), 0L);
      if (paid > 0) {
        items.merge(
            line.itemId(),
            new PaidItem(line.itemId(), line.name(), paid),
            (a, b) -> new PaidItem(a.itemId(), a.name(), a.paid() + b.paid()));
      }
    }
    return List.copyOf(items.values());
  }

  /**
   * Khách thực trả bao nhiêu cho từng dòng. Voucher theo món chỉ chia cho các món đó, nếu không thì
   * trả lại món giảm sâu sẽ được hoàn quá số đã trả (docs/specs/CRM-5).
   */
  static Map<UUID, Long> paid(List<Sold> lines, long discount, List<OrderDiscount> wholes) {
    var charges =
        lines.stream().map(l -> new PaidShares.Charge(l.lineId(), l.amount(), l.gift())).toList();
    var narrow = wholes.stream().filter(d -> d.itemIds() != null).findFirst().orElse(null);
    if (narrow == null) {
      return PaidShares.of(charges, discount);
    }
    var charged = lines.stream().filter(l -> !l.gift()).toList();
    var covered = charged.stream().filter(l -> narrow.covers(l.itemId())).toList();
    long off =
        narrow.off(
            charged.stream().mapToLong(Sold::amount).sum(),
            covered.stream().mapToLong(Sold::amount).sum());
    return PaidShares.of(
        charges, discount, covered.stream().map(Sold::lineId).collect(Collectors.toSet()), off);
  }

  /** Gọi mỗi khi món hoặc khoản giảm vừa đổi, lúc đang giữ khóa đơn. Trả tổng mới. */
  long reprice(SalesOrder order) {
    var charges = charges(order.id());
    return order.reprice(
        charges.gross(),
        charges.discount(wholes(order.id())),
        order.surcharge() > 0 && used(order));
  }

  /** Bill hết món nhưng bill khác của bàn còn món, hoặc đã tính giờ, thì bàn vẫn đã được dùng. */
  boolean used(SalesOrder order) {
    var group = orders.findCountedGroups(List.of(order.groupId()));
    return group.stream().anyMatch(o -> o.timeCharge() > 0)
        || !chargesOf(group.stream().map(SalesOrder::id).toList()).isEmpty();
  }
}

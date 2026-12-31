package vn.omnistock.promotion.internal;

import static java.util.Objects.requireNonNull;

import java.math.BigInteger;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.CustomerErased;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BenefitReleased;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.OrderClosed;
import vn.omnistock.ordering.OrderRefunded;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.PaidItem;
import vn.omnistock.promotion.PointsEarnedOften;
import vn.omnistock.promotion.internal.PointEntry.PointKind;
import vn.omnistock.promotion.internal.PointEntry.Source;
import vn.omnistock.promotion.internal.PointEntryRepository.Totals;
import vn.omnistock.promotion.internal.PromotionViews.FormulaResult;
import vn.omnistock.promotion.internal.PromotionViews.MemberLedger;
import vn.omnistock.promotion.internal.PromotionViews.PointEntryView;
import vn.omnistock.promotion.internal.PromotionViews.Standing;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Nơi duy nhất ghi sổ điểm. Quy tắc: docs/specs/CRM-2, CRM-6.
 *
 * <p>Dùng và chỉnh tay thì khóa khách. Tích, thu lại, trả lại chỉ thêm dòng khi nơi gọi đang giữ
 * khóa đơn, và không khóa khách: lúc đó có thể đã giữ khóa nhật ký.
 */
@Service
@RequiredArgsConstructor
class PointBook {
  private static final Role[] MANAGERS = {Role.OWNER, Role.MANAGER};

  private final PointEntryRepository entries;
  private final PointEntryLineRepository entryLines;
  private final LoyaltyRulebook rulebook;
  private final BillMemberRepository members;
  private final Customers customers;
  private final Orders orders;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;
  private final Settings settings;

  Standing standing(UUID customerId, LoyaltyRules rules) {
    var totals = totals(customerId);
    long spent = spentLately(customerId);
    var tier = rules.tierOf(spent);
    int next = rules.tiers().indexOf(tier) + 1;
    long points = usable(totals);
    return new Standing(
        points,
        Math.clamp(
            totals.expiring() - Math.max(totals.taken(), totals.expired()), 0, Math.max(0, points)),
        spent,
        tier,
        next < rules.tiers().size() ? rules.tiers().get(next) : null);
  }

  /** Tiền mua dùng để xếp hạng. */
  private long spentLately(UUID customerId) {
    int days = settings.ofShop().count(Setting.TIER_WINDOW);
    return entries.spentSince(customerId, today().minusDays(days));
  }

  private Totals totals(UUID customerId) {
    return entries.totals(
        customerId, today(), today().plusDays(settings.ofShop().count(Setting.POINTS_SOON)));
  }

  /** Điểm hết hạn trước được trừ trước, nên phần mất chỉ là phần chưa kịp dùng. */
  private static long lapsed(Totals totals) {
    return Math.max(0, totals.expired() - totals.taken());
  }

  private static long usable(Totals totals) {
    return totals.balance() - lapsed(totals);
  }

  /** {@code before}: mã dòng cũ nhất đã hiện; trống là từ dòng mới nhất. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public MemberLedger ledger(CurrentUser user, UUID customerId, @Nullable Long before, int size) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var _ = customers.find(customerId).orElseThrow(BusinessException::notFound);
    var rules = rulebook.rules();
    long from = before == null ? Long.MAX_VALUE : before;
    var latest =
        entries.findAllByCustomerIdAndIdLessThanOrderByIdDesc(customerId, from, Limit.of(size));
    var names = staff.displayNames(latest.stream().map(PointEntry::actorId).distinct().toList());
    var labels =
        orders.labels(
            latest.stream().map(PointEntry::orderId).filter(Objects::nonNull).distinct().toList());
    var storeNames = stores.names();
    return new MemberLedger(
        rules.enabled(),
        standing(customerId, rules),
        latest.stream()
            .map(e ->
                new PointEntryView(
                    requireNonNull(e.id()),
                    e.kind(),
                    e.points(),
                    e.expiresOn(),
                    e.orderId(),
                    e.orderId() == null ? null : labels.get(e.orderId()),
                    e.storeId() == null ? null : storeNames.get(e.storeId()),
                    e.note(),
                    names.getOrDefault(e.actorId(), ""),
                    e.explained(),
                    e.at()))
            .toList());
  }

  /** Vì sao một bill được chừng ấy điểm, theo công thức đã chụp lúc đóng. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public FormulaResult explain(CurrentUser user, UUID customerId, long entryId) {
    user.require(MANAGERS);
    user.requireRight(Right.CUSTOMERS);
    var entry =
        entries
            .findById(entryId)
            .filter(e -> e.customerId().equals(customerId) && e.explained())
            .orElseThrow(BusinessException::notFound);
    stores.requireAccess(user, requireNonNull(entry.storeId()));
    var lines = snapshot(entry).stream().map(PointEntryLine::line).toList();
    long minBill = requireNonNull(entry.minBill());
    return LoyaltyRulebook.view(
        lines, PointFormula.result(lines, minBill, entry.maxPoints()), minBill);
  }

  private List<PointEntryLine> snapshot(PointEntry earned) {
    return entryLines.findAllByEntryIdOrderByPosition(requireNonNull(earned.id()));
  }

  /** Điểm từ thẻ giấy cũ, tặng, sửa sai. */
  @Transactional
  public void adjust(CurrentUser user, UUID customerId, UUID id, long points, String note) {
    user.require(Role.OWNER);
    var _ = customers.lock(customerId).orElseThrow(BusinessException::notFound);
    var sent = entries.findBySourceIdAndKind(id, PointKind.ADJUSTED);
    if (sent.isPresent()) {
      if (sent.get().sameAs(customerId, points, note)) {
        return;
      }
      throw BusinessException.conflict("ENTRY_REUSED", "Khoản này đã ghi với nội dung khác");
    }
    if (points < 0 && lapse(user.userId(), customerId) + points < 0) {
      throw BusinessException.conflict("NOT_ENOUGH_POINTS", "Khách không có đủ số điểm này");
    }
    entries.saveAndFlush(
        new PointEntry(
            customerId,
            PointKind.ADJUSTED,
            points,
            new Source(id, null, null, note),
            rulebook.rules().months(),
            user.userId()));
    audit.record(
        user.userId(),
        "POINTS_ADJUSTED",
        Map.of("customerId", customerId, "sourceId", id, "points", points));
  }

  /** Bill đang giữ điểm của khách, kể cả khi còn chờ duyệt. */
  boolean inUse(UUID orderId) {
    var written = entries.findAllByOrderIdOrderByIdAsc(orderId);
    return sum(written, PointKind.USED, PointKind.GIVEN_BACK, false) != 0;
  }

  boolean used(UUID id) {
    return entries.findBySourceIdAndKind(id, PointKind.USED).isPresent();
  }

  /** Nơi gọi đã khóa đơn rồi tới khách. */
  void requireEnough(UUID customerId, long points) {
    long usable = usable(totals(customerId));
    if (points > usable) {
      throw BusinessException.conflict(
          "NOT_ENOUGH_POINTS", "Khách chỉ còn %,d điểm".formatted(Math.max(0, usable)));
    }
  }

  void use(CurrentUser user, UUID customerId, long points, Source source) {
    lapse(user.userId(), customerId);
    entries.saveAndFlush(
        new PointEntry(customerId, PointKind.USED, -points, source, 0, user.userId()));
  }

  /** Ghi dòng hết hạn cho phần đã quá hạn; trả số còn dùng được. Nơi gọi đang khóa khách. */
  private long lapse(UUID actorId, UUID customerId) {
    var totals = totals(customerId);
    long lapsed = lapsed(totals);
    if (lapsed > 0) {
      entries.saveAndFlush(
          new PointEntry(
              customerId,
              PointKind.EXPIRED,
              -lapsed,
              new Source(UUID.randomUUID(), null, null, null),
              0,
              actorId));
    }
    return usable(totals);
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(OrderClosed event) {
    for (var benefit : event.benefits()) {
      giveBack(benefit.id(), benefit.value(), event.closedBy());
    }
    var member = members.findById(event.orderId()).orElse(null);
    var rules = rulebook.rules();
    if (!event.completed()
        || event.net() <= 0
        || !rules.enabled()
        || member == null
        || member.customerId() == null
        || customers.find(member.customerId()).isEmpty()) {
      return;
    }
    var customerId = member.customerId();
    var tier = rules.tierOf(spentLately(customerId));
    var lines = rulebook.lines(rules, tier, event.storeId(), FormulaClock.now(), event.items());
    var limits = rules.limits();
    var result = PointFormula.result(lines, limits.minBill(), limits.maxPoints());
    var earned =
        entries.saveAndFlush(
            PointEntry.earned(
                customerId,
                result,
                limits,
                new Source(event.orderId(), event.storeId(), event.orderId(), null),
                rules.months(),
                event.closedBy()));
    long entryId = requireNonNull(earned.id());
    entryLines.saveAllAndFlush(
        IntStream.range(0, lines.size())
            .mapToObj(i -> new PointEntryLine(entryId, i, lines.get(i)))
            .toList());
    var today = entries.earnedOn(customerId, event.storeId(), today());
    if (today.bills() >= settings.at(event.storeId()).count(Setting.ALERT_POINTS_OFTEN_BILLS)) {
      // Dòng nhật ký giữ khóa của cả cửa hàng, nên hai bill cùng lúc không tạo hai cảnh báo.
      audit.record(
          event.closedBy(),
          "POINTS_EARNED_OFTEN",
          Map.of("customerId", customerId, "storeId", event.storeId(), "bills", today.bills()));
      publisher.publishEvent(
          new PointsEarnedOften(
              event.storeId(),
              customerId,
              Math.toIntExact(today.bills()),
              today.spent(),
              entries.attachersOn(customerId, event.storeId(), today())));
    }
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(BenefitReleased event) {
    giveBack(event.id(), 0, event.by());
  }

  /** Bill chỉ giảm {@code kept} đồng cho lần dùng điểm này; phần còn lại về với khách. */
  private void giveBack(UUID useId, long kept, UUID actorId) {
    entries
        .findBySourceIdAndKind(useId, PointKind.USED)
        .filter(used -> -used.points() > kept)
        .ifPresent(used ->
            entries.saveAndFlush(
                new PointEntry(
                    used.customerId(),
                    PointKind.GIVEN_BACK,
                    -used.points() - kept,
                    new Source(useId, used.storeId(), used.orderId(), null),
                    0,
                    actorId)));
  }

  /** Điểm và tiền mua đáng còn lại sau mọi lần trả hàng, hoàn tiền. */
  private record Left(long points, long spent) {}

  /**
   * Tính lại phần khách còn giữ bằng công thức đã chụp, rồi bớt theo tỷ lệ phần hoàn tiền không kèm
   * hàng. Bill cũ chưa có phần chụp thì chỉ theo tỷ lệ tiền.
   */
  private Left left(PointEntry earned, OrderRefunded event) {
    if (!earned.explained()) {
      long spent = share(earned.spent(), event.total() - event.refunded(), event.total());
      return new Left(PointEntry.points(spent, requireNonNull(earned.percent())), spent);
    }
    var kept = event.kept().stream().collect(Collectors.toMap(PaidItem::itemId, PaidItem::paid));
    var lines =
        snapshot(earned).stream().map(l -> l.line(kept.getOrDefault(l.itemId(), 0L))).toList();
    var result = PointFormula.result(lines, requireNonNull(earned.minBill()), earned.maxPoints());
    long unrefunded = event.total() - event.refundedAlone();
    return new Left(
        share(result.points(), unrefunded, event.total()),
        share(result.spent(), unrefunded, event.total()));
  }

  /**
   * Thu lại điểm của hàng đã trả, trả lại điểm đã dùng theo tỷ lệ hàng; tính trên tổng cộng dồn.
   */
  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(OrderRefunded event) {
    var written = entries.findAllByOrderIdOrderByIdAsc(event.orderId());
    var source = new Source(event.sourceId(), event.storeId(), event.orderId(), null);
    var earned =
        written.stream().filter(e -> e.kind() == PointKind.EARNED).findFirst().orElse(null);
    if (earned != null && event.total() > 0) {
      var left = left(earned, event);
      long spentNow = sum(written, PointKind.EARNED, PointKind.TAKEN_BACK, true);
      long pointsNow = sum(written, PointKind.EARNED, PointKind.TAKEN_BACK, false);
      if (left.spent() < spentNow || left.points() < pointsNow) {
        entries.saveAndFlush(
            PointEntry.takenBack(
                earned.customerId(),
                Math.min(0, left.points() - pointsNow),
                Math.min(0, left.spent() - spentNow),
                source,
                event.approvedBy()));
      }
    }
    var used = written.stream().filter(e -> e.kind() == PointKind.USED).toList();
    if (used.isEmpty() || event.goods() == 0) {
      return;
    }
    // Số bill đã giảm thật: trừ phần trả lại trước và lúc đóng bill, không trừ phần do trả hàng.
    var useIds = used.stream().map(PointEntry::sourceId).toList();
    long kept = -sum(used, PointKind.USED, PointKind.USED, false);
    long byReturns = 0;
    for (var e : written) {
      if (e.kind() == PointKind.GIVEN_BACK) {
        if (useIds.contains(e.sourceId())) {
          kept -= e.points();
        } else {
          byReturns += e.points();
        }
      }
    }
    long back = share(kept, event.goodsBack(), event.goods()) - byReturns;
    if (back > 0) {
      entries.saveAndFlush(
          new PointEntry(
              used.getLast().customerId(),
              PointKind.GIVEN_BACK,
              back,
              source,
              0,
              event.approvedBy()));
    }
  }

  @EventListener
  @Transactional(propagation = Propagation.MANDATORY)
  public void on(CustomerErased event) {
    long left = totals(event.customerId()).balance();
    if (left != 0) {
      entries.saveAndFlush(
          new PointEntry(
              event.customerId(),
              PointKind.ADJUSTED,
              -left,
              new Source(UUID.randomUUID(), null, null, "Xóa thông tin khách"),
              rulebook.rules().months(),
              event.by()));
    }
  }

  /** Đã tích từ bill này, trừ phần bị thu lại. */
  long earnedFrom(UUID orderId) {
    return sum(
        entries.findAllByOrderIdOrderByIdAsc(orderId),
        PointKind.EARNED,
        PointKind.TAKEN_BACK,
        false);
  }

  private static long sum(List<PointEntry> entries, PointKind a, PointKind b, boolean spent) {
    return entries.stream()
        .filter(e -> e.kind() == a || e.kind() == b)
        .mapToLong(e -> spent ? e.spent() : e.points())
        .sum();
  }

  private static long share(long whole, long part, long parts) {
    return BigInteger.valueOf(whole)
        .multiply(BigInteger.valueOf(part))
        .divide(BigInteger.valueOf(parts))
        .longValueExact();
  }

  static LocalDate today() {
    return BusinessDay.of(Instant.now());
  }
}

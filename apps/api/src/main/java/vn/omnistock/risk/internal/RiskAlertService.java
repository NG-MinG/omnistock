package vn.omnistock.risk.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.customer.Customers;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.risk.internal.RiskAlert.Outcome;
import vn.omnistock.risk.internal.RiskAlert.Rule;
import vn.omnistock.stock.StockLosses;
import vn.omnistock.stock.StockLosses.Named;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Xem và kết luận cảnh báo; nhận báo tin. Quy tắc: docs/specs/RSK-2. */
@Service
@RequiredArgsConstructor
class RiskAlertService {
  private static final Limit OPEN_SHOWN = Limit.of(200);
  private static final Limit CONCLUDED_SHOWN = Limit.of(50);
  private static final UUID LAST_ID = new UUID(-1, -1);
  private static final int TIPS_PER_DAY = 10;

  private final RiskAlertRepository alerts;
  private final Orders orders;
  private final StockLosses stock;
  private final Customers customers;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  /** Chưa kết luận trước, rồi tới những cái vừa kết luận. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<RiskAlertView> list(CurrentUser user, UUID storeId) {
    requireManager(user, storeId);
    boolean seesAll = user.role() == Role.OWNER;
    return views(
        Stream.concat(
                alerts.open(storeId, seesAll, user.userId(), OPEN_SHOWN).stream(),
                alerts
                    .concluded(
                        storeId, seesAll, user.userId(), Instant.now(), LAST_ID, CONCLUDED_SHOWN)
                    .stream())
            .toList());
  }

  /** Mọi cảnh báo đã kết luận, mới trước. {@code before}: cảnh báo cũ nhất đã hiện. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<RiskAlertView> concluded(
      CurrentUser user, UUID storeId, @Nullable UUID before, int size) {
    requireManager(user, storeId);
    var at = Instant.now();
    var id = LAST_ID;
    if (before != null) {
      var last =
          alerts
              .findById(before)
              .filter(a -> a.storeId().equals(storeId) && canSee(user, a))
              .orElseThrow(BusinessException::notFound);
      at = Optional.ofNullable(last.concludedAt()).orElseThrow(BusinessException::notFound);
      id = before;
    }
    return views(
        alerts.concluded(
            storeId, user.role() == Role.OWNER, user.userId(), at, id, Limit.of(size)));
  }

  private List<RiskAlertView> views(List<RiskAlert> shown) {
    var labels = orders.labels(subjects(shown, Rule::aboutOrder));
    var goods = stock.names(subjects(shown, r -> r == Rule.STOCK_LOSS));
    var guests = customers.names(subjects(shown, Rule::aboutCustomer));
    var names =
        staff.displayNames(
            shown.stream()
                .flatMap(
                    a -> Stream.concat(a.people().stream(), Stream.ofNullable(a.concludedBy())))
                .toList());
    return shown.stream().map(a -> view(a, labels, goods, guests, names)).toList();
  }

  @Transactional
  public void conclude(
      CurrentUser user, UUID storeId, UUID id, Outcome outcome, @Nullable String note) {
    requireManager(user, storeId);
    var alert =
        alerts
            .lock(id, storeId)
            .filter(a -> canSee(user, a))
            .orElseThrow(BusinessException::notFound);
    if (alert.outcome() != null) {
      if (alert.concludedAs(outcome, note)) {
        return;
      }
      throw BusinessException.conflict("ALREADY_CONCLUDED", "Cảnh báo này đã có kết luận");
    }
    alert.conclude(outcome, note, user.userId());
    audit.record(
        user.userId(),
        "RISK_ALERT_CONCLUDED",
        Map.of("alertId", id, "rule", alert.rule(), "outcome", outcome));
  }

  /** Không ghi nhật ký: người đọc nhật ký sẽ biết ai đã báo. */
  @Transactional
  public void tip(CurrentUser user, UUID storeId, UUID id, String message, boolean named) {
    stores.requireAccess(user, storeId);
    var existing = alerts.findById(id);
    if (existing.isPresent()) {
      if (existing.get().sameTip(storeId, user.userId(), message, named)) {
        return;
      }
      throw BusinessException.conflict("TIP_REUSED", "Tin này đã gửi với nội dung khác");
    }
    if (alerts.countTips(user.userId(), Instant.now().minus(Duration.ofDays(1))) >= TIPS_PER_DAY) {
      throw BusinessException.conflict("TOO_MANY_TIPS", "Hôm nay bạn đã gửi đủ 10 tin");
    }
    alerts.saveAndFlush(RiskAlert.tip(storeId, id, user.userId(), message, named));
  }

  /** Quản lý không được thấy báo tin, và không được thấy cảnh báo có mình trong đó. */
  private static boolean canSee(CurrentUser user, RiskAlert alert) {
    return user.role() == Role.OWNER
        || (alert.rule() != Rule.STAFF_TIP && !alert.people().contains(user.userId()));
  }

  private static List<UUID> subjects(List<RiskAlert> alerts, Predicate<Rule> of) {
    return alerts.stream()
        .filter(a -> of.test(a.rule()))
        .map(RiskAlert::subjectId)
        .distinct()
        .toList();
  }

  private static RiskAlertView view(
      RiskAlert a,
      Map<UUID, String> labels,
      Map<UUID, Named> goods,
      Map<UUID, String> guests,
      Map<UUID, String> names) {
    boolean aboutOrder = a.rule().aboutOrder();
    var item = a.rule() == Rule.STOCK_LOSS ? goods.get(a.subjectId()) : null;
    return new RiskAlertView(
        a.id(),
        a.rule(),
        aboutOrder ? a.subjectId() : null,
        aboutOrder ? labels.get(a.subjectId()) : null,
        item == null ? null : new RiskAlertView.StockItem(item.name(), item.unit()),
        a.rule().aboutCustomer() ? guests.get(a.subjectId()) : null,
        a.problem() == null ? null : new RiskAlertView.GuestReport(a.problem(), a.asked()),
        a.named() ? a.people().stream().map(p -> names.getOrDefault(p, "")).toList() : List.of(),
        a.amount(),
        a.hits(),
        a.sample(),
        a.usual(),
        a.message(),
        a.raisedAt(),
        a.outcome() == null
            ? null
            : new RiskAlertView.Conclusion(
                a.outcome(),
                a.note(),
                names.getOrDefault(Objects.requireNonNull(a.concludedBy()), ""),
                Objects.requireNonNull(a.concludedAt())));
  }

  private void requireManager(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.ALERTS);
    stores.requireAccess(user, storeId);
  }
}

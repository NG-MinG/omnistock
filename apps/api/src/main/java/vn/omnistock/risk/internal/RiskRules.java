package vn.omnistock.risk.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.dining.BillDisputed;
import vn.omnistock.dining.ClockStoppedEarly;
import vn.omnistock.ordering.BillReducedAfterPrint;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.GroupPriceOften;
import vn.omnistock.ordering.ItemsCancelledAfterBill;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Orders.CancelRate;
import vn.omnistock.ordering.TicketsShort;
import vn.omnistock.payment.CashShifts;
import vn.omnistock.payment.DepositUsedElsewhere;
import vn.omnistock.payment.RefundedWithoutGoods;
import vn.omnistock.payment.ShiftClosed;
import vn.omnistock.payment.SoldBelowChannelPrice;
import vn.omnistock.promotion.PointsEarnedOften;
import vn.omnistock.risk.internal.RiskAlert.Evidence;
import vn.omnistock.risk.internal.RiskAlert.Rule;
import vn.omnistock.stock.StockLosses;
import vn.omnistock.stock.StockWrittenDown;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

/**
 * Luật R1–R4, R9–R16 (docs/specs/RSK-2, CRM-2, CAT-11, DIN-9, CHN-7). Chạy trong transaction của
 * việc gây ra cảnh báo, sau khi việc đó đã ghi nhật ký. Nhật ký giữ khóa của cả quán tới lúc
 * commit, nên hai việc cùng lúc không tạo trùng cảnh báo.
 */
@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class RiskRules {
  private static final int MIN_PEOPLE = 3;

  private final RiskAlertRepository alerts;
  private final Orders orders;
  private final CashShifts shifts;
  private final StockLosses stock;
  private final Settings settings;

  @EventListener
  public void on(ItemsCancelledAfterBill event) {
    // Chỉ có một người nghĩa là chủ làm một mình; không có ai khác để báo.
    if (event.people().size() > 1
        && reaches(
            event.storeId(),
            Setting.ALERT_CANCEL_AFTER_BILL,
            Setting.ALERT_CANCEL_AFTER_BILL_AMOUNT,
            event.cancelledTotal())) {
      raise(
          event.storeId(),
          Rule.CANCEL_AFTER_BILL,
          event.orderId(),
          Evidence.amount(event.cancelledTotal()),
          event.people());
    }
  }

  @EventListener
  public void on(BillReducedAfterPrint event) {
    if (reaches(
        event.storeId(),
        Setting.ALERT_DISCOUNT_AFTER_BILL,
        Setting.ALERT_DISCOUNT_AFTER_BILL_AMOUNT,
        event.reducedTotal())) {
      raise(
          event.storeId(),
          Rule.DISCOUNT_AFTER_BILL,
          event.orderId(),
          Evidence.amount(event.reducedTotal()),
          event.people());
    }
  }

  @EventListener
  public void on(RefundedWithoutGoods event) {
    if (event.people().size() > 1
        && reaches(
            event.storeId(),
            Setting.ALERT_REFUND_WITHOUT_GOODS,
            Setting.ALERT_REFUND_WITHOUT_GOODS_AMOUNT,
            event.total())) {
      raise(
          event.storeId(),
          Rule.REFUND_WITHOUT_GOODS,
          event.orderId(),
          Evidence.amount(event.total()),
          event.people());
    }
  }

  /** Lời của khách, không có ngưỡng. {@code dining} đã bảo đảm mỗi lượt ngồi báo một lần. */
  @EventListener
  public void on(BillDisputed event) {
    alerts.save(RiskAlert.billReport(event));
  }

  @EventListener
  public void on(PointsEarnedOften event) {
    var rules = settings.at(event.storeId());
    if (rules.on(Setting.ALERT_POINTS_OFTEN)
        && !concludedLately(event.storeId(), Rule.POINTS_OFTEN, event.customerId(), rules)) {
      raise(
          event.storeId(),
          Rule.POINTS_OFTEN,
          event.customerId(),
          new Evidence(event.spent(), event.bills(), event.bills(), 0),
          event.people());
    }
  }

  @EventListener
  public void on(GroupPriceOften event) {
    var rules = settings.at(event.storeId());
    if (rules.on(Setting.ALERT_GROUP_PRICE_OFTEN)
        && !concludedLately(event.storeId(), Rule.GROUP_PRICE_OFTEN, event.customerId(), rules)) {
      raise(
          event.storeId(),
          Rule.GROUP_PRICE_OFTEN,
          event.customerId(),
          new Evidence(event.saved(), event.bills(), event.bills(), 0),
          event.people());
    }
  }

  @EventListener
  public void on(DepositUsedElsewhere event) {
    if (reaches(
        event.storeId(),
        Setting.ALERT_DEPOSIT_ELSEWHERE,
        Setting.ALERT_DEPOSIT_ELSEWHERE_AMOUNT,
        event.total())) {
      raise(
          event.storeId(),
          Rule.DEPOSIT_ELSEWHERE,
          event.orderId(),
          Evidence.amount(event.total()),
          List.of(event.usedBy()));
    }
  }

  @EventListener
  public void on(TicketsShort event) {
    if (reaches(
        event.storeId(),
        Setting.ALERT_TICKETS_SHORT,
        Setting.ALERT_TICKETS_SHORT_AMOUNT,
        event.amount())) {
      raise(
          event.storeId(),
          Rule.TICKETS_SHORT,
          event.orderId(),
          new Evidence(event.amount(), event.missing(), event.mostGuests(), 0),
          event.people());
    }
  }

  /** Một đợt khuyến mại làm cả file cùng rẻ, nên cộng dồn theo lần nhập thay vì báo từng đơn. */
  @EventListener
  public void on(SoldBelowChannelPrice event) {
    var rules = settings.at(event.storeId());
    if (!rules.on(Setting.ALERT_CHANNEL_PRICE_LOW)
        || event.permille() < 10 * rules.count(Setting.ALERT_CHANNEL_PRICE_LOW_PERCENT)) {
      return;
    }
    var before =
        alerts
            .findByStoreIdAndRuleAndSubjectIdAndOutcomeIsNull(
                event.storeId(), Rule.CHANNEL_PRICE_LOW, event.importId())
            .map(a -> new Evidence(a.amount(), a.hits(), a.sample(), a.usual()))
            .orElse(Evidence.NONE);
    raise(
        event.storeId(),
        Rule.CHANNEL_PRICE_LOW,
        event.importId(),
        new Evidence(
            before.amount() + event.below(),
            before.hits() + 1,
            before.hits() + 1,
            Math.max(before.usual(), event.permille())),
        List.of(event.importedBy()));
  }

  @EventListener
  public void on(ClockStoppedEarly event) {
    // Khách bida hay ngồi ăn thêm sau khi dừng giờ, nên phải xét cả tỷ lệ.
    var rules = settings.at(event.storeId());
    if (rules.on(Setting.ALERT_CLOCK_STOPPED)
        && event.early() >= rules.count(Setting.ALERT_CLOCK_STOPPED_COUNT)
        && event.early() * 100L >= rules.amount(Setting.ALERT_CLOCK_STOPPED_PERCENT) * event.stops()
        && !concludedLately(event.storeId(), Rule.CLOCK_STOPPED_EARLY, event.stoppedBy(), rules)) {
      raise(
          event.storeId(),
          Rule.CLOCK_STOPPED_EARLY,
          event.stoppedBy(),
          new Evidence(event.unbilled(), event.early(), event.stops(), 0),
          List.of(event.stoppedBy()));
    }
  }

  @EventListener
  public void on(StockWrittenDown event) {
    var rules = settings.at(event.storeId());
    if (!rules.on(Setting.ALERT_STOCK_LOSS)) {
      return;
    }
    var from =
        BusinessDay.of(Instant.now()).minusDays(rules.count(Setting.ALERT_STOCK_LOSS_DAYS) - 1);
    for (var loss : stock.since(event.storeId(), event.stockItemIds(), from)) {
      int permille = Math.toIntExact(loss.lost() * 1000 / (loss.lost() + loss.sold()));
      // Một người vừa lập vừa duyệt mọi phiếu là chủ quán: họ đã biết.
      if (loss.people().size() > 1
          && loss.portions() >= rules.count(Setting.ALERT_STOCK_LOSS_PORTIONS)
          && permille >= 10 * rules.count(Setting.ALERT_STOCK_LOSS_PERCENT)
          && !concludedLately(event.storeId(), Rule.STOCK_LOSS, loss.stockItemId(), rules)) {
        raise(
            event.storeId(),
            Rule.STOCK_LOSS,
            loss.stockItemId(),
            new Evidence(loss.lost(), 0, 0, permille),
            loss.people());
      }
    }
  }

  @EventListener
  public void on(ShiftClosed event) {
    var rules = settings.at(event.storeId());
    checkShifts(event, rules);
    if (rules.on(Setting.ALERT_CANCEL_RATE)) {
      checkCancelRates(event.storeId(), rules);
    }
  }

  private void checkShifts(ShiftClosed event, Settings.InForce rules) {
    long most = rules.amount(Setting.ALERT_CASH_DIFFERENCE_AMOUNT);
    if (!rules.on(Setting.ALERT_CASH_DIFFERENCE) || Math.abs(event.difference()) < most) {
      return;
    }
    var recent =
        shifts.recentDifferences(
            event.storeId(), event.cashierId(), rules.count(Setting.ALERT_CASH_DIFFERENCE_OF));
    var off = recent.stream().filter(d -> Math.abs(d) >= most).toList();
    if (off.size() >= rules.count(Setting.ALERT_CASH_DIFFERENCE_SHIFTS)) {
      long total = off.stream().mapToLong(Math::abs).sum();
      raise(
          event.storeId(),
          Rule.CASH_DIFFERENCE,
          event.cashierId(),
          new Evidence(total, off.size(), recent.size(), 0),
          List.of(event.cashierId()));
    }
  }

  private void checkCancelRates(UUID storeId, Settings.InForce rules) {
    var from =
        BusinessDay.of(Instant.now()).minusDays(rules.count(Setting.ALERT_CANCEL_RATE_DAYS) - 1);
    int enough = rules.count(Setting.ALERT_CANCEL_RATE_ORDERS);
    var comparable =
        orders.cancelRates(storeId, from).stream().filter(r -> r.orders() >= enough).toList();
    if (comparable.size() < MIN_PEOPLE) {
      return;
    }
    int usual = median(comparable.stream().map(RiskRules::permille).sorted().toList());
    for (var rate : comparable) {
      if (rate.cancelledOrders() >= rules.count(Setting.ALERT_CANCEL_RATE_CANCELLED)
          && permille(rate) >= rules.count(Setting.ALERT_CANCEL_RATE_TIMES) * usual
          && !alerts.existsByStoreIdAndRuleAndSubjectIdAndRaisedAtAfter(
              storeId, Rule.CANCEL_RATE, rate.userId(), quietSince(rules))) {
        raise(
            storeId,
            Rule.CANCEL_RATE,
            rate.userId(),
            new Evidence(
                0, Math.toIntExact(rate.cancelledOrders()), Math.toIntExact(rate.orders()), usual),
            List.of(rate.userId()));
      }
    }
  }

  private boolean concludedLately(UUID storeId, Rule rule, UUID subject, Settings.InForce rules) {
    return alerts.existsByStoreIdAndRuleAndSubjectIdAndConcludedAtAfter(
        storeId, rule, subject, quietSince(rules));
  }

  private static Instant quietSince(Settings.InForce rules) {
    return Instant.now().minus(rules.time(Setting.ALERT_QUIET));
  }

  private boolean reaches(UUID storeId, Setting enabled, Setting threshold, long amount) {
    var rules = settings.at(storeId);
    return rules.on(enabled) && amount >= rules.amount(threshold);
  }

  private void raise(
      UUID storeId, Rule rule, UUID subject, Evidence evidence, List<UUID> involved) {
    var alert =
        alerts
            .findByStoreIdAndRuleAndSubjectIdAndOutcomeIsNull(storeId, rule, subject)
            .orElseGet(() -> new RiskAlert(storeId, rule, subject));
    alert.update(evidence, involved);
    alerts.save(alert);
  }

  private static int permille(CancelRate rate) {
    return Math.toIntExact(rate.cancelledOrders() * 1000 / rate.orders());
  }

  private static int median(List<Integer> sorted) {
    int middle = sorted.size() / 2;
    return sorted.size() % 2 == 1
        ? sorted.get(middle)
        : (sorted.get(middle - 1) + sorted.get(middle)) / 2;
  }
}

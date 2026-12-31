package vn.omnistock.dining.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.TimePricing;
import vn.omnistock.catalog.TimePricing.Rate;
import vn.omnistock.dining.ClockStoppedEarly;
import vn.omnistock.dining.internal.TableClock.ClockView;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;

/** Đồng hồ tính tiền của các bàn. Nơi gọi đang giữ khóa phiên của bàn chính. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class TableClocks {
  /** Mốc giá chụp trước bấy lâu; ngồi quá thì về giá thường. */
  private static final Duration RATES_KNOWN = Duration.ofDays(3);

  /** Khách được báo trước mốc đổi giá trong khoảng này. */
  private static final Duration RATE_TOLD = Duration.ofHours(12);

  record HourlyRate(long now, int minuteStep, @Nullable Rate next) {
    static final HourlyRate NONE = new HourlyRate(0, 1, null);
  }

  private final TableClockRepository clocks;
  private final DiningTableRepository tables;
  private final Orders orders;
  private final TimePricing pricing;
  private final StaffDirectory staff;
  private final AuditLog audit;
  private final ApplicationEventPublisher events;
  private final Settings settings;

  public void start(TableSession session, DiningTable table) {
    if (table.hourlyRate() > 0) {
      var now = Instant.now();
      clocks.saveAndFlush(new TableClock(table, session.id(), now, ratesFrom(now, table)));
    }
  }

  private List<Rate> ratesFrom(Instant now, DiningTable table) {
    return pricing.rates(table.storeId(), table.hourlyRate(), now, now.plus(RATES_KNOWN));
  }

  /** Giá giờ của bàn lúc này và mốc đổi kế tiếp. {@code session} trống: nếu mở bàn bây giờ. */
  public HourlyRate rateOf(DiningTable table, @Nullable TableSession session) {
    if (table.hourlyRate() == 0) {
      return HourlyRate.NONE;
    }
    var now = Instant.now();
    var clock =
        Optional.ofNullable(session)
            .flatMap(s -> clocks.findBySessionIdAndStoppedAtIsNull(s.id()))
            .orElseGet(() -> new TableClock(table, UUID.randomUUID(), now, ratesFrom(now, table)));
    return new HourlyRate(
        clock.rateAt(now),
        clock.minuteStep(),
        clock.nextRate(now).filter(r -> r.at().isBefore(now.plus(RATE_TOLD))).orElse(null));
  }

  /** Cùng giá thì đồng hồ chạy tiếp; khác giá thì chốt đoạn cũ rồi chạy đoạn mới. */
  public void moved(CurrentUser user, TableSession session, DiningTable table, UUID billId) {
    var running = clocks.findBySessionIdAndStoppedAtIsNull(session.id());
    if (running.isPresent() && running.get().sameTerms(table)) {
      running.get().moveTo(table);
      return;
    }
    running.ifPresent(c -> {
      stop(user, session, c, billId, true);
      clocks.flush();
    });
    start(session, table);
  }

  /** Bàn rời nhóm tay không: tiền ở lại bill của nhóm. */
  public void left(CurrentUser user, TableSession session, UUID billId) {
    clocks
        .findBySessionIdAndStoppedAtIsNull(session.id())
        .ifPresent(c -> stop(user, session, c, billId, false));
  }

  /** Trước khi đóng bàn. Chỉ bàn vừa mở nhầm mới được tự dừng. */
  public void requireStopped(CurrentUser user, List<TableSession> closing, UUID billId) {
    Map<UUID, TableSession> byId =
        closing.stream().collect(Collectors.toMap(TableSession::id, Function.identity()));
    for (var clock : clocks.findAllBySessionIdInAndStoppedAtIsNull(byId.keySet())) {
      var session = Objects.requireNonNull(byId.get(clock.sessionId()));
      if (!justOpened(session)) {
        throw BusinessException.conflict(
            "CLOCK_RUNNING", "Bàn còn đang tính giờ, hãy dừng giờ và thu tiền trước");
      }
      stop(user, session, clock, billId, false);
    }
  }

  public void stop(
      CurrentUser user, TableSession session, TableClock clock, UUID billId, boolean moved) {
    var cost = clock.stop(user.userId(), billId, moved, justOpened(session));
    if (cost.amount() > 0) {
      orders.addTime(billId, cost.amount());
    }
    audit.record(
        user.userId(),
        "TABLE_CLOCK_STOPPED",
        Map.of(
            "sessionId", session.id(),
            "clockId", clock.id(),
            "orderId", billId,
            "startedAt", clock.startedAt(),
            "minutes", cost.minutes(),
            "amount", cost.amount()));
  }

  /** Sau khi đóng bàn và ghi nhật ký. Bàn còn mở lâu sau khi dừng giờ thì cộng cho người dừng. */
  public void closed(TableSession session) {
    var last = clocks.findFirstBySessionIdOrderByStartedAtDesc(session.id()).orElse(null);
    if (last == null || last.exact() || session.closedAt() == null) {
      return;
    }
    var rules = settings.at(session.storeId());
    var after = rules.time(Setting.ALERT_CLOCK_STOPPED_AFTER);
    if (!last.stoppedBefore(session.closedAt(), after)) {
      return;
    }
    var by = Objects.requireNonNull(last.stoppedBy());
    if (staff.workingAt(session.storeId()).stream()
        .anyMatch(c -> c.userId().equals(by) && c.role() == Role.OWNER)) {
      return;
    }
    var ended =
        clocks.findEndedBy(
            session.storeId(),
            by,
            Instant.now().minus(rules.time(Setting.ALERT_CLOCK_STOPPED_DAYS)));
    var early = ended.stream().filter(e -> e.clock().stoppedBefore(e.closedAt(), after)).toList();
    long unbilled = early.stream().mapToLong(e -> e.clock().missedUntil(e.closedAt())).sum();
    events.publishEvent(
        new ClockStoppedEarly(session.storeId(), by, early.size(), ended.size(), unbilled));
  }

  /** Mọi đoạn giờ của bàn chính và các bàn đang hoặc đã gộp vào nó, theo thứ tự bắt đầu. */
  public List<ClockView> views(UUID rootId) {
    return views(clocks.findGroup(rootId));
  }

  /** Đồng hồ mới nhất của từng phiên đang mở trong cửa hàng. */
  public Map<UUID, ClockView> latest(UUID storeId) {
    var latest = new HashMap<UUID, ClockView>();
    views(clocks.findAllOpenAt(storeId)).forEach(c -> latest.put(c.sessionId(), c));
    return latest;
  }

  private List<ClockView> views(Collection<TableClock> all) {
    if (all.isEmpty()) {
      return List.of();
    }
    Map<UUID, String> names =
        tables.findAllById(all.stream().map(TableClock::tableId).distinct().toList()).stream()
            .collect(Collectors.toMap(DiningTable::id, DiningTable::name));
    var last = new HashMap<UUID, UUID>();
    all.forEach(c -> last.put(c.sessionId(), c.id()));
    return all.stream()
        .map(c ->
            c.view(
                names.getOrDefault(c.tableId(), ""),
                !c.running() && !c.exact() && c.id().equals(last.get(c.sessionId()))))
        .toList();
  }

  private boolean justOpened(TableSession session) {
    var free = settings.at(session.storeId()).time(Setting.CLOCK_FREE);
    return session.openedAt().plus(free).isAfter(Instant.now());
  }
}

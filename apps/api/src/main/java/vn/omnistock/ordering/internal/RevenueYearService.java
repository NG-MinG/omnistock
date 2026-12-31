package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.internal.RevenueYear.MonthRevenue;
import vn.omnistock.ordering.internal.RevenueYear.RevenueState;
import vn.omnistock.ordering.internal.RevenueYear.StoreRevenue;
import vn.omnistock.ordering.internal.SalesOrderRepository.MonthSales;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Doanh thu cả năm, mọi cửa hàng và kênh. Quy tắc: docs/specs/EIN-5. */
@Service
@RequiredArgsConstructor
class RevenueYearService {
  private final SalesOrderRepository orders;
  private final SalesRefundRepository refunds;
  private final RevenueMarkRepository marks;
  private final StoreDirectory stores;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public RevenueYear read(CurrentUser user, int year) {
    user.require(Role.OWNER);
    requireNearby(year);
    var latest = marks.findFirstByYearLessThanEqualOrderByYearDesc(year).orElse(null);
    var own = latest != null && latest.year() == year ? latest : null;
    var mark = latest == null ? null : latest.mark();
    long soldBefore = own == null ? 0 : own.soldBefore();

    var from = LocalDate.of(year, 1, 1);
    var to = LocalDate.of(year, 12, 31);
    var rows = orders.monthSales(from, to);
    long sales = rows.stream().mapToLong(MonthSales::sales).sum();
    var names = stores.names();
    return new RevenueYear(
        year,
        mark,
        soldBefore,
        own == null ? null : own.version(),
        sales,
        refunds.total(from, to),
        sales + soldBefore,
        RevenueState.of(mark, sales + soldBefore),
        by(rows, MonthSales::month).entrySet().stream()
            .map(e -> new MonthRevenue(e.getKey(), ordersOf(e.getValue()), salesOf(e.getValue())))
            .sorted(Comparator.comparing(MonthRevenue::month))
            .toList(),
        by(rows, MonthSales::storeId).entrySet().stream()
            .map(e ->
                new StoreRevenue(
                    e.getKey(),
                    names.getOrDefault(e.getKey(), ""),
                    ordersOf(e.getValue()),
                    salesOf(e.getValue())))
            .sorted(
                Comparator.comparingLong(StoreRevenue::sales)
                    .reversed()
                    .thenComparing(StoreRevenue::name))
            .toList());
  }

  @Transactional
  public void change(
      CurrentUser user, int year, @Nullable Long mark, long soldBefore, @Nullable Integer version) {
    user.require(Role.OWNER);
    requireNearby(year);
    var saved = marks.findById(year);
    if (saved.isPresent() && saved.get().is(mark, soldBefore)) {
      return;
    }
    if (!Objects.equals(saved.map(RevenueMark::version).orElse(null), version)) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa đổi mức này, hãy tải lại");
    }
    var entity = saved.orElseGet(() -> new RevenueMark(year));
    var details = new LinkedHashMap<String, Object>();
    details.put("year", year);
    details.put("fromMark", String.valueOf(entity.mark()));
    details.put("toMark", String.valueOf(mark));
    details.put("fromSoldBefore", entity.soldBefore());
    details.put("toSoldBefore", soldBefore);
    entity.change(mark, soldBefore);
    marks.saveAndFlush(entity);
    audit.record(user.userId(), "REVENUE_MARK_CHANGED", details);
  }

  private static void requireNearby(int year) {
    if (Math.abs(year - BusinessDay.of(Instant.now()).getYear()) > 1) {
      throw BusinessException.invalid("BAD_YEAR", "Chỉ xem được năm nay, năm trước và năm sau");
    }
  }

  private static <K> Map<K, List<MonthSales>> by(List<MonthSales> rows, Function<MonthSales, K> k) {
    return rows.stream().collect(Collectors.groupingBy(k));
  }

  private static long ordersOf(List<MonthSales> rows) {
    return rows.stream().mapToLong(MonthSales::orders).sum();
  }

  private static long salesOf(List<MonthSales> rows) {
    return rows.stream().mapToLong(MonthSales::sales).sum();
  }
}

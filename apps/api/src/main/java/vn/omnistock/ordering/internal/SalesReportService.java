package vn.omnistock.ordering.internal;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.ItemSales;
import vn.omnistock.ordering.Period;
import vn.omnistock.ordering.internal.SalesOrderRepository.Slice;
import vn.omnistock.ordering.internal.SalesReport.BuffetRow;
import vn.omnistock.ordering.internal.SalesReport.ChannelRow;
import vn.omnistock.ordering.internal.SalesReport.DayRow;
import vn.omnistock.ordering.internal.SalesReport.Guests;
import vn.omnistock.ordering.internal.SalesReport.HourRow;
import vn.omnistock.ordering.internal.SalesReport.KindRow;
import vn.omnistock.ordering.internal.SalesReport.Previous;
import vn.omnistock.ordering.internal.SalesReport.PriceGroupRow;
import vn.omnistock.ordering.internal.SalesReport.StaffRow;
import vn.omnistock.ordering.internal.SalesReport.Totals;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

@Service
@RequiredArgsConstructor
class SalesReportService implements ItemSales {
  private final SalesOrderRepository orders;
  private final OrderLineRepository lines;
  private final SalesRefundRepository salesRefunds;
  private final ServiceWorkService work;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final MenuDirectory menu;

  /** Đơn đã đóng không đổi nữa, nhưng các câu đọc vẫn phải cùng thấy một thời điểm để khớp nhau. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public SalesReport report(CurrentUser user, UUID storeId, Period period) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.REPORTS);
    stores.requireAccess(user, storeId);
    var slices = orders.slices(storeId, period.from(), period.to());
    var all = Sum.of(slices);
    var workers = work.totals(storeId, period);
    long services = workers.stream().mapToLong(ServiceWork.WorkerRow::paid).sum();
    long items = slices.stream().mapToLong(s -> s.gross() - s.discount()).sum();
    var lost = lines.dayTotals(storeId, period.from(), period.to());
    return new SalesReport(
        new Totals(
            all.orders(),
            all.sales(),
            services,
            items - services,
            slices.stream().mapToLong(Slice::discount).sum(),
            slices.stream().mapToLong(Slice::serviceFee).sum(),
            slices.stream().mapToLong(Slice::surcharge).sum(),
            slices.stream().mapToLong(Slice::time).sum(),
            salesRefunds.total(storeId, period.from(), period.to()),
            lost.cancelledItems(),
            lost.cancelledAmount(),
            lost.wastedAmount()),
        previous(storeId, period),
        guests(storeId, period),
        by(slices, Slice::day).entrySet().stream()
            .map(e -> new DayRow(e.getKey(), e.getValue().orders(), e.getValue().sales()))
            .sorted(Comparator.comparing(DayRow::date))
            .toList(),
        by(slices, Slice::hour).entrySet().stream()
            .map(e -> new HourRow(e.getKey(), e.getValue().orders(), e.getValue().sales()))
            .sorted(Comparator.comparing(HourRow::hour))
            .toList(),
        by(slices, Slice::kind).entrySet().stream()
            .map(e -> new KindRow(e.getKey(), e.getValue().orders(), e.getValue().sales()))
            .sorted(Comparator.comparing(KindRow::kind))
            .toList(),
        by(slices, Slice::channel).entrySet().stream()
            .map(e -> new ChannelRow(e.getKey(), e.getValue().orders(), e.getValue().sales()))
            .sorted(Comparator.comparingLong(ChannelRow::sales).reversed())
            .toList(),
        staffRows(slices),
        priceGroupRows(storeId, period),
        workers,
        buffetRows(storeId, period),
        lines.itemsSold(storeId, period.from(), period.to(), true));
  }

  @Override
  @Transactional(readOnly = true)
  public Summary itemSales(UUID storeId, Period period) {
    var slices = orders.slices(storeId, period.from(), period.to());
    return new Summary(
        slices.stream().mapToLong(s -> s.gross() - s.discount()).sum(),
        salesRefunds.total(storeId, period.from(), period.to()),
        lines.itemsSold(storeId, period.from(), period.to(), false).stream()
            .map(i ->
                new Sold(
                    i.itemId(),
                    i.name(),
                    i.quantity(),
                    i.gifts(),
                    i.amount(),
                    i.measured() + i.giftMeasured(),
                    i.measure()))
            .toList(),
        lines.ticketDishes(storeId, period.from(), period.to()).stream()
            .map(d -> new TicketDish(d.itemId(), d.quantity(), d.measured(), d.extras()))
            .toList());
  }

  private List<BuffetRow> buffetRows(UUID storeId, Period period) {
    var sold = lines.buffetsSold(storeId, period.from(), period.to());
    if (sold.isEmpty()) {
      return List.of();
    }
    var names =
        menu.planNames(
            sold.stream().map(OrderLineRepository.BuffetSum::planId).collect(Collectors.toSet()));
    return sold.stream()
        .map(s ->
            new BuffetRow(
                s.planId(),
                names.getOrDefault(s.planId(), ""),
                s.tickets(),
                s.amount(),
                s.dishes()))
        .toList();
  }

  private Guests guests(UUID storeId, Period period) {
    var sum = orders.tableSum(storeId, period.from(), period.to());
    return new Guests(
        sum.tables(),
        sum.counted(),
        orders.guestSum(storeId, period.from(), period.to()),
        sum.sales());
  }

  private Previous previous(UUID storeId, Period period) {
    long days = ChronoUnit.DAYS.between(period.from(), period.to()) + 1;
    var from = period.from().minusDays(days);
    var to = period.to().minusDays(days);
    var now = Instant.now();
    boolean partial = !period.to().isBefore(BusinessDay.of(now));
    // Kỳ đã hết thì mốc này nằm sau mọi đơn của kỳ trước, trừ đơn đóng muộn: đơn đó vẫn phải tính.
    var until = partial ? now.minus(days, ChronoUnit.DAYS) : now;
    var sum = Sum.of(orders.slices(storeId, from, to, until));
    return new Previous(from, to, partial, sum.orders(), sum.sales());
  }

  private List<StaffRow> staffRows(List<Slice> slices) {
    var sums = by(slices, Slice::openedBy);
    var names = staff.displayNames(sums.keySet());
    return sums.entrySet().stream()
        .map(e ->
            new StaffRow(
                e.getKey(),
                names.getOrDefault(e.getKey(), ""),
                e.getValue().orders(),
                e.getValue().sales()))
        .sorted(Comparator.comparingLong(StaffRow::sales).reversed().thenComparing(StaffRow::name))
        .toList();
  }

  private List<PriceGroupRow> priceGroupRows(UUID storeId, Period period) {
    var rows =
        Stream.concat(
                lines.groupSavings(storeId, period.from(), period.to()).stream(),
                lines.groupSavingsBack(storeId, period.from(), period.to()).stream())
            .collect(
                Collectors.toMap(
                    r -> List.of(r.group(), r.openedBy()),
                    Function.identity(),
                    OrderLineRepository.GroupSaving::plus))
            .values();
    var names =
        staff.displayNames(
            rows.stream().map(OrderLineRepository.GroupSaving::openedBy).distinct().toList());
    return rows.stream()
        .map(r ->
            new PriceGroupRow(
                r.group(),
                r.openedBy(),
                names.getOrDefault(r.openedBy(), ""),
                r.orders(),
                r.saved()))
        .sorted(
            Comparator.comparingLong(PriceGroupRow::saved)
                .reversed()
                .thenComparing(PriceGroupRow::group)
                .thenComparing(PriceGroupRow::name))
        .toList();
  }

  private static <K> Map<K, Sum> by(List<Slice> slices, Function<Slice, K> key) {
    return slices.stream().collect(Collectors.toMap(key, Sum::of, Sum::plus));
  }

  private record Sum(long orders, long sales) {
    static Sum of(Slice slice) {
      return new Sum(
          slice.orders(),
          slice.gross() - slice.discount() + slice.serviceFee() + slice.surcharge() + slice.time());
    }

    static Sum of(List<Slice> slices) {
      return slices.stream().map(Sum::of).reduce(new Sum(0, 0), Sum::plus);
    }

    Sum plus(Sum other) {
      return new Sum(orders + other.orders, sales + other.sales);
    }
  }
}

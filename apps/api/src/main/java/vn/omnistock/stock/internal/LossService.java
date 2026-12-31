package vn.omnistock.stock.internal;

import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.ordering.Period;
import vn.omnistock.stock.internal.LossViews.LossAmount;
import vn.omnistock.stock.internal.LossViews.LostItem;
import vn.omnistock.stock.internal.LossViews.PersonLoss;
import vn.omnistock.stock.internal.LossViews.Standout;
import vn.omnistock.stock.internal.LossViews.StandoutReason;
import vn.omnistock.stock.internal.LossViews.StockLossReport;
import vn.omnistock.stock.internal.StockEntryRepository.DeclaredLoss;
import vn.omnistock.stock.internal.StockEntryRepository.Slips;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Cộng hao hụt theo người lập phiếu. Quy tắc và ngưỡng: docs/specs/INV-6. */
@Service
@RequiredArgsConstructor
class LossService {
  private static final int MIN_OTHERS = 2;

  private final StockEntryRepository entries;
  private final StockItemRepository items;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final Settings settings;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public StockLossReport report(CurrentUser user, UUID storeId, Period period) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.REPORTS);
    stores.requireAccess(user, storeId);
    var rules = settings.at(storeId);
    var declared = entries.declaredLosses(storeId, period.from(), period.to());
    var byPerson = declared.stream().collect(Collectors.groupingBy(DeclaredLoss::userId));
    long days = ChronoUnit.DAYS.between(period.from(), period.to()) + 1;
    var before =
        entries
            .declaredLosses(storeId, period.from().minusDays(days), period.to().minusDays(days))
            .stream()
            .collect(Collectors.groupingBy(DeclaredLoss::userId));
    var slips =
        entries.slips(storeId, period.from(), period.to()).stream()
            .collect(Collectors.toMap(Slips::userId, Function.identity()));
    var itemById =
        items
            .findAllById(declared.stream().map(DeclaredLoss::stockItemId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    var names = staff.displayNames(byPerson.keySet());
    var amounts =
        byPerson.entrySet().stream()
            .collect(Collectors.toMap(Map.Entry::getKey, e -> amount(e.getValue())));
    var people =
        byPerson.entrySet().stream()
            .map(e -> {
              var id = e.getKey();
              var mine = Objects.requireNonNull(slips.get(id));
              var cost = Objects.requireNonNull(amounts.get(id));
              var earlier = amount(before.getOrDefault(id, List.of()));
              return new PersonLoss(
                  id,
                  names.getOrDefault(id, ""),
                  mine.count(),
                  mine.withoutPhoto(),
                  cost,
                  earlier,
                  id.equals(user.userId())
                      ? null
                      : standout(mine.count(), cost, othersThan(id, amounts), earlier, rules),
                  lostItems(e.getValue(), itemById));
            })
            .sorted(
                Comparator.comparingLong((PersonLoss p) -> -known(p.cost()))
                    .thenComparing(p -> -p.slips())
                    .thenComparing(PersonLoss::userId))
            .toList();
    return new StockLossReport(
        amount(declared),
        amount(entries.shortages(storeId, period.from(), period.to())),
        amount(entries.lossesWithoutDocument(storeId, period.from(), period.to())),
        people);
  }

  private static List<Long> othersThan(UUID person, Map<UUID, LossAmount> amounts) {
    return amounts.entrySet().stream()
        .filter(e -> !e.getKey().equals(person))
        .map(e -> known(e.getValue()))
        .filter(a -> a > 0)
        .sorted()
        .toList();
  }

  /**
   * @param others tiền của những người khác có khai, tăng dần
   */
  static @Nullable Standout standout(
      long slips, LossAmount cost, List<Long> others, LossAmount before, Settings.InForce rules) {
    int times = rules.count(Setting.LOSS_TIMES);
    long amount = known(cost);
    if (slips < rules.count(Setting.LOSS_SLIPS) || amount < rules.amount(Setting.LOSS_AMOUNT)) {
      return null;
    }
    if (others.size() >= MIN_OTHERS) {
      long usual = median(others);
      if (amount / usual >= times) {
        return new Standout(StandoutReason.ABOVE_OTHERS, usual, amount / usual);
      }
    }
    long earlier = known(before);
    // Kỳ trước còn hàng chưa biết giá thì số đó thấp hơn thật, so vào sẽ báo nhầm.
    return earlier > 0 && !before.unpriced() && amount / earlier >= times
        ? new Standout(StandoutReason.ABOVE_BEFORE, earlier, amount / earlier)
        : null;
  }

  private static long median(List<Long> sorted) {
    int middle = sorted.size() / 2;
    return sorted.size() % 2 == 1
        ? sorted.get(middle)
        : Math.ceilDiv(sorted.get(middle - 1) + sorted.get(middle), 2);
  }

  private static List<LostItem> lostItems(
      List<DeclaredLoss> losses, Map<UUID, StockItem> itemById) {
    return losses.stream()
        .map(l -> {
          var item = Objects.requireNonNull(itemById.get(l.stockItemId()));
          return new LostItem(
              item.id(),
              item.name(),
              item.unit(),
              item.photoId(),
              l.quantity(),
              amount(List.of(l)));
        })
        .sorted(
            Comparator.comparingLong((LostItem i) -> -known(i.cost()))
                .thenComparing(LostItem::name, String.CASE_INSENSITIVE_ORDER))
        .toList();
  }

  private static long known(LossAmount cost) {
    return cost.amount() == null ? 0 : cost.amount();
  }

  private static LossAmount amount(Collection<? extends StockEntryRepository.Costed> losses) {
    if (losses.isEmpty()) {
      return LossAmount.NONE;
    }
    var priced =
        losses.stream().map(StockEntryRepository.Costed::cost).filter(Objects::nonNull).toList();
    return new LossAmount(
        priced.isEmpty()
            ? null
            : MarginService.toVnd(priced.stream().mapToLong(Long::longValue).sum(), 1),
        losses.stream().anyMatch(l -> l.unpriced() > 0));
  }
}

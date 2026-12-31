package vn.omnistock.ordering.internal;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.ordering.internal.DiscountPolicy.Limits;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.CurrentUser;

@Component
@RequiredArgsConstructor
class OrderingConfigParts implements ConfigParts {
  private final DiscountService discounts;

  @Override
  public List<ConfigPart<?>> all() {
    return List.of(new LimitsPart(discounts));
  }

  private record LimitsPart(DiscountService discounts) implements ConfigPart<Limits> {
    @Override
    public ConfigKey key() {
      return ConfigKey.DISCOUNT_LIMITS;
    }

    @Override
    public Class<Limits> type() {
      return Limits.class;
    }

    @Override
    public Limits read(@Nullable UUID storeId) {
      return discounts.limits(Objects.requireNonNull(storeId));
    }

    @Override
    public List<ConfigLine> lines(Limits from, Limits to) {
      return Stream.concat(
              ConfigLine.of("CASHIER_PERCENT", from.cashierPercent(), to.cashierPercent()),
              ConfigLine.of("MANAGER_PERCENT", from.managerPercent(), to.managerPercent()))
          .toList();
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Limits wanted) {
      discounts.changePolicy(user, Objects.requireNonNull(storeId), wanted);
    }
  }
}

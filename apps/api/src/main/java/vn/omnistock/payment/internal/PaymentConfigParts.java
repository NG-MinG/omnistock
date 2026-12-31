package vn.omnistock.payment.internal;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.payment.internal.CashRoundingService.Unit;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.CurrentUser;

@Component
@RequiredArgsConstructor
class PaymentConfigParts implements ConfigParts {
  private final CashRoundingRepository roundings;
  private final CashRoundingService service;

  @Override
  public List<ConfigPart<?>> all() {
    return List.of(new RoundingPart(roundings, service));
  }

  private record RoundingPart(CashRoundingRepository roundings, CashRoundingService service)
      implements ConfigPart<Unit> {
    @Override
    public ConfigKey key() {
      return ConfigKey.CASH_ROUNDING;
    }

    @Override
    public Class<Unit> type() {
      return Unit.class;
    }

    @Override
    public Unit read(@Nullable UUID storeId) {
      return new Unit(roundings.unit(Objects.requireNonNull(storeId)));
    }

    @Override
    public List<ConfigLine> lines(Unit from, Unit to) {
      return ConfigLine.of("UNIT", from.unit(), to.unit()).toList();
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Unit wanted) {
      service.change(user, Objects.requireNonNull(storeId), wanted.unit());
    }
  }
}

package vn.omnistock.stock.internal;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.Shortages;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
class StockShortages implements Shortages {
  private final RecipeRepository recipes;
  private final Settings settings;

  @Override
  public Set<UUID> at(UUID storeId) {
    return settings.at(storeId).on(Setting.SOLD_OUT_BY_STOCK)
        ? recipes.lackingAt(storeId, Instant.now())
        : Set.of();
  }
}

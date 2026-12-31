package vn.omnistock.promotion.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.REST)
class LoyaltyTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(
        Table.of("loyalty_program"),
        Table.of("loyalty_rate"),
        Table.of("loyalty_boost"),
        Table.of("loyalty_boost_store"));
  }
}

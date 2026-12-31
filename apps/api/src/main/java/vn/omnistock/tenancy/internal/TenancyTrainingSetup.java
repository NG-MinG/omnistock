package vn.omnistock.tenancy.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.FIRST)
class TenancyTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(
        Table.of("store"),
        Table.of("shop_role"),
        Table.of("membership", "photo_id", "phone", "note"),
        Table.of("membership_store"),
        Table.of("setting_value"),
        Table.of("shop_reason"));
  }
}

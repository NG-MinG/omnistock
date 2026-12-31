package vn.omnistock.dining.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.REST)
class DiningTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(Table.of("dining_table", "qr_secret"));
  }
}

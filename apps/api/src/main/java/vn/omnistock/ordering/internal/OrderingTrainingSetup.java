package vn.omnistock.ordering.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.REST)
class OrderingTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(Table.of("discount_policy"), Table.of("service_charge"));
  }
}

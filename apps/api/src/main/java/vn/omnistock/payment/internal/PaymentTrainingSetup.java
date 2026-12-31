package vn.omnistock.payment.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.REST)
class PaymentTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(Table.of("cash_drawer"), Table.of("cash_rounding"), Table.of("courier"));
  }
}

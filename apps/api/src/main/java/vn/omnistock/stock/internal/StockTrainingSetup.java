package vn.omnistock.stock.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.REST)
class StockTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(Table.of("stock_item"), Table.of("stock_recipe"), Table.of("stock_recipe_line"));
  }
}

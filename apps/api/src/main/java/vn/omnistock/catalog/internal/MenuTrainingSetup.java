package vn.omnistock.catalog.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.MENU)
class MenuTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(
        Table.of("menu_category"),
        Table.of("option_group"),
        Table.of("menu_option"),
        Table.of("menu_product"),
        Table.of("menu_item"),
        Table.of("menu_item_option_group"),
        Table.of("menu_barcode"),
        Table.of("menu_item_tier"),
        Table.of("menu_item_part"),
        Table.of("store_item"),
        Table.of("store_option"),
        Table.of("channel_price"),
        Table.of("store_channel_price"),
        Table.of("channel_item"),
        Table.of("price_schedule"),
        Table.of("price_schedule_category"),
        Table.of("buffet_plan"),
        Table.of("buffet_plan_category"),
        Table.of("buffet_ticket"),
        Table.of("price_group"),
        Table.of("price_group_item"));
  }
}

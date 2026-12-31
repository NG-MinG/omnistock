package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí của docs/specs/CAT-12: tiền, kho, báo cáo của món bán theo cân. */
class WeighedIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  UUID cashier;
  UUID manager;
  UUID category;
  UUID pork;

  @BeforeEach
  void openMeatStall() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Thịt\", \"position\": 0, \"active\": true}");
    pork = UUID.randomUUID();
    ok(put(item(pork)), shop.owner(), porkJson(185_000, "", null));
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  /** AC1, AC3. */
  @Test
  void eachWeighingIsPaidAndTakenFromStockByTheGram() throws Exception {
    receive(pork, 10_000, 1_000_000);
    var order = sell(weighed(pork, 1_250), weighed(pork, 333));
    var view = view(order);
    assertThat(JsonPath.<List<Integer>>read(view, "$.lines[*].amount"))
        .containsExactly(231_250, 61_605);
    assertThat(JsonPath.<List<Integer>>read(view, "$.lines[*].quantity")).containsExactly(1, 1);
    assertThat(number(view, "$.lines[0].rate")).isEqualTo(185_000);
    assertThat(number(view, "$.lines[0].measured")).isEqualTo(1_250);
    assertThat(JsonPath.<String>read(view, "$.lines[0].options[0]")).isEqualTo("1,25 kg");
    assertThat(JsonPath.<List<String>>read(stock(), "$[*].unit")).containsExactly("g");
    assertThat(onHand(pork)).isEqualTo(10_000 - 1_583);

    payAndHandOver(order);
    var line = JsonPath.<String>read(view, "$.lines[0].id");
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": 231250,
         "exchange": [{"itemId": "%s", "quantity": 1, "measured": 1000}]}\
        """
            .formatted(line, pork));
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
    assertThat(onHand(pork)).as("trả 1.250, lấy 1.000").isEqualTo(10_000 - 333 - 1_000);
    assertThat(number(view(ticket), "$.total")).isEqualTo(185_000);
  }

  /** AC3: hủy trước khi giao. */
  @Test
  void cancellingPutsTheWholeWeighingBack() throws Exception {
    var order = sell(weighed(pork, 700));
    assertThat(onHand(pork)).isEqualTo(-700);
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
    assertThat(onHand(pork)).isZero();
    assertThat(number(view(order), "$.total")).isZero();
  }

  /** AC2, AC5. */
  @Test
  void aWeightIsNeededOnceAndOnlyWhereItBelongs() throws Exception {
    var tea = addItem("Trà", 5_000);
    for (var bad :
        List.of(
            line(pork, 1, null), line(tea, 1, 500), line(pork, 1, null) + "," + line(tea, 1, 1))) {
      assertThat(refusal(put(inStore("/takeaways/" + UUID.randomUUID())), cashier, lines(bad)))
          .as(bad)
          .isEqualTo("409 ITEMS_UNAVAILABLE");
    }
    for (var bad : List.of(line(pork, 2, 500), line(pork, 1, 0), line(pork, 1, 1_000_001))) {
      assertThat(status(put(sale(UUID.randomUUID())), cashier, lines(bad))).as(bad).isEqualTo(400);
    }
    assertThat(inTenant(shop.id(), () -> count("order_line"))).isZero();

    var order = UUID.randomUUID();
    ok(put(sale(order)), cashier, lines(weighed(pork, 500)));
    ok(put(sale(order)), cashier, lines(weighed(pork, 500)));
    assertThat(status(put(sale(order)), cashier, lines(weighed(pork, 501)))).isEqualTo(409);
    assertThat(inTenant(shop.id(), () -> count("order_line"))).isEqualTo(1);
    assertThat(onHand(pork)).isEqualTo(-500);
  }

  /** AC4, AC7. */
  @Test
  void aWeighedDishScalesItsRecipeButNotItsOptions() throws Exception {
    var crabMeat = UUID.randomUUID();
    var sauce = UUID.randomUUID();
    for (var stocked : List.of(crabMeat, sauce)) {
      ok(
          put("/api/v1/stock-items/" + stocked),
          shop.owner(),
          "{\"name\": \"%s\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}"
              .formatted(stocked.equals(sauce) ? "Sốt" : "Cua sống"));
    }
    var group = UUID.randomUUID();
    var withSauce = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Kèm", "minSelect": 0, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Thêm sốt", "price": 20000}]}\
        """
            .formatted(withSauce));
    var crab = UUID.randomUUID();
    ok(
        put(item(crab)),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Cua hấp", "price": 480000, "position": 0, "active": true,
         "optionGroupIds": ["%s"], "measure": "KILOGRAM"}\
        """
            .formatted(category, group));
    recipe(crab, "ITEM", crabMeat, 1_200);
    recipe(withSauce, "OPTION", sauce, 50);
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        cashier,
        """
        {"lines": [{"itemId": "%s", "optionIds": ["%s"], "quantity": 1, "measured": 1500}]}\
        """
            .formatted(crab, withSauce));
    assertThat(number(view(order), "$.total")).isEqualTo(720_000 + 20_000);
    assertThat(onHand(crabMeat)).isEqualTo(-1_800);
    assertThat(onHand(sauce)).isEqualTo(-50);
    var cooking = read(inStore("/kitchen"), member("KITCHEN", shop.store1()));
    assertThat(cooking).contains("1,5 kg", "Thêm sốt").doesNotContain("480000", "720000");
  }

  /** AC6. */
  @Test
  void storeAndChannelPricesArePerKilo() throws Exception {
    ok(put(inStore("/menu/items/" + pork + "/price")), shop.owner(), "{\"price\": 200000}");
    assertThat(number(view(sell(weighed(pork, 500))), "$.total")).isEqualTo(100_000);
    ok(put(item(pork) + "/channel-prices/ZALO"), shop.owner(), "{\"price\": 220000}");
    var order = UUID.randomUUID();
    ok(
        put(sale(order)),
        cashier,
        "{\"channel\": \"ZALO\", \"lines\": [%s]}".formatted(weighed(pork, 500)));
    assertThat(number(view(order), "$.total")).isEqualTo(110_000);
  }

  /** AC8. */
  @Test
  void reportsAddWeightsNotWeighings() throws Exception {
    receive(pork, 10_000, 1_000_000); // 100 đ/g
    payAndHandOver(sell(weighed(pork, 1_250), weighed(pork, 250)));
    var today = BusinessDay.of(Instant.now());
    var range = "?from=" + today + "&to=" + today;
    var sales = read(inStore("/sales-report" + range), manager);
    assertThat(number(sales, "$.items[0].quantity")).isEqualTo(2);
    assertThat(number(sales, "$.items[0].measured")).isEqualTo(1_500);
    assertThat(JsonPath.<String>read(sales, "$.items[0].measure")).isEqualTo("KILOGRAM");
    var margin = read(inStore("/margin-report" + range), manager);
    assertThat(number(margin, "$.items[0].cost")).isEqualTo(150_000);
    assertThat(number(margin, "$.items[0].portionCost")).isEqualTo(100_000);
    assertThat(number(margin, "$.items[0].costNow")).isEqualTo(100_000);
    assertThat(number(margin, "$.items[0].profit")).isEqualTo(277_500 - 150_000);
  }

  /** AC9. */
  @Test
  void waysOfSellingThatDoNotMixAreRefused() throws Exception {
    for (var extra :
        List.of(
            ", \"tiers\": [{\"from\": 10, \"price\": 1000}]",
            ", \"warrantyMonths\": 12",
            ", \"pack\": {\"itemId\": \"" + pork + "\", \"size\": 10}")) {
      assertThat(status(put(item(UUID.randomUUID())), shop.owner(), porkJson(9_000, extra, null)))
          .as(extra)
          .isEqualTo(400);
    }
    var unlike = porkJson(9_000, "", null).replace("\"kg\"", "\"cái\"");
    assertThat(status(put(item(UUID.randomUUID())), shop.owner(), unlike)).isEqualTo(400);
    var plain = porkJson(185_000, "", 0).replace("\"measure\": \"KILOGRAM\", ", "");
    assertThat(refusal(put(item(pork)), shop.owner(), plain)).isEqualTo("409 KIND_LOCKED");
    var tea = addItem("Trà", 5_000);
    var combo =
        """
        {"categoryId": "%s", "name": "Combo", "price": 9000, "position": 0, "active": true,
         "optionGroupIds": [], "parts": [{"itemId": "%s", "quantity": 1},
           {"itemId": "%s", "quantity": 1}]}\
        """
            .formatted(category, pork, tea);
    assertThat(refusal(put(item(UUID.randomUUID())), shop.owner(), combo))
        .isEqualTo("409 NOT_COMBO_PART");
  }

  private String porkJson(long price, String extra, Integer version) {
    return """
    {"categoryId": "%s", "name": "Thịt ba chỉ", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [], "measure": "KILOGRAM", "version": %s,
     "goods": {"unit": "kg", "barcodes": []%s}}\
    """
        .formatted(category, price, version, extra);
  }

  private static String weighed(UUID item, int measured) {
    return line(item, 1, measured);
  }

  private static String line(UUID item, int quantity, Integer measured) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d, \"measured\": %s}"
        .formatted(item, quantity, measured);
  }

  private static String lines(String... lines) {
    return "{\"lines\": [" + String.join(",", lines) + "]}";
  }

  private UUID sell(String... lines) throws Exception {
    var order = UUID.randomUUID();
    ok(put(sale(order)), cashier, lines(lines));
    return order;
  }

  private void payAndHandOver(UUID order) throws Exception {
    long due = number(view(order), "$.due");
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(sale(order) + "/handed-over"), cashier, null);
  }

  private void recipe(UUID target, String kind, UUID stocked, int quantity) throws Exception {
    ok(
        put("/api/v1/recipes/" + target),
        shop.owner(),
        """
        {"target": "%s", "otherCost": 0,
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(kind, stocked, quantity));
  }

  private void receive(UUID stocked, int quantity, long total) throws Exception {
    var supplier = UUID.randomUUID();
    ok(put("/api/v1/suppliers/" + supplier), shop.owner(), "{\"name\": \"NCC\", \"active\": true}");
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        manager,
        """
        {"kind": "RECEIPT", "supplierId": "%s",
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(supplier, stocked, quantity));
    ok(
        put(inStore("/stock-documents/" + id + "/bills/" + UUID.randomUUID())),
        manager,
        "{\"lines\": [{\"stockItemId\": \"%s\", \"amount\": %d}]}".formatted(stocked, total));
  }

  private String stock() throws Exception {
    return read(inStore("/stock"), manager);
  }

  private long onHand(UUID stocked) throws Exception {
    return JsonPath.<List<Number>>read(stock(), "$[?(@.id=='" + stocked + "')].onHand")
        .getFirst()
        .longValue();
  }

  private String view(UUID order) throws Exception {
    return ok(get(inStore("/orders/" + order)), cashier, null);
  }

  private String sale(UUID order) {
    return inStore("/counter-sales/" + order);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }
}

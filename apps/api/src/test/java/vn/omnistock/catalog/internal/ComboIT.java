package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC7, AC10, AC11 của docs/specs/CAT-6. */
class ComboIT extends ShopIT {
  UUID cashier;
  UUID kitchen;
  UUID category;
  UUID chicken;
  UUID rice;
  UUID coke;
  UUID chips;
  UUID combo;

  @BeforeEach
  void riceAndTwoCokes() throws Exception {
    cashier = member("CASHIER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    category = UUID.randomUUID();
    ok(put(categoryPath()), shop.owner(), categoryJson("null"));
    rice = addItem("Cơm gà", 50_000);
    chicken = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + chicken),
        shop.owner(),
        "{\"name\": \"Gà\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    recipe(rice, 200, 1_000);
    coke = addGoods("Coca");
    chips = addGoods("Bim bim");
    combo = UUID.randomUUID();
    ok(put(item(combo)), shop.owner(), comboJson(null, part(rice, 1), part(coke, 2)));
  }

  @Test
  void aComboSellsAtItsOwnPriceAndTakesEveryPartFromStock() throws Exception {
    var order = sell(combo, 2);
    var bill = read(inStore("/orders/" + order), cashier);
    assertThat(number(bill, "$.total")).isEqualTo(150_000);
    assertThat(onHand(chicken)).isEqualTo(-400);
    assertThat(onHand(coke)).isEqualTo(-4);
    assertThat(details(order)).containsExactly("Cơm gà", "2 × Coca");
    var cooking = read(inStore("/kitchen"), kitchen);
    assertThat(JsonPath.<List<String>>read(cooking, "$[0].options"))
        .containsExactly("Cơm gà", "2 × Coca");
  }

  @Test
  void cancellingGivesBackWhatWasSoldEvenAfterTheComboChanged() throws Exception {
    var order = sell(combo, 2);
    ok(put(item(combo)), shop.owner(), comboJson(0, part(coke, 5)));
    cancel(order, 1);
    assertThat(onHand(chicken)).isEqualTo(-200);
    assertThat(onHand(coke)).isEqualTo(-2);
    var line = activeLine(order);
    ok(put(inStore("/order-lines/" + line + "/status")), kitchen, "{\"status\": \"PREPARING\"}");
    cancel(order, 1);
    assertThat(onHand(coke)).as("đã nấu thì thành hàng hỏng").isEqualTo(-2);
    assertThat(rows("stock_entry where kind = 'WRITTEN_OFF'")).isEqualTo(2);
  }

  @Test
  void aComboRunsOutWithAnyOfItsPartsInThatStoreOnly() throws Exception {
    soldOut(coke, true);
    var menu = read(inStore("/menu"), cashier);
    assertThat(field(menu, combo, "soldOut")).isEqualTo(true);
    assertThat(field(menu, combo, "soldOutPart")).isEqualTo("Coca");
    assertThat(refusal(put(takeaway(UUID.randomUUID())), cashier, lines(combo, 1)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
    var elsewhere = read("/api/v1/stores/" + shop.store2() + "/menu", shop.owner());
    assertThat(field(elsewhere, combo, "soldOut")).isEqualTo(false);

    soldOut(coke, false);
    sell(combo, 1);

    ok(put(item(rice)), shop.owner(), riceJson(0, false));
    assertThat(field(read(inStore("/menu"), cashier), combo, "soldOutPart")).isEqualTo("Cơm gà");
  }

  @Test
  void onlyPlainThingsFitInACombo() throws Exception {
    assertThat(tryCombo(part(combo, 1), part(chips, 1))).isEqualTo("409 NOT_COMBO_PART");
    var self = UUID.randomUUID();
    assertThat(refusal(put(item(self)), shop.owner(), comboJson(null, part(self, 2))))
        .isEqualTo("409 NOT_COMBO_PART");
    var crate = UUID.randomUUID();
    ok(
        put(item(crate)),
        shop.owner(),
        goodsJson("Thùng Coca", "{\"itemId\": \"%s\", \"size\": 24}".formatted(coke)));
    assertThat(tryCombo(part(crate, 1), part(rice, 1))).isEqualTo("409 NOT_COMBO_PART");
    assertThat(tryCombo(part(sizedTea(), 1), part(rice, 1))).isEqualTo("409 NOT_COMBO_PART");
    assertThat(tryCombo(part(UUID.randomUUID(), 2))).isEqualTo("409 NOT_COMBO_PART");
    for (var wrong :
        List.of(
            part(rice, 1),
            part(rice, 0),
            part(rice, 21),
            part(rice, 1) + "," + part(rice, 1),
            "null")) {
      assertThat(tryCombo(wrong)).as(wrong).isEqualTo("400 VALIDATION_FAILED");
    }
    assertThat(refusal(put(item(rice)), shop.owner(), comboJson(0, part(chips, 2))))
        .as("đang nằm trong combo khác")
        .isEqualTo("409 USED_IN_COMBO");
    assertThat(status(put(item(UUID.randomUUID())), cashier, comboJson(null, part(rice, 2))))
        .isEqualTo(403);
  }

  @Test
  void anotherShopsDishCannotBeAPart() throws Exception {
    var mine = shop;
    shop = openShop();
    ok(put(categoryPath()), shop.owner(), categoryJson("null"));
    var theirs = addItem("Món quán khác", 10_000);
    shop = mine;
    assertThat(tryCombo(part(theirs, 1), part(rice, 1))).isEqualTo("409 NOT_COMBO_PART");
  }

  @Test
  void twoDishesCannotBecomeCombosOfEachOther() throws Exception {
    var pho = addItem("Phở", 50_000);
    var bun = addItem("Bún", 40_000);
    var results =
        overlapAtAudit(
            () -> status(put(item(pho)), shop.owner(), comboJson(0, part(bun, 2))),
            () -> status(put(item(bun)), shop.owner(), comboJson(0, part(pho, 2))));
    assertThat(results).containsExactlyInAnyOrder(200, 409);
  }

  @Test
  void anOldOrderKeepsTheNamesOfItsParts() throws Exception {
    var order = sell(combo, 2);
    ok(put(item(combo)), shop.owner(), comboJson(0, part(chips, 3)));
    assertThat(details(order)).containsExactly("Cơm gà", "2 × Coca");
    var table = openTable();
    ok(put(inStore("/orders/" + table + "/rounds/" + UUID.randomUUID())), cashier, lines(combo, 2));
    assertThat(details(table)).containsExactly("3 × Bim bim");
    ok(
        put(inStore("/orders/" + table + "/moves/" + UUID.randomUUID())),
        cashier,
        "{\"lines\": [{\"lineId\": \"%s\", \"quantity\": 1}]}".formatted(activeLine(table)));
    var other =
        JsonPath.<List<String>>read(read(inStore("/orders/" + table), cashier), "$.bills[*].id")
            .stream()
            .map(UUID::fromString)
            .filter(b -> !b.equals(table))
            .findFirst()
            .orElseThrow();
    assertThat(details(other)).containsExactly("3 × Bim bim");
  }

  @Test
  void aComboOfGoodsSellsAtTheCounterAndOneWithADishDoesNot() throws Exception {
    openShift();
    var snack = UUID.randomUUID();
    ok(put(item(snack)), shop.owner(), comboJson(null, part(coke, 1), part(chips, 1)));
    var menu = read(inStore("/menu"), cashier);
    assertThat(field(menu, snack, "needsKitchen")).isEqualTo(false);
    assertThat(field(menu, combo, "needsKitchen")).isEqualTo(true);
    ok(put(inStore("/counter-sales/" + UUID.randomUUID())), cashier, lines(snack, 1));
    assertThat(onHand(chips)).isEqualTo(-1);
    assertThat(
            refusal(put(inStore("/counter-sales/" + UUID.randomUUID())), cashier, lines(combo, 1)))
        .isEqualTo("409 NEEDS_KITCHEN");
  }

  @Test
  void marginCountsThePartsAndTheirSmallCosts() throws Exception {
    receive(chicken, 1_000, 100_000); // 100 đ/g
    receive(coke, 10, 80_000); // 8.000 đ/lon
    openShift();
    sellAndHandOver(combo, 150_000);
    var margin = margin();
    // 200 g gà 20.000 + 2 lon 16.000 + chi phí nhỏ của cơm 1.000
    assertThat(row(margin, "portionCost")).isEqualTo(37_000);
    assertThat(row(margin, "costNow")).isEqualTo(37_000);
    assertThat(row(margin, "profit")).isEqualTo(150_000 - 74_000);

    var plain = addItem("Canh chưa khai", 10_000);
    ok(put(item(combo)), shop.owner(), comboJson(0, part(rice, 1), part(plain, 1)));
    assertThat(row(margin(), "cost")).as("thiếu một món thì coi như chưa biết").isNull();
  }

  @Test
  void savingAgainChangesNothingAndTheMenuCostsTheSameForManyCombos() throws Exception {
    long audits = rows("audit_log");
    ok(put(item(combo)), shop.owner(), comboJson(null, part(rice, 1), part(coke, 2)));
    assertThat(rows("audit_log")).isEqualTo(audits);
    read(inStore("/menu"), cashier);
    long one = statementsFor(() -> read(inStore("/menu"), cashier));
    for (int i = 0; i < 5; i++) {
      ok(
          put(item(UUID.randomUUID())),
          shop.owner(),
          comboJson(null, part(rice, 1), part(chips, 1)));
    }
    assertThat(statementsFor(() -> read(inStore("/menu"), cashier))).isEqualTo(one);
  }

  @Test
  void servingHoursAreCheckedAndRemembered() throws Exception {
    var hours = "{\"from\": \"%s\", \"to\": \"%s\", \"days\": [%s]}";
    for (var wrong :
        List.of(
            hours.formatted("6:00", "10:00", "1"),
            hours.formatted("24:00", "10:00", "1"),
            hours.formatted("10:00", "10:00", "1"),
            hours.formatted("06:00", "10:00", ""),
            hours.formatted("06:00", "10:00", "8"),
            "{\"from\": \"06:00\", \"days\": [1]}")) {
      assertThat(refusal(put(categoryPath()), shop.owner(), categoryJson(wrong)))
          .as(wrong)
          .isEqualTo("400 VALIDATION_FAILED");
    }
    var saved =
        ok(
            put(categoryPath()),
            shop.owner(),
            categoryJson(hours.formatted("06:00", "10:00", "7, 1, 1")));
    assertThat(JsonPath.<String>read(saved, "$.hours.from")).isEqualTo("06:00");
    assertThat(JsonPath.<List<Integer>>read(saved, "$.hours.days")).containsExactly(1, 7);
    var cleared =
        ok(
            put(categoryPath()),
            shop.owner(),
            categoryJson("null").replace("\"version\": 0", "\"version\": 1"));
    assertThat(JsonPath.<Object>read(cleared, "$.hours")).isNull();
  }

  private String categoryPath() {
    return "/api/v1/menu/categories/" + category;
  }

  private static String categoryJson(String hours) {
    return """
    {"name": "Combo", "position": 1, "active": true, "hours": %s, "version": 0}\
    """
        .formatted(hours);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }

  private String tryCombo(String... parts) throws Exception {
    return refusal(put(item(UUID.randomUUID())), shop.owner(), comboJson(null, parts));
  }

  private String comboJson(Integer version, String... parts) {
    return """
    {"categoryId": "%s", "name": "Combo trưa", "price": 75000, "position": 0, "active": true,
     "optionGroupIds": [], "parts": [%s], "version": %s}\
    """
        .formatted(category, String.join(",", parts), version);
  }

  private static String part(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"quantity\": %d}".formatted(item, quantity);
  }

  private String riceJson(Integer version, boolean active) {
    return """
    {"categoryId": "%s", "name": "Cơm gà", "price": 50000, "position": 0, "active": %s,
     "optionGroupIds": [], "version": %s}\
    """
        .formatted(category, active, version);
  }

  private String goodsJson(String name, String pack) {
    return """
    {"categoryId": "%s", "name": "%s", "price": 15000, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "lon", "barcodes": [], "pack": %s}}\
    """
        .formatted(category, name, pack);
  }

  private UUID addGoods(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(put(item(id)), shop.owner(), goodsJson(name, "null"));
    return id;
  }

  private UUID sizedTea() throws Exception {
    var group = UUID.randomUUID();
    ok(
        put("/api/v1/menu/option-groups/" + group),
        shop.owner(),
        """
        {"name": "Cỡ", "minSelect": 1, "maxSelect": 1,
         "options": [{"id": "%s", "name": "Lớn", "price": 0}]}\
        """
            .formatted(UUID.randomUUID()));
    return addItem("Trà sữa", 30_000, group);
  }

  private void recipe(UUID dish, long grams, long other) throws Exception {
    ok(
        put("/api/v1/recipes/" + dish),
        shop.owner(),
        """
        {"target": "ITEM", "version": null, "otherCost": %d,
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(other, chicken, grams));
  }

  private void soldOut(UUID id, boolean soldOut) throws Exception {
    ok(
        put(inStore("/menu/items/" + id + "/sold-out")),
        cashier,
        "{\"soldOut\": %s}".formatted(soldOut));
  }

  private String takeaway(UUID id) {
    return inStore("/takeaways/" + id);
  }

  private UUID sell(UUID item, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(takeaway(id)), cashier, lines(item, quantity));
    return id;
  }

  private void sellAndHandOver(UUID item, long due) throws Exception {
    var id = sell(item, 2);
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(takeaway(id) + "/handed-over"), cashier, null);
  }

  private void openShift() throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private UUID openTable() throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            cashier,
            "{\"tableId\": \"%s\"}".formatted(table));
    return UUID.fromString(JsonPath.read(opened, "$.orderId"));
  }

  private String activeLine(UUID order) throws Exception {
    return JsonPath.<List<String>>read(
            read(inStore("/orders/" + order), cashier), "$.lines[?(@.status!='VOIDED')].id")
        .getFirst();
  }

  private void cancel(UUID order, int quantity) throws Exception {
    var line = activeLine(order);
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity));
    ok(
        put(inStore("/cancel-requests/" + request + "/decision")),
        shop.owner(),
        "{\"approve\": true}");
  }

  private void receive(UUID stockItem, long quantity, long amount) throws Exception {
    var supplier = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + supplier),
        shop.owner(),
        "{\"name\": \"NCC %s\", \"phone\": \"0900000000\", \"active\": true}".formatted(supplier));
    var receipt = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + receipt)),
        shop.owner(),
        """
        {"kind": "RECEIPT", "supplierId": "%s",
         "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(supplier, stockItem, quantity));
    ok(
        put(inStore("/stock-documents/" + receipt + "/bills/" + UUID.randomUUID())),
        shop.owner(),
        """
        {"supplierId": "%s", "lines": [{"stockItemId": "%s", "amount": %d}]}\
        """
            .formatted(supplier, stockItem, amount));
  }

  private String margin() throws Exception {
    var today = BusinessDay.of(Instant.now());
    return read(inStore("/margin-report?from=" + today + "&to=" + today), shop.owner());
  }

  private Long row(String report, String field) {
    var found =
        JsonPath.<List<Number>>read(report, "$.items[?(@.itemId=='" + combo + "')]." + field);
    return found.getFirst() == null ? null : found.getFirst().longValue();
  }

  private List<String> details(UUID order) throws Exception {
    return JsonPath.read(read(inStore("/orders/" + order), cashier), "$.lines[0].options");
  }

  private static Object field(String menu, UUID item, String field) {
    return JsonPath.<List<Object>>read(
            menu, "$.categories[*].items[?(@.id=='" + item + "')]." + field)
        .getFirst();
  }

  private long onHand(UUID stockItem) throws Exception {
    return JsonPath.<List<Number>>read(
            read(inStore("/stock"), shop.owner()), "$[?(@.id=='" + stockItem + "')].onHand")
        .getFirst()
        .longValue();
  }

  private long rows(String table) {
    return inTenant(shop.id(), () -> count(table));
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
        .formatted(item, quantity);
  }
}

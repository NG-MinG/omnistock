package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/CAT-11. */
class PriceGroupIT extends ShopIT {
  UUID cashier;
  UUID category;
  UUID soap;
  UUID cream;
  UUID builders;
  UUID thuy;

  @BeforeEach
  void aGroupWithOneCustomer() throws Exception {
    cashier = member("CASHIER", shop.store1());
    category = UUID.randomUUID();
    soap = UUID.randomUUID();
    cream = UUID.randomUUID();
    builders = UUID.randomUUID();
    thuy = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    ok(put(item(soap)), shop.owner(), goods("Xà phòng", 45_500, "", null));
    ok(put(item(cream)), shop.owner(), goods("Kem", 45_500, "", null));
    ok(put(group(builders)), shop.owner(), group("Thợ", 10, price(cream, 38_000), null));
    ok(put(customer(thuy)), shop.owner(), profile("Chị Thủy", builders, null));
  }

  /** AC1 và AC2. */
  @Test
  void theLowestPriceWinsAndNothingAddsUp() throws Exception {
    assertThat(total(sell(thuy, line(soap, 1)))).isEqualTo(40_950);
    assertThat(total(sell(thuy, line(cream, 2)))).isEqualTo(76_000);
    assertThat(total(sell(null, line(soap, 1)))).isEqualTo(45_500);

    ok(put(group(builders)), shop.owner(), group("Thợ", 10, price(cream, 99_000), 0));
    assertThat(total(sell(thuy, line(cream, 1)))).isEqualTo(45_500);

    ok(
        put(item(soap)),
        shop.owner(),
        goods("Xà phòng", 45_500, ", \"tiers\": [{\"from\": 10, \"price\": 37000}]", 0));
    assertThat(total(sell(thuy, line(soap, 10)))).isEqualTo(370_000);
    assertThat(total(sell(thuy, line(soap, 9)))).isEqualTo(9 * 40_950);

    var sale =
        """
        {"name": "Xả hàng", "fixedPrice": 36000, "categoryIds": [], "days": [1,2,3,4,5,6,7],
         "online": false, "active": true}\
        """;
    ok(put("/api/v1/menu/price-schedules/" + UUID.randomUUID()), shop.owner(), sale);
    assertThat(total(sell(thuy, line(soap, 1)))).isEqualTo(36_000);
  }

  /** AC3. */
  @Test
  void weighedGoodsTakeThePriceOfOneKilogram() throws Exception {
    var beef = UUID.randomUUID();
    ok(
        put(item(beef)),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Bò", "price": 185000, "position": 0, "active": true,
         "optionGroupIds": [], "measure": "KILOGRAM", "goods": {"unit": "kg", "barcodes": []},
         "version": null}\
        """
            .formatted(category));
    var half =
        "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1, \"measured\": 500}"
            .formatted(beef);
    var order = sell(thuy, half);
    assertThat(total(order)).isEqualTo(83_250);
    assertThat(JsonPath.<Integer>read(order, "$.lines[0].rate")).isEqualTo(166_500);
  }

  /** AC4. */
  @Test
  void theBuyerIsOnTheBillFromTheStart() throws Exception {
    var order = sell(thuy, line(soap, 1));
    assertThat(JsonPath.<String>read(order, "$.priceGroup")).isEqualTo("Thợ");
    var id = JsonPath.<String>read(order, "$.id");
    assertThat(
            JsonPath.<String>read(
                read(inStore("/orders/" + id + "/member"), cashier), "$.member.customerId"))
        .isEqualTo(thuy.toString());
    var shopee =
        "{\"channel\": \"SHOPEE\", \"channelCode\": \"SP-1\", \"customerId\": \"%s\", \"lines\": [%s]}"
            .formatted(thuy, line(soap, 1));
    assertThat(refusal(put(sale(UUID.randomUUID())), cashier, shopee))
        .isEqualTo("409 MARKETPLACE_BILL");
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isEqualTo(1);
  }

  /** AC5. */
  @Test
  void sendingAgainNeitherDoublesNorSwapsTheBuyer() throws Exception {
    var id = UUID.randomUUID();
    ok(put(sale(id)), cashier, body(thuy, line(soap, 1)));
    ok(put(sale(id)), cashier, body(thuy, line(soap, 1)));
    assertThat(inTenant(shop.id(), () -> count("order_line"))).isEqualTo(1);
    assertThat(refusal(put(sale(id)), cashier, body(null, line(soap, 1))))
        .isEqualTo("409 ORDER_REUSED");
  }

  /** AC6: chỉ khóa khi khách đó thật sự làm bill rẻ đi. */
  @Test
  void theBuyerStaysOnceThePriceIsTheirs() throws Exception {
    var other = UUID.randomUUID();
    ok(put(customer(other)), shop.owner(), profile("Anh Ba", null, null));
    var priced = JsonPath.<String>read(sell(thuy, line(soap, 1)), "$.id");
    for (var next : List.of("null", "\"" + other + "\"")) {
      assertThat(
              refusal(
                  put(inStore("/orders/" + priced + "/member")),
                  cashier,
                  "{\"customerId\": " + next + "}"))
          .isEqualTo("409 PRICED_FOR_MEMBER");
    }
    var usual = JsonPath.<String>read(sell(other, line(soap, 1)), "$.id");
    ok(put(inStore("/orders/" + usual + "/member")), cashier, "{\"customerId\": null}");
  }

  /** AC7. */
  @Test
  void onlyWhoeverSetsPricesSetsGroups() throws Exception {
    var manager = member("MANAGER", shop.store1(), shop.store2());
    var another = group("Đại lý", 20, "", null);
    assertThat(status(put(group(UUID.randomUUID())), cashier, another)).isEqualTo(403);
    assertThat(status(put(customer(thuy)), cashier, profile("Chị Thủy", null, 0))).isEqualTo(403);
    ok(put(group(UUID.randomUUID())), manager, another);
    setting("MANAGER_PRICES", 0);
    assertThat(refusal(put(group(UUID.randomUUID())), manager, group("Khách quen", 5, "", null)))
        .isEqualTo("409 PRICE_BY_OWNER");
    assertThat(refusal(put(customer(thuy)), manager, profile("Chị Thủy", null, 0)))
        .isEqualTo("409 PRICE_BY_OWNER");
    // Sửa thứ khác của khách thì vẫn được.
    ok(put(customer(thuy)), manager, profile("Chị Thu Thủy", builders, 0));
  }

  @Test
  void fiveGroupsAtMostEachWithItsOwnName() throws Exception {
    for (int i = 1; i <= 4; i++) {
      ok(put(group(UUID.randomUUID())), shop.owner(), group("Nhóm " + i, i, "", null));
    }
    assertThat(refusal(put(group(UUID.randomUUID())), shop.owner(), group("Nhóm 5", 5, "", null)))
        .isEqualTo("409 TOO_MANY_GROUPS");
    assertThat(refusal(put(group(UUID.randomUUID())), shop.owner(), group("thợ", 5, "", null)))
        .isEqualTo("409 NAME_TAKEN");
    for (int percent : List.of(-1, 51)) {
      assertThat(status(put(group(builders)), shop.owner(), group("Thợ", percent, "", 0)))
          .isEqualTo(400);
    }
    var twice = price(soap, 1000) + "," + price(soap, 2000);
    assertThat(status(put(group(builders)), shop.owner(), group("Thợ", 10, twice, 0)))
        .isEqualTo(400);
  }

  @Test
  void aGroupTurnedOffGivesTheUsualPrice() throws Exception {
    ok(
        put(group(builders)),
        shop.owner(),
        group("Thợ", 10, "", 0).replace("\"active\": true", "\"active\": false"));
    var order = sell(thuy, line(soap, 1));
    assertThat(total(order)).isEqualTo(45_500);
    assertThat(JsonPath.<Object>read(order, "$.priceGroup")).isNull();
    assertThat(JsonPath.<List<?>>read(read("/api/v1/price-groups", cashier), "$")).isEmpty();
  }

  /** AC8. */
  @Test
  void changesAreInTheLogWithoutTheCustomersName() throws Exception {
    ok(put(customer(thuy)), shop.owner(), profile("Chị Thủy", null, 0));
    ok(put(group(builders)), shop.owner(), group("Thợ", 15, "", 0));
    var log =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select action || payload::text from audit_log order by seq")
                    .query(String.class)
                    .list());
    assertThat(String.join("\n", log))
        .contains("PRICE_GROUP_CREATED", "PRICE_GROUP_CHANGED", "CUSTOMER_CHANGED")
        .doesNotContain("Thủy");
  }

  /** AC10. */
  @Test
  void customersAndGroupsOfOthersDoNotExist() throws Exception {
    var there = openShop();
    var theirs = UUID.randomUUID();
    var mine = body(UUID.randomUUID(), line(soap, 1));
    assertThat(status(put(sale(UUID.randomUUID())), cashier, mine)).isEqualTo(404);
    assertThat(status(put(customer(theirs)), shop.owner(), profile("Lạ", UUID.randomUUID(), null)))
        .isEqualTo(404);
    assertThat(
            status(
                put(group(UUID.randomUUID())),
                shop.owner(),
                group("Lạ", 5, price(UUID.randomUUID(), 1000), null)))
        .isEqualTo(404);
    assertThat(inTenant(there.id(), () -> count("price_group"))).isZero();
    ok(put(customer(thuy) + "/erasure"), shop.owner(), null);
    assertThat(status(put(sale(UUID.randomUUID())), cashier, body(thuy, line(soap, 1))))
        .isEqualTo(404);
  }

  @Test
  void theReportShowsWhatEachSellerGaveAway() throws Exception {
    var id = JsonPath.<String>read(sell(thuy, line(soap, 2), line(cream, 1)), "$.id");
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 119900, \"tendered\": 119900}");
    ok(put(sale(UUID.fromString(id)) + "/handed-over"), cashier, null);
    LocalDate today = BusinessDay.of(Instant.now());
    var report = read(inStore("/sales-report?from=" + today + "&to=" + today), shop.owner());
    assertThat(JsonPath.<String>read(report, "$.priceGroups[0].group")).isEqualTo("Thợ");
    assertThat(number(report, "$.priceGroups[0].saved")).isEqualTo(2 * 4_550 + 7_500);
    assertThat(number(report, "$.priceGroups[0].orders")).isEqualTo(1);

    // Trả lại một cục xà phòng thì phần bớt của nó không còn.
    var returns = read(inStore("/orders/" + id + "/returns"), cashier);
    var back = JsonPath.<String>read(returns, "$.lines[0].lineId");
    long amount = number(returns, "$.lines[0].paid") / 2;
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + id + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": %d, "exchange": []}\
        """
            .formatted(back, amount));
    ok(put(inStore("/returns/" + ticket + "/decision")), shop.owner(), "{\"approve\": true}");
    report = read(inStore("/sales-report?from=" + today + "&to=" + today), shop.owner());
    assertThat(number(report, "$.priceGroups[0].saved")).isEqualTo(4_550 + 7_500);
    assertThat(number(report, "$.priceGroups[0].orders")).isEqualTo(1);
  }

  /** RSK-2 AC19: tên một khách sỉ dùng cho nhiều bill trong ngày. */
  @Test
  void manyGroupPricedBillsForOneCustomerInADayRaiseOneAlert() throws Exception {
    var manager = member("MANAGER", shop.store1());
    for (var person : List.of(cashier, shop.owner())) {
      var drawer = UUID.randomUUID();
      ok(
          put(inStore("/drawers/" + drawer)),
          shop.owner(),
          "{\"name\": \"Quầy %s\", \"active\": true}".formatted(drawer.toString().substring(0, 4)));
      ok(
          put(inStore("/shifts/" + UUID.randomUUID())),
          person,
          "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    }
    sold(cashier, thuy, soap);
    sold(cashier, thuy, soap);
    sold(shop.owner(), thuy, soap);
    sold(cashier, null, soap);
    assertThat(alerts(manager)).as("bill chủ tự bán và khách lẻ không tính").isEmpty();
    sold(cashier, thuy, soap);
    sold(cashier, thuy, cream);
    var raised = read(inStore("/risk-alerts"), manager);
    assertThat(alerts(manager)).containsExactly("GROUP_PRICE_OFTEN");
    assertThat(JsonPath.<String>read(raised, "$[0].customer")).isEqualTo("Chị Thủy");
    assertThat(number(raised, "$[0].hits")).isEqualTo(4);
    assertThat(number(raised, "$[0].amount")).isEqualTo(3 * 4_550 + 7_500);
    assertThat(JsonPath.<List<String>>read(raised, "$[0].people")).hasSize(1);
  }

  private List<String> alerts(UUID person) throws Exception {
    return JsonPath.read(read(inStore("/risk-alerts"), person), "$[*].rule");
  }

  private void sold(UUID seller, @Nullable UUID buyer, UUID item) throws Exception {
    var id = UUID.randomUUID();
    long due = number(ok(put(sale(id)), seller, body(buyer, line(item, 1))), "$.due");
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        seller,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(sale(id) + "/handed-over"), seller, null);
  }

  private String sell(@Nullable UUID buyer, String... lines) throws Exception {
    return ok(put(sale(UUID.randomUUID())), cashier, body(buyer, lines));
  }

  private static String body(@Nullable UUID buyer, String... lines) {
    return "{\"customerId\": %s, \"lines\": [%s]}".formatted(id(buyer), String.join(",", lines));
  }

  private long total(String order) {
    return number(order, "$.total");
  }

  private String goods(String name, long price, String more, @Nullable Integer version) {
    return """
    {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []%s}, "version": %s}\
    """
        .formatted(category, name, price, more, version);
  }

  private static String group(String name, int percent, String prices, @Nullable Integer version) {
    return "{\"name\": \"%s\", \"percent\": %d, \"prices\": [%s], \"active\": true, \"version\": %s}"
        .formatted(name, percent, prices, version);
  }

  private static String profile(String name, @Nullable UUID group, @Nullable Integer version) {
    return """
    {"name": "%s", "phone": null, "marketing": false, "creditLimit": 0, "creditDays": 30,
     "priceGroupId": %s, "version": %s}\
    """
        .formatted(name, id(group), version);
  }

  private static String id(@Nullable UUID id) {
    return id == null ? "null" : "\"" + id + "\"";
  }

  private static String price(UUID item, long price) {
    return "{\"itemId\": \"%s\", \"price\": %d}".formatted(item, price);
  }

  private static String line(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }

  private static String group(UUID id) {
    return "/api/v1/menu/price-groups/" + id;
  }

  private static String customer(UUID id) {
    return "/api/v1/customers/" + id;
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }
}

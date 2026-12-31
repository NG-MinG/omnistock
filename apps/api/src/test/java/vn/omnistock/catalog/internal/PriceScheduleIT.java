package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/**
 * docs/specs/CAT-8. Giờ, thứ và thứ tự ưu tiên: RunningSchedulesTest; giá đã hứa: GuestOrderingIT.
 */
class PriceScheduleIT extends ShopIT {
  private static final String LIST = "/api/v1/menu/price-schedules";

  UUID coffeeGroup;
  UUID cakeGroup;
  UUID coffee;
  UUID cake;

  @BeforeEach
  void menu() throws Exception {
    coffeeGroup = group("Cà phê");
    cakeGroup = group("Bánh");
    coffee = item(coffeeGroup, "Cà phê sữa", 45_000);
    cake = item(cakeGroup, "Bánh mì", 20_000);
  }

  /** AC1, AC5. */
  @Test
  void aScheduleChangesThePriceUntilItIsTurnedOff() throws Exception {
    var id = UUID.randomUUID();
    ok(schedule(id), shop.owner(), json(-20, "", 0));
    assertThat(price(shop.store1(), coffee)).isEqualTo("36000 từ 45000 Giờ vàng");
    assertThat(price(shop.store2(), cake)).isEqualTo("16000 từ 20000 Giờ vàng");
    var order = sell(coffee);
    assertThat(order).isEqualTo(36_000);

    // Giá riêng của cửa hàng là giá thường ở đó.
    ok(put(inStore("/menu/items/" + coffee + "/price")), shop.owner(), "{\"price\": 50000}");
    assertThat(price(shop.store1(), coffee)).isEqualTo("40000 từ 50000 Giờ vàng");

    ok(schedule(id), shop.owner(), json(-20, "\"categoryIds\": [\"" + cakeGroup + "\"]", 0));
    assertThat(price(shop.store1(), coffee)).isEqualTo("50000 từ 50000 null");
    assertThat(price(shop.store1(), cake)).isEqualTo("16000 từ 20000 Giờ vàng");
    ok(schedule(id), shop.owner(), json(-20, "\"storeId\": \"" + shop.store2() + "\"", 1));
    assertThat(price(shop.store1(), cake)).isEqualTo("20000 từ 20000 null");
    assertThat(price(shop.store2(), cake)).isEqualTo("16000 từ 20000 Giờ vàng");

    ok(schedule(id), shop.owner(), json(-20, "\"active\": false", 2));
    assertThat(price(shop.store2(), cake)).isEqualTo("20000 từ 20000 null");
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql("select min(unit_price) from order_line").query(Long.class).single()))
        .as("món đã gọi giữ giá lúc gọi")
        .isEqualTo(36_000);
  }

  /** AC13, AC14. */
  @Test
  void anAmountOrOneFixedPriceReplacesThePercent() throws Exception {
    var id = UUID.randomUUID();
    ok(schedule(id), shop.owner(), json(-20, "", 0));
    ok(schedule(id), shop.owner(), json(-20, "\"percent\": null, \"amount\": -18500", 0));
    assertThat(price(shop.store1(), coffee)).isEqualTo("26500 từ 45000 Giờ vàng");
    assertThat(price(shop.store1(), cake)).as("bớt quá 90%").isEqualTo("20000 từ 20000 null");
    assertThat(sell(coffee)).isEqualTo(26_500);

    ok(schedule(id), shop.owner(), json(-20, "\"percent\": null, \"fixedPrice\": 29000", 1));
    assertThat(price(shop.store1(), coffee)).isEqualTo("29000 từ 45000 Giờ vàng");
    assertThat(price(shop.store1(), cake)).as("đang rẻ hơn").isEqualTo("20000 từ 20000 null");
    assertThat(sell(coffee)).isEqualTo(29_000);
    var listed = read(LIST, shop.owner());
    assertThat(number(listed, "$[0].schedule.fixedPrice")).isEqualTo(29_000);
    assertThat(JsonPath.<Object>read(listed, "$[0].schedule.percent")).isNull();
  }

  /** AC6. */
  @Test
  void onlineOrdersFollowOnlyWhenAskedAndKeepTheirOwnPrice() throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + cake + "/channel-prices/ZALO"),
        shop.owner(),
        "{\"price\": 25000}");
    ok(schedule(id), shop.owner(), json(-20, "", 0));
    assertThat(onChannel(coffee, "ZALO")).containsExactly(45_000);
    assertThat(onChannel(coffee, "DIRECT")).isEmpty();
    assertThat(onChannel(cake, "ZALO")).containsExactly(25_000);

    ok(schedule(id), shop.owner(), json(-20, "\"online\": true", 0));
    assertThat(onChannel(coffee, "ZALO")).as("như giá tại quán").isEmpty();
    assertThat(onChannel(cake, "ZALO")).containsExactly(25_000);
  }

  /** AC9. */
  @Test
  void onlyPeopleWhoSetPricesMayChangeSchedules() throws Exception {
    var id = UUID.randomUUID();
    var cashier = member("CASHIER", shop.store1());
    var branch = member("MANAGER", shop.store1());
    var manager = member("MANAGER", shop.store1(), shop.store2());
    for (var person : List.of(cashier, branch)) {
      assertThat(status(schedule(id), person, json(-20, "", 0))).isEqualTo(403);
      assertThat(status(get(LIST), person, null)).isEqualTo(403);
    }
    ok(schedule(id), manager, json(-20, "", 0));
    setting("MANAGER_PRICES", 0);
    var refused = "409 PRICE_BY_OWNER";
    assertThat(refusal(schedule(id), manager, json(-20, "\"active\": false", 0)))
        .isEqualTo(refused);
    assertThat(refusal(schedule(UUID.randomUUID()), manager, json(-50, "", 0))).isEqualTo(refused);
    assertThat(JsonPath.<List<String>>read(read(LIST, manager), "$[*].state"))
        .containsExactly("RUNNING");
  }

  /** AC10. */
  @Test
  void badSchedulesAreRejected() throws Exception {
    for (var wrong :
        List.of(
            "\"percent\": 0",
            "\"percent\": -91",
            "\"percent\": 101",
            "\"percent\": null",
            "\"amount\": -5000",
            "\"fixedPrice\": 29000",
            "\"percent\": null, \"amount\": 0",
            "\"percent\": null, \"amount\": -1000000001",
            "\"percent\": null, \"fixedPrice\": 0",
            "\"percent\": null, \"amount\": -5000, \"fixedPrice\": 29000",
            "\"name\": \" \"",
            "\"days\": []",
            "\"tableTime\": true, \"online\": true",
            "\"tableTime\": true, \"categoryIds\": [\"" + UUID.randomUUID() + "\"]",
            "\"days\": [8]",
            "\"from\": \"14:00\"",
            "\"from\": \"14:00\", \"to\": \"14:00\"",
            "\"from\": \"2 giờ\", \"to\": \"17:00\"",
            "\"startsOn\": \"2027-02-10\", \"endsOn\": \"2027-02-09\"")) {
      assertThat(status(schedule(UUID.randomUUID()), shop.owner(), json(-20, wrong, 0)))
          .as(wrong)
          .isEqualTo(400);
    }
    var stranger = UUID.randomUUID();
    for (var foreign :
        List.of("\"categoryIds\": [\"" + stranger + "\"]", "\"storeId\": \"" + stranger + "\"")) {
      assertThat(status(schedule(UUID.randomUUID()), shop.owner(), json(-20, foreign, 0)))
          .as(foreign)
          .isEqualTo(404);
    }
    assertThat(inTenant(shop.id(), () -> count("price_schedule"))).isZero();
  }

  /** AC11. */
  @Test
  void savingAgainAddsNothingAndOldCopiesAreRefused() throws Exception {
    var id = UUID.randomUUID();
    var body = json(-20, "\"categoryIds\": [\"" + coffeeGroup + "\"]", 0);
    assertThat(status(schedule(id), shop.owner(), body)).isEqualTo(201);
    long audits = inTenant(shop.id(), () -> count("audit_log"));
    assertThat(status(schedule(id), shop.owner(), body)).isEqualTo(200);
    assertThat(inTenant(shop.id(), () -> count("audit_log"))).isEqualTo(audits);
    ok(schedule(id), shop.owner(), json(-30, "", 0));
    assertThat(inTenant(shop.id(), () -> count("audit_log"))).isEqualTo(audits + 1);
    assertThat(refusal(schedule(id), shop.owner(), json(-40, "", 0)))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThatThrownBy(
            () -> inTenant(shop.id(), () -> jdbc.sql("delete from price_schedule").update()))
        .hasStackTraceContaining("permission denied");
  }

  /** AC12. */
  @Test
  void queriesDoNotGrowWithSchedulesAndTheirNumberIsLimited() throws Exception {
    var body = json(-20, "\"categoryIds\": [\"" + coffeeGroup + "\"]", 0);
    var first = UUID.randomUUID();
    ok(schedule(first), shop.owner(), body);
    long store = statementsFor(() -> read(inStore("/menu"), shop.owner()));
    long list = statementsFor(() -> read(LIST, shop.owner()));
    for (int i = 1; i < 50; i++) {
      ok(schedule(UUID.randomUUID()), shop.owner(), body);
    }
    assertThat(statementsFor(() -> read(inStore("/menu"), shop.owner()))).isEqualTo(store);
    assertThat(statementsFor(() -> read(LIST, shop.owner()))).isEqualTo(list);

    var next = UUID.randomUUID();
    assertThat(refusal(schedule(next), shop.owner(), body)).isEqualTo("409 TOO_MANY_SCHEDULES");
    ok(schedule(next), shop.owner(), json(-20, "\"active\": false", 0));
    ok(schedule(first), shop.owner(), json(-30, "", 0)); // sửa lịch đang bật thì vẫn được
  }

  // Trợ giúp ----------------------------------------------------------------

  private UUID group(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + id),
        shop.owner(),
        "{\"name\": \"%s\", \"position\": 0, \"active\": true}".formatted(name));
    return id;
  }

  private UUID item(UUID group, String name, long price) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": []}\
        """
            .formatted(group, name, price));
    return id;
  }

  private static MockHttpServletRequestBuilder schedule(UUID id) {
    return put(LIST + "/" + id);
  }

  /** {@code more} ghi đè các trường mặc định: JSON lấy giá trị đứng sau. */
  private static String json(int percent, String more, int version) {
    return """
    {"name": "Giờ vàng", "percent": %d, "categoryIds": [], "days": [1, 2, 3, 4, 5, 6, 7],
     "online": false, "active": true, "version": %d%s}\
    """
        .formatted(percent, version, more.isEmpty() ? "" : ", " + more);
  }

  private String price(UUID store, UUID item) throws Exception {
    var menu = read("/api/v1/stores/" + store + "/menu", shop.owner());
    var found =
        JsonPath.<List<Map<String, Object>>>read(
                menu, "$.categories[*].items[?(@.id == '" + item + "')]")
            .getFirst();
    return found.get("price") + " từ " + found.get("usualPrice") + " " + found.get("schedule");
  }

  private List<Integer> onChannel(UUID item, String channel) throws Exception {
    return JsonPath.read(
        read(inStore("/menu"), shop.owner()),
        "$.categories[*].items[?(@.id == '%s')].channelPrices[?(@.channel == '%s')].price"
            .formatted(item, channel));
  }

  private long sell(UUID item) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + id)),
        shop.owner(),
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}".formatted(item));
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select unit_price from order_line where order_id = :id")
                .param("id", id)
                .query(Long.class)
                .single());
  }
}

package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC6 của docs/specs/ORD-8. */
class OrderSearchIT extends ShopIT {
  private static final String CAN_CODE = "8930000000024";
  private static final String BOX_CODE = "8930000000031";
  private final LocalDate today = BusinessDay.of(Instant.now());
  UUID cashier;
  UUID can;
  UUID box;
  UUID shirt;

  @BeforeEach
  void stockShelves() throws Exception {
    cashier = member("CASHIER", shop.store1());
    can = UUID.randomUUID();
    box = UUID.randomUUID();
    shirt = UUID.randomUUID();
    // Danh mục do món đầu tiên tạo ra.
    addItem("Phở", 50_000);
    save(can, "Bia lon Đại Việt", CAN_CODE, "null", null);
    save(box, "Bia thùng", BOX_CODE, "{\"itemId\": \"%s\", \"size\": 24}".formatted(can), null);
    save(shirt, "Áo thun (Đen, L)", "AO-DEN-L", "null", null);
  }

  @Test
  void namesAreFoundWithoutMarksInAnyOrder() throws Exception {
    var first = sell(shirt, 2);
    sell(can, 1);
    var second = sell(shirt, 1);
    var found = search("den ao");
    assertThat(ids(found)).containsExactly(second.toString(), first.toString());
    assertThat(JsonPath.<String>read(found, "$.orders[1].matched[0].name"))
        .isEqualTo("Áo thun (Đen, L)");
    assertThat(number(found, "$.orders[1].matched[0].quantity")).isEqualTo(2);
    assertThat(JsonPath.<Boolean>read(found, "$.more")).isFalse();
    assertThat(ids(search("áo m"))).isEmpty();
  }

  @Test
  void aBarcodeFindsTheItemEvenAfterItWasRenamed() throws Exception {
    var single = sell(can, 3);
    var whole = sell(box, 1);
    save(can, "Bia nội", CAN_CODE, "null", 0L);
    var found = search(CAN_CODE);
    assertThat(ids(found)).containsExactly(single.toString());
    assertThat(JsonPath.<String>read(found, "$.orders[0].matched[0].name"))
        .isEqualTo("Bia lon Đại Việt");
    assertThat(ids(search(BOX_CODE))).containsExactly(whole.toString());
    assertThat(ids(search("8930000000999"))).isEmpty();
  }

  @Test
  void cancelledItemsAndOtherDaysAreLeftOut() throws Exception {
    var order = sell(can, 1);
    assertThat(ids(search("bia"))).containsExactly(order.toString());
    assertThat(ids(search("bia", today.minusDays(9), today.minusDays(1)))).isEmpty();
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), cashier), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(
        put(inStore("/cancel-requests/" + request + "/decision")),
        shop.owner(),
        "{\"approve\": true}");
    assertThat(ids(search("bia"))).isEmpty();
  }

  @Test
  void tooLongAPeriodOrTooShortAWordIsRefused() throws Exception {
    assertThat(refusal(get(path("bia", today.minusDays(93), today)), cashier, null))
        .isEqualTo("409 BAD_PERIOD");
    assertThat(status(get(path("b", today, today)), cashier, null)).isEqualTo(400);
  }

  @Test
  void onlyTheNewestHundredAreListed() throws Exception {
    var oldest = sell(can, 1);
    for (int i = 0; i < FoundOrders.MOST; i++) {
      sell(can, 1);
    }
    var found = search("bia");
    assertThat(ids(found)).hasSize(FoundOrders.MOST).doesNotContain(oldest.toString());
    assertThat(JsonPath.<Boolean>read(found, "$.more")).isTrue();
  }

  @Test
  void onlyCashHandlersOfTheStoreCanSearch() throws Exception {
    sell(can, 1);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      var member = member(role, shop.store1());
      assertThat(status(get(path("bia", today, today)), member, null)).isEqualTo(403);
    }
    var second = "/api/v1/stores/" + shop.store2() + "/orders/search?q=bia" + days(today, today);
    assertThat(status(get(second), cashier, null)).isEqualTo(404);
    assertThat(ids(ok(get(second), shop.owner(), null))).isEmpty();
    var first = path("bia", today, today);
    shop = openShop();
    assertThat(status(get(first), shop.owner(), null)).isEqualTo(404);
  }

  @Test
  void searchingDoesNotQueryPerOrder() throws Exception {
    sell(can, 1);
    var one = statementsFor(() -> search("bia"));
    for (int i = 0; i < 5; i++) {
      sell(can, 1);
    }
    assertThat(statementsFor(() -> search("bia"))).isEqualTo(one);
  }

  private String search(String wanted) throws Exception {
    return search(wanted, today.minusDays(30), today);
  }

  private String search(String wanted, LocalDate from, LocalDate to) throws Exception {
    return read(path(wanted, from, to), cashier);
  }

  private String path(String wanted, LocalDate from, LocalDate to) {
    return inStore("/orders/search?q=" + wanted + days(from, to));
  }

  private static String days(LocalDate from, LocalDate to) {
    return "&from=" + from + "&to=" + to;
  }

  private static List<String> ids(String found) {
    return JsonPath.read(found, "$.orders[*].order.id");
  }

  private UUID sell(UUID item, int quantity) throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + order)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
            .formatted(item, quantity));
    return order;
  }

  private void save(UUID id, String name, String code, String pack, Long version) throws Exception {
    var category = JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.categories[0].id");
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": 20000, "position": 1, "active": true,
         "optionGroupIds": [], "version": %s,
         "goods": {"unit": "cái", "barcodes": ["%s"], "pack": %s}}\
        """
            .formatted(category, name, version, code, pack));
  }
}

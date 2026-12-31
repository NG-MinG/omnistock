package vn.omnistock.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC5, AC8 của docs/specs/DIN-3. */
class StationIT extends ShopIT {
  UUID cashier;
  UUID kitchen;
  UUID food;
  UUID drinks;
  UUID combos;
  UUID rice;
  UUID tea;

  @BeforeEach
  void aKitchenAndABar() throws Exception {
    cashier = member("CASHIER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    food = category("Món chính", "null");
    drinks = category("Đồ uống", "\"  Bar \"");
    combos = category("Combo", "null");
    rice = dish(food, "Cơm");
    tea = dish(drinks, "Trà");
  }

  @Test
  void eachLineCarriesTheStationOfItsCategory() throws Exception {
    send(tea, 1);
    send(rice, 1);
    assertThat(stations()).containsEntry("Trà", "Bar").containsEntry("Cơm", null);
  }

  @Test
  void movingACategoryLeavesLinesAlreadySentWhereTheyWere() throws Exception {
    send(tea, 1);
    ok(put(path(drinks)), shop.owner(), json("Đồ uống", "\"Quầy pha\"", 0));
    var later = dish(drinks, "Cà phê");
    send(later, 1);
    assertThat(stations()).containsEntry("Trà", "Bar").containsEntry("Cà phê", "Quầy pha");
  }

  @Test
  void aComboFollowsItsPartsOnlyWhenTheyAgree() throws Exception {
    var coffee = dish(drinks, "Cà phê");
    send(combo("Đôi bạn", tea, coffee), 1);
    send(combo("Cơm trà", rice, tea), 1);
    assertThat(stations()).containsEntry("Đôi bạn", "Bar").containsEntry("Cơm trà", null);

    ok(put(path(combos)), shop.owner(), json("Combo", "\"Bếp\"", 0));
    send(combo("Cơm trà lớn", rice, tea), 1);
    assertThat(stations()).containsEntry("Cơm trà lớn", "Bếp");
  }

  @Test
  void cancellingPartOfALineKeepsTheRestAtItsStation() throws Exception {
    var order = send(tea, 3);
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
    assertThat(JsonPath.<List<String>>read(read(inStore("/kitchen"), kitchen), "$[*].station"))
        .isNotEmpty()
        .containsOnly("Bar");
  }

  @Test
  void onlyManagersChooseStationsAndNobodyRewritesASentLine() throws Exception {
    for (var person : List.of(cashier, kitchen)) {
      assertThat(status(put(path(food)), person, json("Món chính", "\"Bar\"", 0))).isEqualTo(403);
    }
    assertThat(refusal(put(path(food)), shop.owner(), json("Món", "\"" + "x".repeat(31) + "\"", 0)))
        .isEqualTo("400 VALIDATION_FAILED");
    send(tea, 1);
    assertThat(
            catchThrowable(() ->
                inTenant(
                    shop.id(), () -> jdbc.sql("update order_line set station = null").update())))
        .isInstanceOf(DataAccessException.class)
        .hasMessageContaining("permission denied");
  }

  private Map<String, String> stations() throws Exception {
    var found = new HashMap<String, String>();
    for (var line :
        JsonPath.<List<Map<String, String>>>read(read(inStore("/kitchen"), kitchen), "$[*]")) {
      found.put(line.get("name"), line.get("station"));
    }
    return found;
  }

  private UUID send(UUID item, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/takeaways/" + id)), cashier, lines(item, quantity));
    return id;
  }

  private UUID category(String name, String station) throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(id)), shop.owner(), json(name, station, null));
    return id;
  }

  private static String path(UUID category) {
    return "/api/v1/menu/categories/" + category;
  }

  private static String json(String name, String station, Integer version) {
    return """
    {"name": "%s", "position": 1, "active": true, "station": %s, "version": %s}\
    """
        .formatted(name, station, version);
  }

  private UUID dish(UUID category, String name) throws Exception {
    return item(category, name, "");
  }

  private UUID combo(String name, UUID one, UUID two) throws Exception {
    return item(
        combos,
        name,
        """
        , "parts": [{"itemId": "%s", "quantity": 1}, {"itemId": "%s", "quantity": 1}]\
        """
            .formatted(one, two));
  }

  private UUID item(UUID category, String name, String more) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": 30000, "position": 0, "active": true,
         "optionGroupIds": []%s}\
        """
            .formatted(category, name, more));
    return id;
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
        .formatted(item, quantity);
  }
}

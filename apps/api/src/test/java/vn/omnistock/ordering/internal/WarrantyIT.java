package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/INV-11. */
class WarrantyIT extends ShopIT {
  UUID cashier;
  UUID manager;
  UUID category;
  UUID phone;
  UUID cable;

  @BeforeEach
  void shelves() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    phone = UUID.randomUUID();
    cable = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Máy\", \"position\": 0, \"active\": true}");
    ok(put(item(phone)), shop.owner(), goods("Điện thoại", ", \"warrantyMonths\": 12", null));
    ok(put(item(cable)), shop.owner(), goods("Dây sạc", "", null));
  }

  /** AC1. */
  @Test
  void theEndDateIsFixedOnTheDayOfSale() throws Exception {
    var order = sell(phone, 1);
    var until = BusinessDay.of(Instant.now()).plusMonths(12).toString();
    var recorded = ok(serial(order, UUID.randomUUID()), cashier, body(phone, "imei 35 01"));
    assertThat(JsonPath.<String>read(recorded, "$.items[0].serials[0].serial"))
        .isEqualTo("IMEI3501");
    assertThat(JsonPath.<String>read(recorded, "$.items[0].serials[0].validUntil"))
        .isEqualTo(until);

    ok(put(item(phone)), shop.owner(), goods("Điện thoại", ", \"warrantyMonths\": 6", 0));
    var later = read(list(order), cashier);
    assertThat(JsonPath.<String>read(later, "$.items[0].serials[0].validUntil")).isEqualTo(until);
    assertThat(number(later, "$.items[0].months")).isEqualTo(12);

    ok(put(item(phone)), shop.owner(), goods("Điện thoại", ", \"warrantyMonths\": 0", 1));
    var without =
        ok(serial(sell(phone, 1), UUID.randomUUID()), cashier, body(phone, "NO-WARRANTY"));
    assertThat(JsonPath.<Object>read(without, "$.items[0].serials[0]").toString())
        .contains("NO-WARRANTY")
        .doesNotContain(until.substring(0, 4) + "-");
  }

  /** AC2, AC9. */
  @Test
  void sendingAgainRecordsOnce() throws Exception {
    var order = sell(phone, 2);
    var id = UUID.randomUUID();
    ok(serial(order, id), cashier, body(phone, "SN-1"));
    ok(serial(order, id), cashier, body(phone, "sn-1"));
    assertThat(serials(order)).containsExactly("SN-1");
    assertThat(refusal(serial(order, id), cashier, body(phone, "SN-2")))
        .isEqualTo("409 WARRANTY_REUSED");
    ok(voided(id), cashier, null);
    ok(voided(id), cashier, null);
    assertThat(serials(order)).isEmpty();
    assertThat(logged("SERIAL_RECORDED")).isEqualTo(1);
    assertThat(logged("SERIAL_REMOVED")).isEqualTo(1);
  }

  /** AC3. */
  @Test
  void oneSerialBelongsToOneSale() throws Exception {
    var first = sell(phone, 1);
    var second = sell(phone, 1);
    ok(serial(first, UUID.randomUUID()), cashier, body(phone, "SN-1"));
    var taken = serial(second, UUID.randomUUID());
    assertThat(refusal(taken, cashier, body(phone, "SN-1"))).isEqualTo("409 SERIAL_TAKEN");
    assertThat(call(taken, cashier, body(phone, "SN-1")).getContentAsString()).contains("số 1");
  }

  /** AC3. */
  @Test
  void twoPeopleRecordingTheSameSerialEndWithOne() throws Exception {
    var first = sell(phone, 1);
    var second = sell(phone, 1);
    var results =
        overlapAtAudit(
            () -> status(serial(first, UUID.randomUUID()), cashier, body(phone, "SN-1")),
            () -> status(serial(second, UUID.randomUUID()), manager, body(phone, "SN-1")));
    assertThat(results).containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("warranty"))).isEqualTo(1);
  }

  /** AC4. */
  @Test
  void noMoreSerialsThanMachinesSold() throws Exception {
    var order = sell(phone, 1);
    ok(serial(order, UUID.randomUUID()), cashier, body(phone, "SN-1"));
    assertThat(refusal(serial(order, UUID.randomUUID()), cashier, body(phone, "SN-2")))
        .isEqualTo("409 ENOUGH_SERIALS");
    var cables = sell(cable, 1);
    assertThat(refusal(serial(cables, UUID.randomUUID()), cashier, body(cable, "SN-3")))
        .isEqualTo("409 NOT_TRACKED");
    assertThat(JsonPath.<List<Object>>read(read(list(cables), cashier), "$.items")).isEmpty();
  }

  /** AC5. */
  @Test
  void aSerialIsFreeAgainAfterRemovalOrCancellation() throws Exception {
    var first = sell(phone, 1);
    var id = UUID.randomUUID();
    ok(serial(first, id), cashier, body(phone, "SN-1"));
    ok(voided(id), cashier, null);
    var second = sell(phone, 1);
    ok(serial(second, UUID.randomUUID()), cashier, body(phone, "SN-1"));

    var line = JsonPath.<String>read(read(inStore("/orders/" + second), cashier), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    if (!read(inStore("/orders/" + second), cashier).contains("VOIDED")) {
      ok(
          put(inStore("/cancel-requests/" + request + "/decision")),
          shop.owner(),
          "{\"approve\": true}");
    }
    ok(put(inStore("/counter-sales/" + second + "/handed-over")), cashier, null);
    assertThat(refusal(serial(second, UUID.randomUUID()), cashier, body(phone, "SN-2")))
        .isEqualTo("409 ORDER_CLOSED");
    var third = sell(phone, 1);
    ok(serial(third, UUID.randomUUID()), cashier, body(phone, "SN-1"));
    assertThat(serials(third)).containsExactly("SN-1");
  }

  /** AC6. */
  @Test
  void onlySellersOfThisStoreAndOnlyManagersUndoOthers() throws Exception {
    var order = sell(phone, 3);
    var byManager = UUID.randomUUID();
    ok(serial(order, byManager), manager, body(phone, "SN-1"));
    assertThat(status(voided(byManager), cashier, null)).isEqualTo(403);
    assertThat(
            JsonPath.<Boolean>read(read(list(order), cashier), "$.items[0].serials[0].removable"))
        .isFalse();
    var old = UUID.randomUUID();
    ok(serial(order, old), cashier, body(phone, "SN-2"));
    asAdmin()
        .sql("update warranty set recorded_at = now() - interval '16 minutes' where id = ?")
        .param(old)
        .update();
    assertThat(status(voided(old), cashier, null)).isEqualTo(403);
    ok(voided(old), manager, null);

    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      var other = member(role, shop.store1());
      assertThat(status(get(list(order)), other, null)).as(role).isEqualTo(403);
      assertThat(status(serial(order, UUID.randomUUID()), other, body(phone, "SN-3")))
          .as(role)
          .isEqualTo(403);
      assertThat(status(voided(byManager), other, null)).as(role).isEqualTo(403);
    }
    var elsewhere = "/api/v1/stores/" + shop.store2();
    assertThat(status(get(elsewhere + "/orders/" + order + "/warranties"), shop.owner(), null))
        .isEqualTo(404);
    assertThat(status(put(elsewhere + "/warranties/" + byManager + "/voided"), shop.owner(), null))
        .isEqualTo(404);

    shop = openShop();
    assertThat(status(get(list(order)), shop.owner(), null)).isEqualTo(404);
    assertThat(status(serial(order, UUID.randomUUID()), shop.owner(), body(phone, "SN-3")))
        .isEqualTo(404);
    assertThat(status(voided(byManager), shop.owner(), null)).isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("warranty"))).isZero();
  }

  /** AC7. */
  @Test
  void theSerialFindsTheSaleWhateverItsAge() throws Exception {
    var order = sell(phone, 1);
    var id = UUID.randomUUID();
    ok(serial(order, id), cashier, body(phone, "ABC-123"));
    var search = "/orders/search?q=abc- 12 3&from=2020-01-01&to=2020-01-31";
    var found = read(inStore(search), cashier);
    assertThat(JsonPath.<List<String>>read(found, "$.orders[*].order.id"))
        .containsExactly(order.toString());
    assertThat(JsonPath.<String>read(found, "$.orders[0].matched[0].name")).isEqualTo("Điện thoại");
    assertThat(JsonPath.<String>read(found, "$.orders[0].matched[0].serial")).isEqualTo("ABC-123");
    ok(voided(id), cashier, null);
    assertThat(JsonPath.<List<Object>>read(read(inStore(search), cashier), "$.orders")).isEmpty();
  }

  /** AC8. */
  @Test
  void onlySingleGoodsCarryAWarranty() throws Exception {
    for (var wrong :
        List.of(
            ", \"warrantyMonths\": 121",
            ", \"warrantyMonths\": -1",
            ", \"warrantyMonths\": 12, \"service\": true",
            ", \"warrantyMonths\": 12, \"pack\": {\"itemId\": \"%s\", \"size\": 2}"
                .formatted(cable))) {
      assertThat(status(put(item(UUID.randomUUID())), shop.owner(), goods("Sai", wrong, null)))
          .as(wrong)
          .isEqualTo(400);
    }
    var order = sell(phone, 1);
    for (var wrong : List.of("ab", "", "a".repeat(49), "số máy")) {
      assertThat(status(serial(order, UUID.randomUUID()), cashier, body(phone, wrong)))
          .as(wrong)
          .isEqualTo(400);
    }
  }

  @Test
  void everyVariantSharesTheWarrantyOfItsProduct() throws Exception {
    var black = UUID.randomUUID();
    var white = UUID.randomUUID();
    var product = "/api/v1/menu/products/" + UUID.randomUUID();
    var phones =
        """
        {"categoryId": "%s", "name": "Máy X", "position": 0, "active": true, "unit": "cái",
         "axes": ["Màu"], "warrantyMonths": 24, "variants": [
           {"id": "%s", "values": ["Đen"], "price": 100000, "barcodes": [], "active": true},
           {"id": "%s", "values": ["Trắng"], "price": 80000, "barcodes": [], "active": true}]}\
        """
            .formatted(category, black, white);
    ok(put(product), shop.owner(), phones);
    ok(put(product), shop.owner(), phones);
    assertThat(number(read("/api/v1/menu", shop.owner()), "$.products[0].warrantyMonths"))
        .isEqualTo(24);
    var sold = read(list(sell(white, 2)), cashier);
    assertThat(number(sold, "$.items[0].months")).isEqualTo(24);
    assertThat(number(sold, "$.items[0].quantity")).isEqualTo(2);
  }

  /** AC11. */
  @Test
  void serialsFollowTheMachinesToAnotherBill() throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"Trệt\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var opened =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            cashier,
            "{\"tableId\": \"" + table + "\"}");
    var main = UUID.fromString(JsonPath.read(opened, "$.orderId"));
    ok(
        put(inStore("/orders/" + main + "/rounds/" + UUID.randomUUID())),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 3}]}".formatted(phone));
    ok(serial(main, UUID.randomUUID()), cashier, body(phone, "SN-1"));
    ok(serial(main, UUID.randomUUID()), cashier, body(phone, "SN-2"));
    var other = UUID.randomUUID();
    ok(put(moves(main, other)), cashier, moving(null, main, 2));
    assertThat(serials(main)).containsExactly("SN-1");
    assertThat(serials(other)).containsExactly("SN-2");
    ok(put(moves(other, UUID.randomUUID())), cashier, moving(main, other, 2));
    assertThat(serials(main)).containsExactly("SN-1", "SN-2");
    assertThat(serials(other)).isEmpty();
  }

  private String moves(UUID from, UUID id) {
    return inStore("/orders/" + from + "/moves/" + id);
  }

  private String moving(UUID to, UUID from, int quantity) throws Exception {
    var line = JsonPath.<String>read(read(inStore("/orders/" + from), cashier), "$.lines[0].id");
    return "{\"toOrderId\": %s, \"lines\": [{\"lineId\": \"%s\", \"quantity\": %d}]}"
        .formatted(to == null ? null : "\"" + to + "\"", line, quantity);
  }

  private long logged(String action) {
    return inTenant(shop.id(), () -> count("audit_log where action = '" + action + "'"));
  }

  private List<String> serials(UUID order) throws Exception {
    return JsonPath.read(read(list(order), cashier), "$.items[*].serials[*].serial");
  }

  private UUID sell(UUID item, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + id)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
            .formatted(item, quantity));
    return id;
  }

  private MockHttpServletRequestBuilder serial(UUID order, UUID id) {
    return put(list(order) + "/" + id);
  }

  private MockHttpServletRequestBuilder voided(UUID id) {
    return put(inStore("/warranties/" + id + "/voided"));
  }

  private String list(UUID order) {
    return inStore("/orders/" + order + "/warranties");
  }

  private static String body(UUID item, String serial) {
    return "{\"itemId\": \"%s\", \"serial\": \"%s\"}".formatted(item, serial);
  }

  private String goods(String name, String more, Integer version) {
    return """
    {"categoryId": "%s", "name": "%s", "price": 5000000, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []%s}, "version": %s}\
    """
        .formatted(category, name, more, version);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }
}

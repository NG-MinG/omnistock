package vn.omnistock.webshop.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1, AC2, AC5–AC8 của docs/specs/CHN-9. */
class ChatOrderIT extends ShopIT {
  private static final String FRONT = "/api/v1/public/shop";
  private static final Instant LATER =
      Instant.now().plus(Duration.ofDays(2)).truncatedTo(ChronoUnit.MINUTES);

  UUID cashier;
  UUID waiter;
  UUID category;
  UUID shirt;
  final String phone = UUID.randomUUID().toString();
  String code;

  @BeforeEach
  void openShopWithChannelPrices() throws Exception {
    cashier = member("CASHIER", shop.store1());
    waiter = member("SELLER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    shirt = goods("Áo", 200_000, "");
    price("FACEBOOK", 180_000);
    price("ZALO", 190_000);
    receive(shirt, 5);
  }

  /** AC1. */
  @Test
  void aLinkBringsItsOwnPriceAndChannel() throws Exception {
    code = JsonPath.read(settings(false, null), "$.code");
    assertThat(shirtPrice("")).isEqualTo(200_000);
    assertThat(shirtPrice("?channel=FACEBOOK")).isEqualTo(180_000);
    assertThat(shirtPrice("?channel=ZALO")).isEqualTo(190_000);
    assertThat(guest(get(FRONT + "/menu?channel=SHOPEE"), phone).getStatus()).isEqualTo(400);
    assertThat(send(UUID.randomUUID(), "SHOPEE", 200_000).getStatus()).isEqualTo(400);
    assertThat(refusal(send(UUID.randomUUID(), "FACEBOOK", 200_000))).startsWith("409");

    var id = UUID.randomUUID();
    ok(send(id, "FACEBOOK", 180_000));
    assertThat(refusal(send(id, "ZALO", 190_000))).isEqualTo("409 ORDER_REUSED");
    assertThat(refusal(send(id, "ZALO", 180_000))).isEqualTo("409 ORDER_REUSED");
    ok(put(order(id) + "/accepted"), cashier, null);
    var sale = sale(id);
    assertThat(JsonPath.<String>read(sale, "$.channel")).isEqualTo("FACEBOOK");
    assertThat(number(sale, "$.total")).isEqualTo(180_000);

    var plain = UUID.randomUUID();
    ok(send(plain, null, 200_000));
    ok(put(order(plain) + "/accepted"), cashier, null);
    assertThat(JsonPath.<String>read(sale(plain), "$.channel")).isEqualTo("WEB");
    var listed = read(inStore("/web-orders"), cashier);
    assertThat(JsonPath.<List<String>>read(listed, "$[*].channel"))
        .containsExactlyInAnyOrder("FACEBOOK", "WEB");
    assertThat(JsonPath.<List<Boolean>>read(listed, "$[*].typed")).containsOnly(false);
  }

  /** AC2. */
  @Test
  void aChannelShowsOnlyWhatIsSoldThere() throws Exception {
    code = JsonPath.read(settings(false, null), "$.code");
    ok(
        put(inStore("/menu/channel-listings")),
        shop.owner(),
        "{\"itemIds\": [\"%s\"], \"channels\": [\"ZALO\"], \"listed\": false}".formatted(shirt));
    assertThat(ok(guest(get(FRONT + "/menu?channel=ZALO"), phone))).doesNotContain("Áo");
    assertThat(ok(guest(get(FRONT + "/menu?channel=FACEBOOK"), phone))).contains("Áo");
    assertThat(refusal(send(UUID.randomUUID(), "ZALO", 190_000)))
        .isEqualTo("409 ITEMS_UNAVAILABLE");
  }

  /** Trang khách chỉ hiện giá thường, nên máy chủ không được lặng lẽ tính giá khác. */
  @Test
  void wholesaleIsOnlyForWhatStaffTypes() throws Exception {
    code = JsonPath.read(settings(false, null), "$.code");
    var socks = goods("Tất", 20_000, "", ", \"tiers\": [{\"from\": 2, \"price\": 15000}]");
    ok(send(UUID.randomUUID(), "FACEBOOK", 40_000, socks, socks));
    var id = UUID.randomUUID();
    ok(put(order(id)), cashier, typed("FACEBOOK", null, 0, null, line(socks, 2, null)));
    assertThat(number(sale(id), "$.total")).isEqualTo(30_000);
  }

  /** AC5: không cần mở trang đặt hàng. */
  @Test
  void aTypedDeliveryBecomesOneSale() throws Exception {
    var id = UUID.randomUUID();
    var body = typed("FACEBOOK", "12 Lê Lợi", 25_000, null, line(shirt, 2, null));
    assertThat(
            overlap(
                "store",
                shop.store1(),
                () -> status(put(order(id)), waiter, body),
                () -> status(put(order(id)), waiter, body)))
        .contains(200);
    var made = ok(put(order(id)), waiter, body);
    assertThat(ok(put(order(id)), waiter, body)).isEqualTo(made);
    assertThat(JsonPath.<Boolean>read(made, "$.typed")).isTrue();
    assertThat(JsonPath.<String>read(made, "$.channel")).isEqualTo("FACEBOOK");
    for (var other :
        List.of(
            typed("ZALO", "12 Lê Lợi", 25_000, null, line(shirt, 2, null)),
            typed("FACEBOOK", "12 Lê Lợi", 20_000, null, line(shirt, 2, null)),
            typed("FACEBOOK", "12 Lê Lợi", 25_000, null, line(shirt, 1, null)))) {
      assertThat(refusal(put(order(id)), waiter, other)).isEqualTo("409 ORDER_REUSED");
    }

    var sale = sale(id);
    assertThat(JsonPath.<String>read(sale, "$.kind")).isEqualTo("DELIVERY");
    assertThat(JsonPath.<String>read(sale, "$.channel")).isEqualTo("FACEBOOK");
    assertThat(number(sale, "$.total")).isEqualTo(385_000);
    assertThat(number(sale, "$.surcharge")).isEqualTo(25_000);
    assertThat(onHand(shirt)).isEqualTo(3);
    assertThat(JsonPath.<List<String>>read(read(inStore("/web-orders"), cashier), "$[*].id"))
        .containsExactly(id.toString());
    assertThat(auditOf("CHAT_ORDER_CREATED"))
        .hasSize(1)
        .allSatisfy(p -> assertThat(p).contains("25000").doesNotContain("Lan", "0901234567", "Lê"));
  }

  @Test
  void weighedGoodsArePricedAndCountedByWeight() throws Exception {
    settings(true, null);
    var pork = goods("Thịt", 150_000, ", \"measure\": \"KILOGRAM\"");
    receive(pork, 2_000);
    var now = UUID.randomUUID();
    ok(put(order(now)), cashier, typed("ZALO", null, 0, null, line(pork, 1, 1_200)));
    assertThat(number(sale(now), "$.total")).isEqualTo(180_000);
    assertThat(onHand(pork)).isEqualTo(800);

    var booked = UUID.randomUUID();
    ok(put(order(booked)), cashier, typed("ZALO", null, 0, LATER, line(pork, 1, 500)));
    assertThat(
            refusal(
                put(order(UUID.randomUUID())),
                cashier,
                typed("ZALO", null, 0, LATER, line(pork, 1, 400))))
        .isEqualTo("409 OUT_OF_STOCK");
    ok(put(order(booked) + "/started"), cashier, null);
    assertThat(onHand(pork)).isEqualTo(300);
  }

  /** AC6. */
  @Test
  void aTypedOrderForLaterWaits() throws Exception {
    settings(true, null);
    for (var bad :
        List.of(Instant.now().minusSeconds(120), Instant.now().plus(Duration.ofDays(31)))) {
      assertThat(
              refusal(
                  put(order(UUID.randomUUID())),
                  cashier,
                  typed("ZALO", null, 0, bad, line(shirt, 1, null))))
          .isEqualTo("400 INVALID_TIME");
    }
    var id = UUID.randomUUID();
    var made = ok(put(order(id)), cashier, typed("ZALO", null, 0, LATER, line(shirt, 4, null)));
    assertThat(JsonPath.<String>read(made, "$.state")).isEqualTo("ACCEPTED");
    assertThat(status(get(inStore("/orders/" + id)), cashier, null)).isEqualTo(404);
    assertThat(onHand(shirt)).isEqualTo(5);
    assertThat(
            refusal(
                put(order(UUID.randomUUID())),
                cashier,
                typed("FACEBOOK", null, 0, LATER, line(shirt, 2, null))))
        .isEqualTo("409 OUT_OF_STOCK");
    price("ZALO", 250_000);
    ok(put(order(id) + "/started"), cashier, null);
    assertThat(number(sale(id), "$.total")).isEqualTo(760_000);

    var gone = UUID.randomUUID();
    ok(put(order(gone)), cashier, typed("ZALO", null, 0, LATER, line(shirt, 1, null)));
    ok(put(order(gone) + "/rejected"), cashier, "{\"reason\": \"Khách đổi ý\"}");
    ok(put(order(UUID.randomUUID())), cashier, typed("ZALO", null, 0, LATER, line(shirt, 1, null)));
  }

  /** AC7. */
  @Test
  void onlyTheDeskTypesAndThePriceIsNeverTheirs() throws Exception {
    var body = typed("ZALO", null, 0, null, line(shirt, 1, null));
    for (var role : List.of("WAREHOUSE", "DRIVER")) {
      assertThat(status(put(order(UUID.randomUUID())), member(role, shop.store1()), body))
          .isEqualTo(403);
    }
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/web-orders/" + UUID.randomUUID();
    assertThat(status(put(elsewhere), cashier, body)).isEqualTo(404);

    var id = UUID.randomUUID();
    ok(
        put(order(id)),
        cashier,
        body.replace("\"deliveryFee\"", "\"total\": 1, \"unitPrice\": 1, \"deliveryFee\"")
            .replace("\"quantity\"", "\"unitPrice\": 1, \"quantity\""));
    assertThat(number(sale(id), "$.total")).isEqualTo(190_000);

    for (var bad :
        List.of(
            typed("WEB", null, 0, null, line(shirt, 1, null)),
            typed("SHOPEE", null, 0, null, line(shirt, 1, null)),
            typed("ZALO", null, 10_000, null, line(shirt, 1, null)),
            typed("ZALO", "12 Lê Lợi", -1, null, line(shirt, 1, null)),
            typed("ZALO", null, 0, null, line(shirt, 0, null)),
            body.replace("0901234567", "abc"))) {
      assertThat(status(put(order(UUID.randomUUID())), cashier, bad)).as(bad).isEqualTo(400);
    }

    var mine = order(id);
    shop = openShop();
    assertThat(status(put(mine + "/started"), shop.owner(), null)).isEqualTo(404);
  }

  /** AC8. */
  @Test
  void guestsNeverSeeWhatStaffTyped() throws Exception {
    code = JsonPath.read(settings(false, null), "$.code");
    var id = UUID.randomUUID();
    ok(put(order(id)), cashier, typed("ZALO", null, 0, LATER, line(shirt, 1, null)));
    assertThat(ok(guest(get(FRONT + "/orders"), phone))).isEqualTo("[]");
    assertThat(guest(put(FRONT + "/orders/" + id + "/cancelled"), phone).getStatus())
        .isEqualTo(404);
    assertThat(refusal(send(id, "ZALO", 190_000))).isEqualTo("409 ORDER_REUSED");
  }

  // ---

  private String order(UUID id) {
    return inStore("/web-orders/" + id);
  }

  private String sale(UUID id) throws Exception {
    return read(inStore("/orders/" + id), cashier);
  }

  private int shirtPrice(String query) throws Exception {
    return JsonPath.<List<Integer>>read(
            ok(guest(get(FRONT + "/menu" + query), phone)),
            "$.categories[*].items[?(@.id=='" + shirt + "')].price")
        .getFirst();
  }

  private MockHttpServletResponse send(UUID id, String channel, long total) throws Exception {
    return send(id, channel, total, shirt);
  }

  private MockHttpServletResponse send(UUID id, String channel, long total, UUID... items)
      throws Exception {
    var lines =
        Stream.of(items)
            .map("{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}"::formatted)
            .collect(Collectors.joining(","));
    return guest(
        put(FRONT + "/orders/" + id)
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                """
                {"name": "Chị Lan", "phone": "0901234567", "channel": %s, "total": %d,
                 "lines": [%s]}\
                """
                    .formatted(quoted(channel), total, lines)),
        phone);
  }

  private static String typed(String channel, String address, long fee, Instant due, String line) {
    return """
    {"channel": "%s", "name": "Chị Lan", "phone": "0901234567", "address": %s,
     "deliveryFee": %d, "dueAt": %s, "lines": [%s]}\
    """
        .formatted(channel, quoted(address), fee, quoted(due), line);
  }

  private static String line(UUID item, int quantity, Integer measured) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d, \"measured\": %s}"
        .formatted(item, quantity, measured);
  }

  private UUID goods(String name, long price, String extra) throws Exception {
    return goods(name, price, extra, "");
  }

  private UUID goods(String name, long price, String extra, String tiers) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "%s", "barcodes": []%s}%s}\
        """
            .formatted(category, name, price, extra.isEmpty() ? "cái" : "kg", tiers, extra));
    return id;
  }

  private void price(String channel, long price) throws Exception {
    ok(
        put("/api/v1/menu/items/" + shirt + "/channel-prices/" + channel),
        shop.owner(),
        "{\"price\": " + price + "}");
  }

  private void receive(UUID item, int quantity) throws Exception {
    ok(
        put(inStore("/stock-documents/" + UUID.randomUUID())),
        shop.owner(),
        """
        {"kind": "RECEIPT", "lines": [{"stockItemId": "%s", "quantity": %d}]}\
        """
            .formatted(item, quantity));
  }

  private long onHand(UUID item) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select on_hand from stock_level where stock_item_id = ?")
                .param(item)
                .query(Long.class)
                .single());
  }

  private List<String> auditOf(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select payload::text from audit_log where action = ?")
                .param(action)
                .query(String.class)
                .list());
  }

  private String settings(boolean checkStock, Integer version) throws Exception {
    return ok(
        put(inStore("/web-shop")),
        shop.owner(),
        """
        {"accepting": true, "opensAt": 0, "closesAt": 1440, "pickup": true, "delivery": false,
         "leadMinutes": 30, "minTotal": 0, "checkStock": %s,
         "zones": [], "feeBy": "ZONE", "distanceFees": [], "version": %s}\
        """
            .formatted(checkStock, version));
  }

  private MockHttpServletResponse guest(MockHttpServletRequestBuilder request, String who)
      throws Exception {
    return mvc.perform(request.header("X-Shop-Code", code).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String ok(MockHttpServletResponse response) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }

  private static String quoted(Object value) {
    return value == null ? null : "\"" + value + "\"";
  }
}

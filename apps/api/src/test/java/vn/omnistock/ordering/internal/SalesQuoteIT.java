package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC10 của docs/specs/ORD-9. */
class SalesQuoteIT extends ShopIT {
  static final LocalDate TODAY = BusinessDay.of(Instant.now());

  UUID cashier;
  UUID manager;
  UUID category;
  UUID cement;
  UUID trowel;
  UUID shift;

  @BeforeEach
  void openYard() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Vật liệu\", \"position\": 0, \"active\": true}");
    cement = UUID.randomUUID();
    trowel = UUID.randomUUID();
    ok(put(item(cement)), shop.owner(), goods("Xi măng", 95_000, null));
    ok(put(item(trowel)), shop.owner(), goods("Bay trát", 45_000, null));
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  /** AC1. */
  @Test
  void stockAndSalesMoveOnlyWithEachTrip() throws Exception {
    var quote = quoted(cashier, line(cement, 50, null));
    assertThat(onHand(cement)).isZero();
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isZero();
    assertThat(state(quote)).isEqualTo("WAITING");
    assertThat(number(view(quote), "$.total")).isEqualTo(4_750_000);

    var first = deliver(quote, take(cement, 30));
    finish(first);
    assertThat(onHand(cement)).isEqualTo(-30);
    assertThat(state(quote)).isEqualTo("PARTLY");
    assertThat(number(view(quote), "$.lines[0].delivered")).isEqualTo(30);
    assertThat(number(view(quote), "$.delivered")).isEqualTo(2_850_000);

    finish(deliver(quote, take(cement, 20)));
    assertThat(onHand(cement)).isEqualTo(-50);
    assertThat(state(quote)).isEqualTo("DONE");
    assertThat(JsonPath.<List<Object>>read(view(quote), "$.orders")).hasSize(2);
    var order = read(inStore("/orders/" + first), cashier);
    assertThat(JsonPath.<String>read(order, "$.quoteId")).isEqualTo(quote.toString());
    assertThat(JsonPath.<String>read(order, "$.label")).endsWith("Nhà anh Tư");
  }

  /** AC2. */
  @Test
  void thePromisedPriceOutlivesAPriceRise() throws Exception {
    var quote = quoted(manager, line(cement, 50, 90_000L));
    ok(put(item(cement)), shop.owner(), goods("Xi măng", 120_000, 0));
    var order = deliver(quote, take(cement, 10), take(trowel, 1));
    assertThat(JsonPath.<List<Integer>>read(order(order), "$.lines[*].unitPrice"))
        .containsExactly(90_000, 45_000);
    // Hàng rẻ đi vẫn theo giá đã hứa: hai bên đã thống nhất một con số.
    ok(put(item(cement)), shop.owner(), goods("Xi măng", 80_000, 1));
    assertThat(number(order(deliver(quote, take(cement, 1))), "$.total")).isEqualTo(90_000);
  }

  /** AC3. */
  @Test
  void neverDeliversMoreThanPromised() throws Exception {
    var quote = quoted(cashier, line(cement, 50, null));
    deliver(quote, take(cement, 45));
    assertThat(refusal(put(sale()), cashier, trip(quote, null, take(cement, 6))))
        .isEqualTo("409 QUOTE_EXCEEDED");
    assertThat(refusal(put(sale()), cashier, trip(quote, null, take(cement, 3), take(cement, 3))))
        .isEqualTo("409 QUOTE_EXCEEDED");
    assertThat(refusal(put(sale()), cashier, trip(quote, null, take(trowel, 1))))
        .isEqualTo("409 QUOTE_UNUSED");

    assertThat(
            overlap(
                "sales_quote",
                quote,
                () -> status(put(sale()), cashier, trip(quote, null, take(cement, 5))),
                () -> status(put(sale()), manager, trip(quote, null, take(cement, 5)))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(number(view(quote), "$.lines[0].delivered")).isEqualTo(50);
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isEqualTo(2);
  }

  /** Gạch bán hàng nghìn viên một chuyến; mặt hàng gọi tại bàn thì không. */
  @Test
  void onlyTheCounterSellsByTheThousand() throws Exception {
    var quote = quoted(cashier, line(cement, 20_000, null));
    var order = deliver(quote, take(cement, 8_000));
    assertThat(number(order(order), "$.total")).isEqualTo(760_000_000);
    assertThat(number(view(quote), "$.lines[0].delivered")).isEqualTo(8_000);
    finish(order);
    assertThat(onHand(cement)).isEqualTo(-8_000);
    var lines = "{\"lines\": [%s]}";
    var takeaway = put(inStore("/takeaways/" + UUID.randomUUID()));
    assertThat(status(takeaway, cashier, lines.formatted(take(cement, 1_000)))).isEqualTo(400);
  }

  /** AC4. */
  @Test
  void onlyWhoSetsPricesMayPromiseLess() throws Exception {
    assertThat(status(put(quote()), cashier, body(line(cement, 50, 90_000L)))).isEqualTo(403);
    assertThat(refusal(put(quote()), manager, body(line(cement, 50, 96_000L))))
        .isEqualTo("409 QUOTE_ABOVE_LIST");
    quoted(manager, line(cement, 50, 90_000L));
    assertThat(logs("QUOTE_PRICE_LOWERED"))
        .hasSize(1)
        .first()
        .asString()
        .contains("95000", "90000");
    quoted(cashier, line(cement, 50, null));
    assertThat(logs("QUOTE_PRICE_LOWERED")).hasSize(1);

    ok(
        put("/api/v1/settings"),
        shop.owner(),
        "{\"changes\": [{\"name\": \"MANAGER_PRICES\", \"value\": 0}]}");
    assertThat(refusal(put(quote()), manager, body(line(cement, 50, 90_000L))))
        .isEqualTo("409 PRICE_BY_OWNER");
    quoted(shop.owner(), line(cement, 50, 90_000L));
  }

  /** AC5. */
  @Test
  void aQuoteExpiresUnlessItHasStarted() throws Exception {
    var untouched = quoted(cashier, line(cement, 50, null));
    var started = quoted(cashier, line(cement, 50, null));
    deliver(started, take(cement, 1));
    asAdmin().sql("update sales_quote set valid_until = valid_until - 30").update();
    assertThat(state(untouched)).isEqualTo("EXPIRED");
    assertThat(refusal(put(sale()), cashier, trip(untouched, null, take(cement, 1))))
        .isEqualTo("409 QUOTE_EXPIRED");
    deliver(started, take(cement, 1));

    var longer = "{\"validUntil\": \"" + TODAY.plusDays(5) + "\"}";
    assertThat(status(put(quote(untouched) + "/valid-until"), cashier, longer)).isEqualTo(403);
    ok(put(quote(untouched) + "/valid-until"), manager, longer);
    ok(put(quote(untouched) + "/valid-until"), manager, longer);
    assertThat(logs("QUOTE_EXTENDED")).hasSize(1);
    deliver(untouched, take(cement, 1));

    ok(put(quote(started) + "/closed"), cashier, null);
    ok(put(quote(started) + "/closed"), cashier, null);
    assertThat(logs("QUOTE_CLOSED")).hasSize(1);
    assertThat(state(started)).isEqualTo("CLOSED");
    assertThat(refusal(put(sale()), cashier, trip(started, null, take(cement, 1))))
        .isEqualTo("409 QUOTE_CLOSED");
    assertThat(refusal(put(quote(started) + "/valid-until"), manager, longer))
        .isEqualTo("409 QUOTE_CLOSED");
  }

  @Test
  void aQuoteHoldsForNinetyDaysAtMost() throws Exception {
    var tooLong = body(line(cement, 1, null)).replace(until(), TODAY.plusDays(91).toString());
    assertThat(refusal(put(quote()), cashier, tooLong)).endsWith("BAD_VALID_UNTIL");
    var past = tooLong.replace(TODAY.plusDays(91).toString(), TODAY.minusDays(1).toString());
    assertThat(refusal(put(quote()), cashier, past)).endsWith("BAD_VALID_UNTIL");
    assertThat(status(put(quote()), cashier, body(line(cement, 1, null), line(cement, 2, null))))
        .isEqualTo(400);
  }

  /** AC6. */
  @Test
  void sendingAgainAddsNothing() throws Exception {
    var id = UUID.randomUUID();
    ok(put(quote(id)), cashier, body(line(cement, 50, null)));
    ok(put(quote(id)), cashier, body(line(cement, 50, null)));
    assertThat(inTenant(shop.id(), () -> count("sales_quote_line"))).isEqualTo(1);
    assertThat(refusal(put(quote(id)), cashier, body(line(cement, 51, null))))
        .isEqualTo("409 QUOTE_REUSED");

    var sale = sale();
    ok(put(sale), cashier, trip(id, null, take(cement, 50)));
    ok(put(sale), cashier, trip(id, null, take(cement, 50)));
    assertThat(number(view(id), "$.lines[0].delivered")).isEqualTo(50);
    assertThat(refusal(put(sale), cashier, "{\"lines\": [%s]}".formatted(take(cement, 50))))
        .isEqualTo("409 ORDER_REUSED");
  }

  /** AC7. */
  @Test
  void cancellingATripGivesItBack() throws Exception {
    var quote = quoted(cashier, line(cement, 50, null));
    var order = deliver(quote, take(cement, 50));
    var request = UUID.randomUUID();
    ok(
        put(
            inStore(
                "/order-lines/"
                    + JsonPath.<String>read(order(order), "$.lines[0].id")
                    + "/cancel-requests/"
                    + request)),
        cashier,
        "{\"quantity\": 20, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, "{\"approve\": true}");
    assertThat(number(view(quote), "$.lines[0].delivered")).isEqualTo(30);
    deliver(quote, take(cement, 20));
    assertThat(state(quote)).isEqualTo("DONE");
  }

  /** AC8. */
  @Test
  void aNamedQuoteIsSoldOnlyToThatCustomer() throws Exception {
    var tu = customer("Anh Tư", "0901234567");
    var lan = customer("Chị Lan", "0907654321");
    var quote = UUID.randomUUID();
    ok(
        put(quote(quote)),
        cashier,
        body(line(cement, 50, null))
            .replace("\"customerId\": null", "\"customerId\": \"" + tu + "\""));
    assertThat(JsonPath.<String>read(view(quote), "$.customerName")).isEqualTo("Anh Tư");
    for (var wrong : new @Nullable UUID[] {null, lan}) {
      assertThat(refusal(put(sale()), cashier, trip(quote, wrong, take(cement, 1))))
          .isEqualTo("409 QUOTE_BUYER");
    }
    ok(put(sale()), cashier, trip(quote, tu, take(cement, 1)));
  }

  /** AC9. */
  @Test
  void othersNeitherSeeNorUseIt() throws Exception {
    var quote = quoted(cashier, line(cement, 50, null));
    for (var role : List.of("WAREHOUSE", "SELLER")) {
      var person = member(role, shop.store1());
      assertThat(status(get(inStore("/quotes")), person, null)).as(role).isEqualTo(403);
      assertThat(status(put(quote()), person, body(line(cement, 1, null)))).isEqualTo(403);
    }
    var elsewhere = "/api/v1/stores/" + shop.store2();
    assertThat(status(get(elsewhere + "/quotes/" + quote), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(elsewhere + "/counter-sales/" + UUID.randomUUID()),
                shop.owner(),
                trip(quote, null, take(cement, 1))))
        .isEqualTo(404);
    shop = openShop();
    assertThat(status(get(quote(quote)), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(quote(quote) + "/closed"), shop.owner(), null)).isEqualTo(404);
    assertThat(JsonPath.<List<Object>>read(read(inStore("/quotes"), shop.owner()), "$")).isEmpty();
  }

  /** AC10. */
  @Test
  void listingCostsTheSameForMany() throws Exception {
    deliver(quoted(cashier, line(cement, 50, null)), take(cement, 1));
    long one = statementsFor(() -> read(inStore("/quotes"), cashier));
    for (int i = 0; i < 4; i++) {
      deliver(quoted(cashier, line(cement, 50, null), line(trowel, 2, null)), take(cement, 1));
    }
    assertThat(statementsFor(() -> read(inStore("/quotes"), cashier))).isEqualTo(one);
    var list = read(inStore("/quotes"), cashier);
    assertThat(JsonPath.<List<Integer>>read(list, "$[*].number")).containsExactly(5, 4, 3, 2, 1);
    assertThat(JsonPath.<List<String>>read(list, "$[*].state")).containsOnly("PARTLY");
  }

  /** AC11: tiền trả trừ khoản cũ trước, hàng trả lại trừ đúng đơn, cộng lại bằng số đang nợ. */
  @Test
  void splitsADebtBySite() throws Exception {
    var tu = customer("Anh Tư", "0901234567", 100_000_000);
    assertThat(siteDebts(tu)).isEmpty();
    ok(
        put("/api/v1/customers/" + tu + "/adjustments/" + UUID.randomUUID()),
        shop.owner(),
        "{\"storeId\": \"%s\", \"amount\": 300000, \"note\": \"Nợ sổ cũ\"}"
            .formatted(shop.store1()));
    assertThat(siteDebts(tu)).as("chưa có công trình nào").isEmpty();
    var house = quotedFor(tu, "Nhà quận 7");
    var shed = quotedFor(tu, "Kho Bình Tân");
    owe(tu, house, 10);
    var returned = owe(tu, shed, 4);
    owe(tu, quotedFor(tu, "nhà quận 7"), 2);
    assertThat(siteDebts(tu))
        .containsExactly("Nhà quận 7 1140000 2", "Kho Bình Tân 380000 1", "null 300000 0");

    ok(
        put(inStore("/shifts/" + shift + "/debt-payments/" + UUID.randomUUID())),
        cashier,
        "{\"customerId\": \"%s\", \"amount\": 500000}".formatted(tu));
    assertThat(siteDebts(tu)).containsExactly("Nhà quận 7 940000 2", "Kho Bình Tân 380000 1");

    var ticket = inStore("/orders/" + returned + "/returns/" + UUID.randomUUID());
    ok(
        put(ticket),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": 95000, "exchange": []}\
        """
            .formatted(JsonPath.<String>read(order(returned), "$.lines[0].id")));
    ok(put(ticket.replace("/orders/" + returned, "") + "/decision"), manager, APPROVE);
    assertThat(siteDebts(tu)).containsExactly("Nhà quận 7 940000 2", "Kho Bình Tân 285000 1");

    assertThat(status(get(sitePath(tu)), cashier, null)).isEqualTo(403);
    shop = openShop();
    assertThat(status(get(sitePath(tu)), shop.owner(), null)).isEqualTo(404);
  }

  // ---

  private static final String APPROVE = "{\"approve\": true}";

  private static String sitePath(UUID customer) {
    return "/api/v1/customers/" + customer + "/site-debts";
  }

  /** Mỗi dòng: tên công trình, số nợ, số đơn. */
  private List<String> siteDebts(UUID customer) throws Exception {
    return JsonPath.<List<Map<String, Object>>>read(read(sitePath(customer), manager), "$").stream()
        .map(d -> d.get("site") + " " + d.get("debt") + " " + d.get("orders"))
        .toList();
  }

  private UUID quotedFor(UUID customer, String site) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(quote(id)),
        cashier,
        body(line(cement, 50, null))
            .replace("\"customerId\": null", "\"customerId\": \"" + customer + "\"")
            .replace("Nhà anh Tư", site));
    return id;
  }

  private UUID owe(UUID customer, UUID quote, int quantity) throws Exception {
    var order =
        UUID.fromString(
            JsonPath.read(
                ok(put(sale()), cashier, trip(quote, customer, take(cement, quantity))), "$.id"));
    ok(
        put(inStore("/orders/" + order + "/credits/" + UUID.randomUUID())),
        cashier,
        "{\"customerId\": \"%s\", \"amount\": %d}".formatted(customer, quantity * 95_000L));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
    return order;
  }

  private UUID quoted(UUID by, String... lines) throws Exception {
    var id = UUID.randomUUID();
    ok(put(quote(id)), by, body(lines));
    return id;
  }

  private UUID deliver(UUID quote, String... lines) throws Exception {
    return UUID.fromString(
        JsonPath.read(ok(put(sale()), cashier, trip(quote, null, lines)), "$.id"));
  }

  private void finish(UUID order) throws Exception {
    long due = number(order(order), "$.due");
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
  }

  private UUID customer(String name, String phone) throws Exception {
    return customer(name, phone, 0);
  }

  private UUID customer(String name, String phone, long limit) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/customers/" + id),
        shop.owner(),
        """
        {"name": "%s", "phone": "%s", "marketing": false, "creditLimit": %d, "creditDays": 30}\
        """
            .formatted(name, phone, limit));
    return id;
  }

  private String order(UUID order) throws Exception {
    return read(inStore("/orders/" + order), cashier);
  }

  private String view(UUID quote) throws Exception {
    return read(quote(quote), cashier);
  }

  private String state(UUID quote) throws Exception {
    return JsonPath.read(view(quote), "$.state");
  }

  private long onHand(UUID stocked) throws Exception {
    var found =
        JsonPath.<List<Number>>read(
            read(inStore("/stock"), shop.owner()), "$[?(@.id=='" + stocked + "')].onHand");
    return found.isEmpty() ? 0 : found.getFirst().longValue();
  }

  private List<String> logs(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select payload::text from audit_log where action = ? order by seq")
                .param(action)
                .query(String.class)
                .list());
  }

  private String goods(String name, long price, @Nullable Integer version) {
    return """
    {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
     "optionGroupIds": [], "version": %s, "goods": {"unit": "cái", "barcodes": []}}\
    """
        .formatted(category, name, price, version);
  }

  private static String item(UUID id) {
    return "/api/v1/menu/items/" + id;
  }

  private String quote() {
    return quote(UUID.randomUUID());
  }

  private String quote(UUID id) {
    return inStore("/quotes/" + id);
  }

  private String sale() {
    return inStore("/counter-sales/" + UUID.randomUUID());
  }

  private static String until() {
    return TODAY.plusDays(7).toString();
  }

  private static String body(String... lines) {
    return """
    {"title": "Nhà anh Tư", "customerId": null, "validUntil": "%s", "lines": [%s]}\
    """
        .formatted(until(), String.join(",", lines));
  }

  private static String line(UUID item, int quantity, @Nullable Long price) {
    return "{\"itemId\": \"%s\", \"quantity\": %d, \"price\": %s}".formatted(item, quantity, price);
  }

  private static String take(UUID item, int quantity) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}".formatted(item, quantity);
  }

  private static String trip(UUID quote, @Nullable UUID customer, String... lines) {
    return "{\"quoteId\": \"%s\", \"customerId\": %s, \"lines\": [%s]}"
        .formatted(
            quote, customer == null ? null : "\"" + customer + "\"", String.join(",", lines));
  }
}

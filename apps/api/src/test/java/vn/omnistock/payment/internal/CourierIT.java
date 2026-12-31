package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** docs/specs/PAY-7-don-vi-giao-hang. Áo giá 200.000, bán qua Facebook, gửi đơn vị giao hàng. */
class CourierIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  UUID cashier;
  UUID manager;
  UUID item;
  UUID shift;
  UUID fast;
  UUID slow;

  @BeforeEach
  void openCounter() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    var category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    item = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + item),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Áo", "price": 200000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category));
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    fast = courier("Giao Nhanh");
    slow = courier("Giao Chậm");
  }

  @Test
  void theListIsSharedAndOnlyManagersChangeIt() throws Exception {
    var id = UUID.randomUUID();
    assertThat(refusal(put("/api/v1/couriers/" + id), manager, named("giao nhanh", null)))
        .isEqualTo("409 NAME_TAKEN");
    assertThat(status(put("/api/v1/couriers/" + id), cashier, named("Anh Tư", null)))
        .isEqualTo(403);
    var made = ok(put("/api/v1/couriers/" + id), manager, named("Anh Tư", null));
    assertThat(ok(put("/api/v1/couriers/" + id), manager, named("Anh Tư", null))).isEqualTo(made);
    assertThat(refusal(put("/api/v1/couriers/" + id), manager, named("Anh Năm", 9)))
        .isEqualTo("409 EDIT_CONFLICT");

    var waiter = member("WAITER", shop.store2());
    var seen = read("/api/v1/couriers", waiter);
    assertThat(JsonPath.<List<String>>read(seen, "$[*].name"))
        .containsExactlyInAnyOrder("Anh Tư", "Giao Chậm", "Giao Nhanh");
    assertThat(JsonPath.<List<String>>read(seen, "$[*].phone")).containsOnlyNulls();
    assertThat(JsonPath.<List<String>>read(read("/api/v1/couriers", cashier), "$[*].phone"))
        .containsOnly("0900000001");
    for (var role : List.of("KITCHEN", "WAREHOUSE", "DRIVER")) {
      assertThat(status(get("/api/v1/couriers"), member(role, shop.store1()), null)).isEqualTo(403);
    }
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where action = 'COURIER_CREATED' and payload::text like '%Anh%'")))
        .isZero();
  }

  @Test
  void theCourierHoldsTheMoneyNotTheDrawer() throws Exception {
    var order = facebook(1);
    var id = UUID.randomUUID();
    ok(put(byCourier(order, id)), cashier, pay(fast, "vd-001", 200_000));
    ok(put(byCourier(order, id)), cashier, pay(fast, "VD-001", 200_000));
    assertThat(refusal(put(byCourier(order, id)), cashier, pay(slow, "VD-001", 200_000)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(refusal(put(byCourier(order, UUID.randomUUID())), cashier, pay(fast, null, 1)))
        .isEqualTo("409 OVERPAID");
    ok(put(sale(order) + "/handed-over"), cashier, null);
    var payments = read(inStore("/orders/" + order + "/payments"), cashier);
    assertThat(JsonPath.<String>read(payments, "$[0].method")).isEqualTo("COURIER");
    assertThat(JsonPath.<String>read(payments, "$[0].courier")).isEqualTo("Giao Nhanh");
    assertThat(JsonPath.<String>read(payments, "$[0].courierCode")).isEqualTo("VD-001");

    var second = facebook(1);
    assertThat(
            refusal(put(byCourier(second, UUID.randomUUID())), manager, pay(fast, null, 200_000)))
        .isEqualTo("409 NO_OPEN_SHIFT");
    assertThat(
            status(
                put(byCourier(second, UUID.randomUUID())),
                cashier,
                pay(UUID.randomUUID(), null, 200_000)))
        .isEqualTo(404);
    assertThat(status(put(byCourier(second, UUID.randomUUID())), cashier, pay(fast, "a b", 1)))
        .isEqualTo(400);

    var result = ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    assertThat(number(result, "$.result.byChannel")).isEqualTo(200_000);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.difference")).isZero();
    var accounts = read(inStore("/channel-accounts"), manager);
    assertThat(JsonPath.<String>read(accounts, "$[0].courier")).isEqualTo("Giao Nhanh");
    assertThat(JsonPath.<String>read(accounts, "$[0].account")).isEqualTo(fast.toString());
    assertThat(number(accounts, "$[0].owed")).isEqualTo(200_000);
  }

  @Test
  void ordersAtATableAndOnMarketplacesAreNotShipped() throws Exception {
    var market = UUID.randomUUID();
    ok(put(sale(market)), cashier, order("SHOPEE", "A123", 1));
    assertThat(
            refusal(put(byCourier(market, UUID.randomUUID())), cashier, pay(fast, null, 200_000)))
        .isEqualTo("409 COURIER_NOT_ALLOWED");

    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"T1\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), cashier, "{\"tableId\": \"" + table + "\"}");
    var bill = JsonPath.<String>read(opened, "$.orderId");
    assertThat(
            refusal(
                put(byCourier(UUID.fromString(bill), UUID.randomUUID())),
                cashier,
                pay(fast, null, 1)))
        .isEqualTo("409 COURIER_NOT_ALLOWED");
  }

  @Test
  void aTrackingCodeBelongsToOneOrder() throws Exception {
    shipped(fast, "VD1");
    var second = facebook(1);
    assertThat(
            refusal(put(byCourier(second, UUID.randomUUID())), cashier, pay(fast, "vd1", 200_000)))
        .isEqualTo("409 COURIER_CODE_USED");
    ok(put(byCourier(second, UUID.randomUUID())), cashier, pay(slow, "VD1", 200_000));

    var other = member("CASHIER", shop.store1());
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy 2\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        other,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    var third = facebook(1);
    var fourth = facebook(1);
    assertThat(
            overlap(
                "store",
                shop.store1(),
                () ->
                    status(
                        put(byCourier(third, UUID.randomUUID())),
                        cashier,
                        pay(fast, "VD9", 200_000)),
                () ->
                    status(
                        put(byCourier(fourth, UUID.randomUUID())),
                        other,
                        pay(fast, "VD9", 200_000))))
        .containsExactlyInAnyOrder(204, 409);
  }

  @Test
  void aPayoutTakesOnlyThatCouriersOrders() throws Exception {
    var first = shipped(fast, "VD1");
    var second = shipped(fast, null);
    var elsewhere = shipped(slow, "VD3");
    var market = UUID.randomUUID();
    ok(put(sale(market)), cashier, order("SHOPEE", "A123", 1));
    ok(
        put(inStore("/orders/" + market + "/channel-payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 200000}");

    var owed = read(inStore("/channel-accounts/" + fast), manager);
    assertThat(JsonPath.<List<String>>read(owed, "$.orders[*].orderId"))
        .containsExactly(first.toString(), second.toString());
    assertThat(JsonPath.<List<String>>read(owed, "$.orders[*].code")).containsExactly("VD1", null);
    assertThat(refusal(put(payout()), manager, paid(400_000, 350_000, first, elsewhere)))
        .isEqualTo("409 PAYOUT_CHANGED");
    assertThat(refusal(put(payout()), manager, paid(400_000, 350_000, first, market)))
        .isEqualTo("409 PAYOUT_CHANGED");
    assertThat(
            status(
                put(payout()),
                manager,
                paid(400_000, 350_000, first, second)
                    .replaceFirst("\\{", "{\"channel\": \"SHOPEE\", ")))
        .isEqualTo(400);

    var path = payout();
    var made = ok(put(path), manager, paid(400_000, 350_000, first, second));
    assertThat(ok(put(path), manager, paid(400_000, 350_000, first, second))).isEqualTo(made);
    assertThat(number(made, "$.fee")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(made, "$.courier")).isEqualTo("Giao Nhanh");
    assertThat(accounts()).containsExactlyInAnyOrder(slow.toString(), "SHOPEE");
    ok(put(path + "/reversal"), manager, "{\"reason\": \"Nhầm kỳ\"}");
    assertThat(accounts()).containsExactlyInAnyOrder(fast.toString(), slow.toString(), "SHOPEE");
    assertThat(number(read(inStore("/channel-accounts"), manager), "$[0].owed")).isEqualTo(400_000);
  }

  @Test
  void aParcelSentBackComesOffWhatTheCourierOwes() throws Exception {
    var order = shipped(fast, "VD1");
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), manager), "$.lines[0].id");
    var ticket = UUID.randomUUID();
    var exchange = "[{\"itemId\": \"%s\", \"quantity\": 1}]".formatted(item);
    assertThat(
            refusal(
                put(inStore("/orders/" + order + "/returns/" + ticket)),
                cashier,
                giveBack(line, exchange)))
        .isEqualTo("409 CHANNEL_NO_EXCHANGE");
    ok(put(inStore("/orders/" + order + "/returns/" + ticket)), cashier, giveBack(line, "[]"));
    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].courier")).isEqualTo("Giao Nhanh");
    assertThat(number(waiting, "$[0].returned.toCustomer")).isZero();
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
    assertThat(accounts()).isEmpty();
    var result = ok(put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": 0}");
    assertThat(number(result, "$.result.expected")).isZero();
  }

  @Test
  void aCourierNoLongerUsedKeepsItsDebt() throws Exception {
    shipped(fast, "VD1");
    ok(
        put("/api/v1/couriers/" + fast),
        manager,
        named("Giao Nhanh", 0).replace("\"active\": true", "\"active\": false"));
    var next = facebook(1);
    assertThat(status(put(byCourier(next, UUID.randomUUID())), cashier, pay(fast, null, 200_000)))
        .isEqualTo(404);
    assertThat(accounts()).containsExactly(fast.toString());
  }

  @Test
  void onlyManagersOfTheStoreSeeTheBook() throws Exception {
    shipped(fast, "VD1");
    var path = "/channel-accounts/" + fast;
    for (var role : List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE", "DRIVER")) {
      assertThat(status(get(inStore(path)), member(role, shop.store1()), null)).isEqualTo(403);
    }
    assertThat(status(get(inStore(path)), member("MANAGER", shop.store2()), null)).isEqualTo(404);
    assertThat(status(get(inStore("/channel-accounts/khong-co")), manager, null)).isEqualTo(404);
    var mine = inStore("");
    var theirs = fast;
    shop = openShop();
    assertThat(status(get(mine + path), shop.owner(), null)).isEqualTo(404);
    assertThat(read(inStore("/channel-accounts/" + theirs), shop.owner()))
        .contains("\"orders\":[]");
    assertThat(read("/api/v1/couriers", shop.owner())).isEqualTo("[]");
  }

  @Test
  void queriesDoNotGrowWithTheNumberOfOrders() throws Exception {
    shipped(fast, "VD0");
    var path = inStore("/channel-accounts/" + fast);
    long one = statementsFor(() -> read(path, manager));
    for (int i = 1; i < 5; i++) {
      shipped(fast, "VD" + i + "X");
    }
    assertThat(statementsFor(() -> read(path, manager))).isEqualTo(one);
  }

  // ---

  /** Mức nhắc của đơn vị giao hàng tách khỏi mức của sàn. */
  @Test
  void ordersUnpaidLongerThanTheShopAllowsAreMarked() throws Exception {
    var order = shipped(fast, "VD-001");
    asAdmin()
        .sql("update channel_entry set at = at - interval '4 days' where order_id = ?")
        .params(order)
        .update();
    var path = inStore("/channel-accounts");
    setting("CHANNEL_LATE", 3);
    assertThat(JsonPath.<Boolean>read(read(path, manager), "$[0].late")).isFalse();
    setting("COURIER_LATE", 3);
    assertThat(JsonPath.<Boolean>read(read(path, manager), "$[0].late")).isTrue();
    assertThat(JsonPath.<Boolean>read(read(path + "/" + fast, manager), "$.orders[0].late"))
        .isTrue();
  }

  private UUID courier(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(put("/api/v1/couriers/" + id), manager, named(name, null));
    return id;
  }

  private static String named(String name, Integer version) {
    return """
    {"name": "%s", "phone": "0900000001", "active": true, "version": %d}\
    """
        .formatted(name, version);
  }

  private String order(String channel, String code, int quantity) {
    return """
    {"channel": "%s", "channelCode": %s, "guest": "Lan",
     "lines": [{"itemId": "%s", "optionIds": [], "quantity": %d}]}\
    """
        .formatted(channel, code == null ? null : "\"" + code + "\"", item, quantity);
  }

  private UUID facebook(int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(sale(id)), cashier, order("FACEBOOK", null, quantity));
    return id;
  }

  /** Đã gửi đi, đơn vị giao hàng đang giữ tiền. */
  private UUID shipped(UUID courier, String code) throws Exception {
    var id = facebook(1);
    ok(put(byCourier(id, UUID.randomUUID())), cashier, pay(courier, code, 200_000));
    ok(put(sale(id) + "/handed-over"), cashier, null);
    return id;
  }

  private static String pay(UUID courier, String code, long amount) {
    return """
    {"courierId": "%s", "courierCode": %s, "amount": %d}\
    """
        .formatted(courier, code == null ? null : "\"" + code + "\"", amount);
  }

  private String giveBack(String line, String exchange) {
    return """
    {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
     "reason": "CHANGED_MIND", "amount": 200000, "exchange": %s}\
    """
        .formatted(line, exchange);
  }

  private String sale(UUID id) {
    return inStore("/counter-sales/" + id);
  }

  private String byCourier(UUID order, UUID id) {
    return inStore("/orders/" + order + "/courier-payments/" + id);
  }

  private String payout() {
    return inStore("/channel-payouts/" + UUID.randomUUID());
  }

  private String paid(long owed, long received, UUID... orders) {
    return """
    {"courierId": "%s", "orderIds": %s, "owed": %d, "received": %d, "paidOn": "%s"}\
    """
        .formatted(
            fast,
            Stream.of(orders).map(o -> "\"" + o + "\"").collect(Collectors.joining(",", "[", "]")),
            owed,
            received,
            BusinessDay.of(Instant.now()));
  }

  private List<String> accounts() throws Exception {
    return JsonPath.read(read(inStore("/channel-accounts"), manager), "$[*].account");
  }
}

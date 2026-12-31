package vn.omnistock.payment.internal;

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

/** Tiêu chí của docs/specs/DIN-5-phu-thu-ban. AC8 ở GuestOrderingIT. */
class TableSurchargeIT extends ShopIT {
  UUID waiter;
  UUID cashier;
  UUID manager;
  UUID pho;
  UUID beer;

  @BeforeEach
  void openShift() throws Exception {
    waiter = member("WAITER", shop.store1());
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    pho = addItem("Phở", 60_000);
    beer = addItem("Bia", 30_000);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  private static final String REASON = "{\"reason\": \"Phòng hỏng máy lạnh\"}";

  @Test
  void surchargeIsAddedAfterDiscountAndFeeAndMustBePaid() throws Exception {
    charge(5);
    var table = open("Phòng 1", 50_000);
    send(table.order(), pho, 2);
    send(table.order(), beer, 1);
    ok(
        put(inStore("/orders/" + table.order() + "/discounts/" + UUID.randomUUID())),
        shop.owner(),
        "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}");
    var bill = view(table.order());
    assertThat(number(bill, "$.surcharge")).isEqualTo(50_000);
    assertThat(number(bill, "$.serviceFee")).isEqualTo(6_750);
    assertThat(number(bill, "$.total")).isEqualTo(191_750);

    serveAll(table.order());
    pay(table.order(), 141_750);
    assertThat(refusal(put(closed(table)), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    pay(table.order(), 50_000);
    ok(put(closed(table)), waiter, null);

    var today = BusinessDay.of(Instant.now());
    var span = "?from=" + today + "&to=" + today;
    var report = read(inStore("/sales-report" + span), manager);
    assertThat(number(report, "$.totals.sales")).isEqualTo(191_750);
    assertThat(number(report, "$.totals.surcharges")).isEqualTo(50_000);
    for (var rows : List.of("days", "hours", "kinds", "staff")) {
      assertThat(number(report, "$." + rows + "[0].sales")).as(rows).isEqualTo(191_750);
    }
    var day = read(inStore("/days/" + today), manager);
    assertThat(number(day, "$.sales.sales")).isEqualTo(191_750);
    assertThat(number(day, "$.sales.surcharges")).isEqualTo(50_000);
    assertThat(number(day, "$.sales.hours[0].sales")).isEqualTo(191_750);
    assertThat(number(read(inStore("/margin-report" + span), manager), "$.sales"))
        .isEqualTo(135_000);
  }

  @Test
  void anOpenBillKeepsTheAmountItStartedWith() throws Exception {
    var room = open("Phòng 1", 50_000);
    send(room.order(), pho, 1);
    ok(put(inStore("/tables/" + room.table())), manager, tableJson("Phòng 1", "80000", 0));
    assertThat(total(room.order())).isEqualTo(110_000);
    pay(room.order(), 110_000);
    serveAll(room.order());
    ok(put(closed(room)), waiter, null);
    var next = openAt(room.table());
    send(next.order(), pho, 1);
    assertThat(total(next.order())).isEqualTo(140_000);
    assertThat(total(room.order())).isEqualTo(110_000);
  }

  @Test
  void nobodyPaysForATableTheyDidNotUse() throws Exception {
    var idle = open("Phòng 1", 50_000);
    assertThat(total(idle.order())).isZero();
    ok(put(closed(idle)), waiter, null);
    assertThat(state(idle.order())).isEqualTo("CANCELLED");

    var left = open("Phòng 2", 50_000);
    send(left.order(), pho, 1);
    assertThat(total(left.order())).isEqualTo(110_000);
    cancelAll(left.order());
    assertThat(total(left.order())).isZero();
    ok(put(closed(left)), waiter, null);
    assertThat(state(left.order())).isEqualTo("CANCELLED");
  }

  @Test
  void splittingAndPouringBackKeepTheTotalOfTheTable() throws Exception {
    var table = open("Phòng 1", 50_000);
    send(table.order(), pho, 3);
    var second = UUID.randomUUID();
    ok(put(move(table.order(), second)), waiter, moving(null, line(table.order(), "Phở"), 1));
    assertThat(total(second)).isEqualTo(60_000);
    assertThat(total(table.order())).isEqualTo(170_000);
    ok(put(move(second, UUID.randomUUID())), waiter, moving(table.order(), line(second, "Phở"), 1));
    assertThat(total(table.order())).isEqualTo(230_000);
  }

  @Test
  void emptyingOnlyTheFirstBillDoesNotDropTheSurcharge() throws Exception {
    var table = open("Phòng 1", 50_000);
    send(table.order(), pho, 1);
    send(table.order(), beer, 1);
    var second = UUID.randomUUID();
    ok(put(move(table.order(), second)), waiter, moving(null, line(table.order(), "Bia"), 1));
    cancelAll(table.order());
    assertThat(total(table.order())).isEqualTo(50_000);
    serveAll(second);
    pay(second, 30_000);
    assertThat(refusal(put(closed(table)), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    pay(table.order(), 50_000);
    ok(put(closed(table)), waiter, null);
    assertThat(state(table.order())).isEqualTo("COMPLETED");
  }

  @Test
  void emptyingEveryBillLeavesNothingToPay() throws Exception {
    var table = open("Phòng 1", 50_000);
    send(table.order(), pho, 1);
    send(table.order(), beer, 1);
    var second = UUID.randomUUID();
    ok(put(move(table.order(), second)), waiter, moving(null, line(table.order(), "Bia"), 1));
    cancelAll(table.order());
    cancelAll(second);
    ok(put(closed(table)), waiter, null);
    assertThat(state(table.order())).isEqualTo("CANCELLED");
  }

  @Test
  void movingOnlyEverAddsTheDifference() throws Exception {
    var table = open("Phòng 1", 50_000);
    var better = table("Phòng 2", 80_000);
    var plain = table("Bàn 3", 0);
    send(table.order(), pho, 1);
    moveTo(table, better);
    moveTo(table, better); // bấm lại
    assertThat(total(table.order())).isEqualTo(140_000);
    moveTo(table, plain);
    assertThat(total(table.order())).isEqualTo(140_000);
    moveTo(table, better);
    assertThat(total(table.order())).isEqualTo(140_000);
  }

  @Test
  void joiningTablesAddsTheirSurcharges() throws Exception {
    var main = open("Phòng 1", 50_000);
    send(main.order(), pho, 1);
    var empty = table("Phòng 2", 80_000);
    join(main, empty, null);
    join(main, empty, null); // bấm lại
    assertThat(total(main.order())).isEqualTo(190_000);

    var other = open("Phòng 3", 20_000);
    send(other.order(), beer, 1);
    join(main, other.table(), other.session());
    assertThat(total(main.order())).isEqualTo(240_000);
    assertThat(total(other.order())).isZero();
  }

  @Test
  void onlyAManagerWaivesItOnceWithAReason() throws Exception {
    var table = open("Phòng 1", 50_000);
    send(table.order(), pho, 1);
    var path = waived(table.order());
    for (var person : List.of(waiter, cashier)) {
      assertThat(status(put(path), person, REASON)).isEqualTo(403);
    }
    assertThat(status(put(path), manager, "{\"reason\": \" \"}")).isEqualTo(400);
    var stranger = openShop();
    assertThat(status(put(path), stranger.owner(), REASON)).as("không thuộc quán").isEqualTo(403);
    var throughOwnStore = path.replace(shop.store1().toString(), shop.store2().toString());
    assertThat(status(put(throughOwnStore), shop.owner(), REASON))
        .as("sai cửa hàng")
        .isEqualTo(404);
    var throughTheirs = path.replace(shop.store1().toString(), stranger.store1().toString());
    assertThat(status(put(throughTheirs), shop.owner(), REASON)).as("quán khác").isEqualTo(404);
    ok(put(path), manager, REASON);
    ok(put(path), manager, REASON);
    assertThat(total(table.order())).isEqualTo(60_000);
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'SURCHARGE_WAIVED'")))
        .isEqualTo(1);

    var paid = open("Phòng 2", 50_000);
    send(paid.order(), pho, 1);
    pay(paid.order(), 110_000);
    assertThat(refusal(put(waived(paid.order())), manager, REASON)).isEqualTo("409 REFUND_FIRST");
    assertThat(total(paid.order())).isEqualTo(110_000);
    serveAll(paid.order());
    ok(put(closed(paid)), waiter, null);
    assertThat(refusal(put(waived(paid.order())), manager, REASON)).isEqualTo("409 ORDER_CLOSED");
  }

  @Test
  void anOlderClientDoesNotWipeTheAmount() throws Exception {
    var room = table("Phòng 1", 50_000);
    for (var bad : List.of("-1", "10000001", "\"x\"")) {
      assertThat(status(put(inStore("/tables/" + room)), manager, tableJson("Phòng 1", bad, 0)))
          .as(bad)
          .isEqualTo(400);
    }
    ok(put(inStore("/tables/" + room)), manager, tableJson("Phòng lớn", "null", 0));
    assertThat(number(read(inStore("/tables"), manager), "$[0].surcharge")).isEqualTo(50_000);
    assertThat(number(read(inStore("/floor"), waiter), "$[0].surcharge")).isEqualTo(50_000);
  }

  private record Table(UUID table, UUID session, UUID order) {}

  private UUID table(String name, long surcharge) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + id)),
        shop.owner(),
        tableJson(name, String.valueOf(surcharge), null));
    return id;
  }

  private static String tableJson(String name, String surcharge, Integer version) {
    return """
    {"area": "A", "name": "%s", "position": 0, "active": true, "surcharge": %s, "version": %s}\
    """
        .formatted(name, surcharge, version);
  }

  private Table open(String name, long surcharge) throws Exception {
    return openAt(table(name, surcharge));
  }

  private Table openAt(UUID table) throws Exception {
    var session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    return new Table(table, session, UUID.fromString(JsonPath.read(opened, "$.orderId")));
  }

  private void moveTo(Table from, UUID table) throws Exception {
    ok(
        put(inStore("/sessions/" + from.session() + "/table")),
        waiter,
        "{\"tableId\": \"%s\"}".formatted(table));
  }

  private void join(Table into, UUID table, UUID session) throws Exception {
    ok(
        put(inStore("/sessions/" + into.session() + "/tables/" + table)),
        waiter,
        "{\"sessionId\": %s, \"oneBill\": true}"
            .formatted(session == null ? "null" : "\"" + session + "\""));
  }

  private void cancelAll(UUID order) throws Exception {
    for (var line : JsonPath.<List<String>>read(view(order), "$.lines[*].id")) {
      var request = UUID.randomUUID();
      ok(
          put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
          waiter,
          "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
      ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, "{\"approve\": true}");
    }
  }

  private long total(UUID order) throws Exception {
    return number(view(order), "$.total");
  }

  private String state(UUID order) throws Exception {
    return JsonPath.read(view(order), "$.status");
  }

  private String waived(UUID order) {
    return inStore("/orders/" + order + "/surcharge-waived");
  }

  private void charge(int percent) throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), percent(String.valueOf(percent)));
  }

  private static String percent(String value) {
    return "{\"percent\": " + value + "}";
  }

  private void send(UUID order, UUID item, int quantity) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        waiter,
        lines(item, quantity));
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
        .formatted(item, quantity);
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), waiter);
  }

  private UUID line(UUID order, String name) throws Exception {
    return UUID.fromString(
        JsonPath.<List<String>>read(view(order), "$.lines[?(@.name == '" + name + "')].id")
            .getFirst());
  }

  private void serveAll(UUID order) throws Exception {
    for (var id : JsonPath.<List<String>>read(view(order), "$.lines[*].id")) {
      ok(put(inStore("/order-lines/" + id + "/status")), waiter, "{\"status\": \"SERVED\"}");
    }
  }

  private void pay(UUID order, long amount) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %1$d, \"tendered\": %1$d}".formatted(amount));
  }

  private String closed(Table table) {
    return inStore("/sessions/" + table.session() + "/closed");
  }

  private String move(UUID from, UUID id) {
    return inStore("/orders/" + from + "/moves/" + id);
  }

  private static String moving(UUID to, UUID line, int quantity) {
    return "{\"toOrderId\": %s, \"lines\": [{\"lineId\": \"%s\", \"quantity\": %d}]}"
        .formatted(to == null ? "null" : "\"" + to + "\"", line, quantity);
  }
}

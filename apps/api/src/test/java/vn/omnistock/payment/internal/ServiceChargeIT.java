package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí của docs/specs/DIN-5. AC2 ở DiscountIT, AC8 ở GuestOrderingIT. */
class ServiceChargeIT extends ShopIT {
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

  @Test
  void theDocumentedExampleComesOutToTheDong() throws Exception {
    charge(5);
    var table = open("Bàn 1");
    send(table.order(), pho, 2);
    send(table.order(), beer, 1);
    ok(
        put(inStore("/orders/" + table.order() + "/discounts/" + UUID.randomUUID())),
        shop.owner(),
        "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}");
    var bill = view(table.order());
    assertThat(number(bill, "$.subtotal")).isEqualTo(150_000);
    assertThat(number(bill, "$.servicePercent")).isEqualTo(5);
    assertThat(number(bill, "$.serviceFee")).isEqualTo(6_750);
    assertThat(number(bill, "$.total")).isEqualTo(141_750);

    serveAll(table.order());
    pay(table.order(), 135_000);
    assertThat(refusal(put(closed(table)), waiter, null)).isEqualTo("409 NOT_FULLY_PAID");
    pay(table.order(), 6_750);
    ok(put(closed(table)), waiter, null);
    assertThat(JsonPath.<String>read(view(table.order()), "$.status")).isEqualTo("COMPLETED");
  }

  @Test
  void anOpenBillKeepsTheRateItStartedWith() throws Exception {
    var before = open("Bàn 1");
    charge(5);
    var during = open("Bàn 2");
    charge(10);
    var after = open("Bàn 3");
    for (var table : List.of(before, during, after)) {
      send(table.order(), pho, 1);
    }
    assertThat(number(view(before.order()), "$.total")).isEqualTo(60_000);
    assertThat(number(view(during.order()), "$.total")).isEqualTo(63_000);
    assertThat(number(view(after.order()), "$.total")).isEqualTo(66_000);
  }

  @Test
  void ordersWithoutATablePayNoFee() throws Exception {
    charge(5);
    var made =
        ok(
            put(inStore("/takeaways/" + UUID.randomUUID())),
            waiter,
            "{\"guest\": \"Lan\", " + lines(pho, 1).substring(1));
    assertThat(number(made, "$.total")).isEqualTo(60_000);
    assertThat(number(made, "$.servicePercent")).isZero();
  }

  @Test
  void splittingAndPouringBackKeepTheTotalOfTheTable() throws Exception {
    charge(5);
    var table = open("Bàn 1");
    send(table.order(), pho, 3);
    send(table.order(), beer, 1);
    long total = number(view(table.order()), "$.total");
    var second = UUID.randomUUID();
    ok(put(move(table.order(), second)), waiter, moving(null, line(table.order(), "Phở"), 1));
    assertThat(number(view(second), "$.total")).isEqualTo(63_000);
    assertThat(number(view(table.order()), "$.total") + number(view(second), "$.total"))
        .isEqualTo(total);
    ok(put(move(second, UUID.randomUUID())), waiter, moving(table.order(), line(second, "Phở"), 1));
    assertThat(number(view(table.order()), "$.total")).isEqualTo(total);
  }

  @Test
  void itemsFromACheaperBillNeverCostMore() throws Exception {
    var old = open("Bàn 1");
    send(old.order(), beer, 1);
    charge(10);
    var current = open("Bàn 2");
    send(current.order(), pho, 1);
    ok(
        put(inStore("/sessions/" + current.session() + "/tables/" + old.table())),
        waiter,
        "{\"sessionId\": \"%s\", \"oneBill\": true}".formatted(old.session()));
    assertThat(number(view(current.order()), "$.servicePercent")).isZero();
    assertThat(number(view(current.order()), "$.total")).isEqualTo(90_000);
  }

  @Test
  void joiningAnEmptyOlderTableDoesNotWaiveTheFee() throws Exception {
    var old = open("Bàn 1");
    charge(10);
    var current = open("Bàn 2");
    send(current.order(), pho, 1);
    ok(
        put(inStore("/sessions/" + current.session() + "/tables/" + old.table())),
        waiter,
        "{\"sessionId\": \"%s\", \"oneBill\": true}".formatted(old.session()));
    assertThat(number(view(current.order()), "$.total")).isEqualTo(66_000);
  }

  @Test
  void discountCannotGoBelowWhatWasPaidIncludingTheFee() throws Exception {
    charge(10);
    var table = open("Bàn 1");
    send(table.order(), pho, 1);
    pay(table.order(), 60_000);
    // Còn 5.000 tiền món và 500 phí: 60.500, vẫn trên số đã thu.
    assertThat(reduce(table.order(), 5_000)).isEqualTo(200);
    var again = open("Bàn 2");
    send(again.order(), pho, 1);
    pay(again.order(), 60_000);
    assertThat(reduce(again.order(), 5_500)).isEqualTo(409); // 54.500 + 5.450
  }

  @Test
  void reportsShowTheFeeApartAndMarginLeavesItOut() throws Exception {
    charge(5);
    var table = open("Bàn 1");
    send(table.order(), pho, 2);
    serveAll(table.order());
    pay(table.order(), 126_000);
    ok(put(closed(table)), waiter, null);

    var today = BusinessDay.of(Instant.now());
    var span = "?from=" + today + "&to=" + today;
    var report = read(inStore("/sales-report" + span), manager);
    assertThat(number(report, "$.totals.sales")).isEqualTo(126_000);
    assertThat(number(report, "$.totals.serviceFees")).isEqualTo(6_000);
    for (var rows : List.of("days", "hours", "kinds", "staff")) {
      assertThat(number(report, "$." + rows + "[0].sales")).as(rows).isEqualTo(126_000);
    }
    var day = read(inStore("/days/" + today), manager);
    assertThat(number(day, "$.sales.sales")).isEqualTo(126_000);
    assertThat(number(day, "$.sales.serviceFees")).isEqualTo(6_000);
    assertThat(number(day, "$.sales.hours[0].sales")).isEqualTo(126_000);
    assertThat(number(read(inStore("/margin-report" + span), manager), "$.sales"))
        .isEqualTo(120_000);
  }

  @Test
  void onlyTheOwnerOfThisStoreSetsAValidRate() throws Exception {
    for (var person : List.of(waiter, cashier, manager)) {
      assertThat(status(put(inStore("/service-charge")), person, percent("5"))).isEqualTo(403);
    }
    for (var bad : List.of("-1", "31", "null", "\"x\"")) {
      assertThat(status(put(inStore("/service-charge")), shop.owner(), percent(bad)))
          .as(bad)
          .isEqualTo(400);
    }
    charge(5);
    charge(5); // bấm lại: không ghi nhật ký lần nữa
    assertThat(
            inTenant(shop.id(), () -> count("audit_log where action = 'SERVICE_CHARGE_CHANGED'")))
        .isEqualTo(1);
    assertThat(number(read(inStore("/service-charge"), waiter), "$.percent")).isEqualTo(5);
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/service-charge";
    assertThat(status(get(elsewhere), manager, null)).isEqualTo(404);
    assertThat(number(read(elsewhere, shop.owner()), "$.percent")).isZero();
    var other = openShop();
    assertThat(
            status(
                put("/api/v1/stores/" + other.store1() + "/service-charge"),
                shop.owner(),
                percent("5")))
        .isEqualTo(404);
  }

  private record Table(UUID table, UUID session, UUID order) {}

  private Table open(String name) throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"%s\", \"position\": 0, \"active\": true}".formatted(name));
    var session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    return new Table(table, session, UUID.fromString(JsonPath.read(opened, "$.orderId")));
  }

  private void charge(int percent) throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), percent(String.valueOf(percent)));
  }

  private static String percent(String value) {
    return "{\"percent\": " + value + "}";
  }

  private int reduce(UUID order, long amount) throws Exception {
    return status(
        put(inStore("/orders/" + order + "/discounts/" + UUID.randomUUID())),
        shop.owner(),
        "{\"amount\": %d, \"reason\": \"PROMOTION\"}".formatted(amount));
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

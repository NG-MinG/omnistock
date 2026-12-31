package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC9 của docs/specs/RPT-1 và AC1–AC8 của docs/specs/EIN-5. */
class SalesReportIT extends ShopIT {
  LocalDate today;
  UUID manager;
  UUID cashier;
  UUID waiter;
  UUID drawer;
  UUID shift;
  UUID pho;
  UUID tea;

  @BeforeEach
  void openShift() throws Exception {
    today = BusinessDay.of(Instant.now());
    manager = member("MANAGER", shop.store1());
    cashier = member("CASHIER", shop.store1());
    waiter = member("WAITER", shop.store1());
    pho = addItem("Phở", 50_000);
    tea = addItem("Trà đá", 5_000);
    drawer = UUID.randomUUID();
    shift = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"Quầy\", \"active\": true, \"version\": null}");
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  @Test
  void oneDayEqualsTheDayScreenAndEveryBreakdownAddsUp() throws Exception {
    sell(waiter, pho, 3);
    sell(cashier, tea, 4);
    var discounted = open(waiter, pho, 2);
    ok(
        put(inStore("/orders/" + discounted + "/rounds/" + UUID.randomUUID())),
        waiter,
        lines(tea, 2));
    ok(
        put(inStore("/orders/" + discounted + "/discounts/" + UUID.randomUUID())),
        manager,
        "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}");
    payAndHandOver(discounted);
    open(waiter, pho, 9);
    var emptied = open(waiter, pho, 1);
    cancelAll(emptied);
    ok(put(handedOver(emptied)), waiter, null);

    var day = read(inStore("/days/" + today), manager);
    var report = report(today, today);
    for (var pair :
        List.of(
            List.of("completedOrders", "orders"),
            List.of("sales", "sales"),
            List.of("discounted", "discounted"),
            List.of("refunded", "refunded"),
            List.of("cancelledItems", "cancelledItems"),
            List.of("cancelledAmount", "cancelledAmount"),
            List.of("wastedAmount", "wastedAmount"))) {
      assertThat(number(report, "$.totals." + pair.get(1)))
          .as(pair.get(1))
          .isEqualTo(number(day, "$.sales." + pair.get(0)));
    }
    assertThat(number(report, "$.totals.orders")).isEqualTo(3);
    assertThat(number(report, "$.totals.discounted")).isEqualTo(11_000);
    assertThat(number(report, "$.totals.cancelledItems")).isEqualTo(1);
    long sales = number(report, "$.totals.sales");
    assertThat(sales).isEqualTo(150_000 + 20_000 + 99_000);
    for (var rows : List.of("days", "hours", "kinds", "staff")) {
      assertThat(sum(report, "$." + rows + "[*].sales")).as(rows).isEqualTo(sales);
      assertThat(sum(report, "$." + rows + "[*].orders")).as(rows).isEqualTo(3);
    }
    assertThat(sum(report, "$.items[*].amount") + sum(report, "$.items[*].giftAmount"))
        .isEqualTo(sales + 11_000);
    assertThat(JsonPath.<List<String>>read(report, "$.items[*].name"))
        .containsExactly("Phở", "Trà đá");
    assertThat(number(report, "$.items[0].quantity")).isEqualTo(5);
    assertThat(JsonPath.<List<String>>read(report, "$.staff[*].userId"))
        .containsExactly(waiter.toString(), cashier.toString());
  }

  @Test
  void giftsAreCountedApartFromWhatWasSold() throws Exception {
    var id = open(waiter, pho, 1);
    var added =
        ok(put(inStore("/orders/" + id + "/rounds/" + UUID.randomUUID())), waiter, lines(tea, 2));
    var line = JsonPath.<List<String>>read(added, "$.lines[?(@.name == 'Trà đá')].id").getFirst();
    ok(
        put(inStore("/order-lines/" + line + "/gifts/" + UUID.randomUUID())),
        manager,
        "{\"quantity\": 2, \"reason\": \"REGULAR_CUSTOMER\"}");
    payAndHandOver(id);
    var report = report(today, today);
    assertThat(number(report, "$.totals.sales")).isEqualTo(50_000);
    assertThat(number(report, "$.items[1].quantity")).isZero();
    assertThat(number(report, "$.items[1].amount")).isZero();
    assertThat(number(report, "$.items[1].gifts")).isEqualTo(2);
    assertThat(number(report, "$.items[1].giftAmount")).isEqualTo(10_000);
  }

  @Test
  void aRenamedItemStaysOneRowWithItsLatestName() throws Exception {
    move(sell(waiter, pho, 1), 1);
    var category = UUID.nameUUIDFromBytes(shop.id().toString().getBytes(StandardCharsets.UTF_8));
    ok(
        put("/api/v1/menu/items/" + pho),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Phở bò", "price": 60000, "position": 0, "active": true,
         "optionGroupIds": [], "version": 0}\
        """
            .formatted(category));
    sell(waiter, pho, 1);
    var report = report(today.minusDays(1), today);
    assertThat(JsonPath.<List<String>>read(report, "$.items[*].name")).containsExactly("Phở bò");
    assertThat(number(report, "$.items[0].amount")).isEqualTo(110_000);
    assertThat(JsonPath.<List<String>>read(report, "$.days[*].date"))
        .containsExactly(today.minusDays(1).toString(), today.toString());
  }

  @Test
  void anUnfinishedPeriodIsComparedUpToTheSameMoment() throws Exception {
    var before = sell(waiter, pho, 1);
    var after = sell(waiter, pho, 2);
    closedAt(before, today.minusDays(1), Instant.now().minus(Duration.ofDays(1).plusMinutes(5)));
    closedAt(after, today.minusDays(1), Instant.now().minus(Duration.ofDays(1).minusMinutes(5)));
    var running = report(today, today);
    assertThat(JsonPath.<Boolean>read(running, "$.previous.partial")).isTrue();
    assertThat(JsonPath.<String>read(running, "$.previous.from"))
        .isEqualTo(today.minusDays(1).toString());
    assertThat(number(running, "$.previous.sales")).isEqualTo(50_000);

    move(before, 2);
    move(after, 2);
    var finished = report(today.minusDays(1), today.minusDays(1));
    assertThat(JsonPath.<Boolean>read(finished, "$.previous.partial")).isFalse();
    assertThat(number(finished, "$.previous.sales")).isEqualTo(150_000);
  }

  @Test
  void anOrderClosedAfterMidnightKeepsItsBusinessDayAndClockHour() throws Exception {
    var id = sell(waiter, pho, 1);
    var day = today.minusDays(3);
    var oneInTheMorning =
        day.plusDays(1).atTime(LocalTime.of(1, 30)).atZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    closedAt(id, day, oneInTheMorning.toInstant());
    var report = report(day, day);
    assertThat(number(report, "$.totals.sales")).isEqualTo(50_000);
    assertThat(number(report, "$.hours[0].hour")).isEqualTo(1);
    assertThat(number(report(day.plusDays(1), day.plusDays(1)), "$.totals.orders")).isZero();
  }

  @Test
  void onlyClosedShiftsAreListed() throws Exception {
    sell(waiter, pho, 1);
    var path = inStore("/shifts?from=" + today + "&to=" + today);
    assertThat(read(path, manager)).isEqualTo("[]");
    ok(
        put(inStore("/shifts/" + shift + "/count")),
        cashier,
        "{\"countedCash\": 45000, \"note\": \"Thối nhầm\"}");
    var shifts = read(path, manager);
    assertThat(JsonPath.<List<Integer>>read(shifts, "$[*].result.difference"))
        .containsExactly(-5_000);
  }

  @Test
  void onlyManagersOfTheStoreMayRead() throws Exception {
    var range = "?from=" + today + "&to=" + today;
    for (var path : List.of("/sales-report", "/shifts")) {
      for (var person :
          List.of(
              cashier,
              waiter,
              member("KITCHEN", shop.store1()),
              member("WAREHOUSE", shop.store1()))) {
        assertThat(status(get(inStore(path + range)), person, null)).as(path).isEqualTo(403);
      }
      assertThat(
              status(
                  get("/api/v1/stores/" + shop.store2() + path + range),
                  member("MANAGER", shop.store1()),
                  null))
          .isEqualTo(404);
      assertThat(
              refusal(
                  get(inStore(path + "?from=" + today + "&to=" + today.minusDays(1))),
                  manager,
                  null))
          .isEqualTo("409 BAD_PERIOD");
      assertThat(
              refusal(
                  get(inStore(path + "?from=" + today.minusDays(93) + "&to=" + today)),
                  manager,
                  null))
          .isEqualTo("409 BAD_PERIOD");
      assertThat(status(get(inStore(path)), manager, null)).isEqualTo(400);
    }
    var first = shop.store1();
    shop = openShop();
    assertThat(status(get("/api/v1/stores/" + first + "/sales-report" + range), shop.owner(), null))
        .isEqualTo(404);
  }

  @Test
  void theReportDoesNotQueryPerOrder() throws Exception {
    sell(waiter, pho, 1);
    var one = statementsFor(() -> report(today, today));
    for (int i = 0; i < 5; i++) {
      sell(waiter, pho, 1);
    }
    assertThat(statementsFor(() -> report(today, today))).isEqualTo(one);
  }

  @Test
  void theYearAddsUpEveryStoreAndMonth() throws Exception {
    int year = today.getYear();
    var january = LocalDate.of(year, 1, 2);
    closedAt(sell(waiter, pho, 1), january, Instant.now());
    var branch = sell(waiter, pho, 2);
    closedAt(branch, january, Instant.now());
    toSecondStore(branch);
    // Bán lúc 01:00 ngày 01/01 thuộc ngày kinh doanh 31/12 năm trước.
    closedAt(sell(waiter, pho, 9), LocalDate.of(year - 1, 12, 31), Instant.now());
    sell(waiter, tea, 4);
    open(waiter, pho, 7);

    var seen = revenue(year);
    assertThat(number(seen, "$.sales")).isEqualTo(170_000);
    assertThat(sum(seen, "$.months[*].sales")).isEqualTo(170_000);
    assertThat(sum(seen, "$.stores[*].sales")).isEqualTo(170_000);
    assertThat(sum(seen, "$.months[*].orders")).isEqualTo(3);
    assertThat(sum(seen, "$.stores[?(@.storeId == '" + shop.store2() + "')].sales"))
        .isEqualTo(100_000);
    assertThat(sum(seen, "$.months[?(@.month == 1)].sales")).isGreaterThanOrEqualTo(150_000);
    assertThat(JsonPath.<String>read(seen, "$.state")).isEqualTo("NOT_SET");
    assertThat(number(revenue(year - 1), "$.sales")).isEqualTo(450_000);
  }

  @Test
  void theYearEqualsTheStoreReportWithFeesAndDiscounts() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 10}");
    var id = open(waiter, pho, 2);
    ok(
        put(inStore("/orders/" + id + "/discounts/" + UUID.randomUUID())),
        manager,
        "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}");
    payAndHandOver(id);
    assertThat(number(revenue(today.getYear()), "$.sales"))
        .isEqualTo(number(report(today, today), "$.totals.sales"))
        .isPositive();
  }

  @Test
  void theOwnerIsRemindedFromEightyPercentOfTheirOwnMark() throws Exception {
    sell(waiter, pho, 1);
    int year = today.getYear();
    mark(year, 1_000_000L, 749_999, null);
    assertThat(JsonPath.<String>read(revenue(year), "$.state")).isEqualTo("BELOW");
    mark(year, 1_000_000L, 750_000, 0);
    assertThat(JsonPath.<String>read(revenue(year), "$.state")).isEqualTo("NEAR");
    assertThat(number(revenue(year), "$.counted")).isEqualTo(800_000);
    mark(year, 800_000L, 750_000, 1);
    assertThat(JsonPath.<String>read(revenue(year), "$.state")).isEqualTo("REACHED");
    // Gửi lại y hệt với phiên bản cũ: không phải xung đột, không thêm nhật ký.
    mark(year, 800_000L, 750_000, 1);
    assertThat(refusal(put("/api/v1/revenue-years/" + year), shop.owner(), markJson(5L, 0, 1)))
        .isEqualTo("409 EDIT_CONFLICT");
    long logged =
        inTenant(
            shop.id(),
            () ->
                jdbc.sql("select count(*) from audit_log where action = 'REVENUE_MARK_CHANGED'")
                    .query(Long.class)
                    .single());
    assertThat(logged).isEqualTo(3);

    var next = revenue(year + 1);
    assertThat(number(next, "$.mark")).isEqualTo(800_000);
    assertThat(number(next, "$.soldBefore")).isZero();
    assertThat(JsonPath.<String>read(next, "$.state")).isEqualTo("BELOW");
    mark(year, null, 0, 2);
    assertThat(JsonPath.<String>read(revenue(year), "$.state")).isEqualTo("NOT_SET");
  }

  @Test
  void onlyTheOwnerSeesTheYear() throws Exception {
    var path = "/api/v1/revenue-years/" + today.getYear();
    for (var person : List.of(manager, cashier, waiter)) {
      assertThat(status(get(path), person, null)).isEqualTo(403);
      assertThat(status(put(path), person, markJson(1L, 0, null))).isEqualTo(403);
    }
    for (var bad : List.of(markJson(0L, 0, null), markJson(1L, -1, null), "{\"mark\": 1}")) {
      assertThat(status(put(path), shop.owner(), bad)).as(bad).isEqualTo(400);
    }
    assertThat(refusal(get("/api/v1/revenue-years/2020"), shop.owner(), null)).endsWith("BAD_YEAR");
    sell(waiter, pho, 1);
    mark(today.getYear(), 100_000L, 0, null);
    shop = openShop();
    var stranger = revenue(today.getYear());
    assertThat(number(stranger, "$.counted")).isZero();
    assertThat(JsonPath.<Object>read(stranger, "$.mark")).isNull();
  }

  @Test
  void theYearDoesNotQueryPerOrder() throws Exception {
    sell(waiter, pho, 1);
    var one = statementsFor(() -> revenue(today.getYear()));
    toSecondStore(sell(waiter, pho, 1));
    sell(waiter, pho, 1);
    assertThat(statementsFor(() -> revenue(today.getYear()))).isEqualTo(one);
  }

  private String revenue(int year) throws Exception {
    return read("/api/v1/revenue-years/" + year, shop.owner());
  }

  private void mark(int year, Long mark, long soldBefore, Integer version) throws Exception {
    ok(put("/api/v1/revenue-years/" + year), shop.owner(), markJson(mark, soldBefore, version));
  }

  private static String markJson(Long mark, long soldBefore, Integer version) {
    return "{\"mark\": %d, \"soldBefore\": %d, \"version\": %d}"
        .formatted(mark, soldBefore, version);
  }

  private void toSecondStore(UUID id) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update sales_order set store_id = ? where id = ?")
                .params(shop.store2(), id)
                .update());
  }

  private String report(LocalDate from, LocalDate to) throws Exception {
    return read(inStore("/sales-report?from=" + from + "&to=" + to), manager);
  }

  private UUID sell(UUID person, UUID item, int quantity) throws Exception {
    var id = open(person, item, quantity);
    payAndHandOver(id);
    return id;
  }

  private UUID open(UUID person, UUID item, int quantity) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/takeaways/" + id)), person, lines(item, quantity));
    return id;
  }

  private void payAndHandOver(UUID id) throws Exception {
    long due = number(order(id), "$.due");
    ok(
        put(inStore("/orders/" + id + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(handedOver(id)), waiter, null);
  }

  private void cancelAll(UUID id) throws Exception {
    var line = JsonPath.<String>read(order(id), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        waiter,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, "{\"approve\": true}");
  }

  /** Lùi đơn về đúng giờ này của {@code daysAgo} ngày trước. */
  private void move(UUID id, int daysAgo) {
    closedAt(id, today.minusDays(daysAgo), Instant.now().minus(Duration.ofDays(daysAgo)));
  }

  private void closedAt(UUID id, LocalDate day, Instant at) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update sales_order set business_date = ?, closed_at = ? where id = ?")
                .params(day, Timestamp.from(at), id)
                .update());
  }

  private String order(UUID id) throws Exception {
    return read(inStore("/orders/" + id), waiter);
  }

  private String handedOver(UUID id) {
    return inStore("/takeaways/" + id + "/handed-over");
  }

  private static String lines(UUID item, int quantity) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
        .formatted(item, quantity);
  }

  private static long sum(String json, String path) {
    return JsonPath.<List<Number>>read(json, path).stream().mapToLong(Number::longValue).sum();
  }
}

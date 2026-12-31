package vn.omnistock.ordering.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC9 của docs/specs/SVC-2, AC1–AC8, AC10 của docs/specs/SVC-4. */
class ServiceWorkIT extends ShopIT {
  UUID cashier;
  UUID category;
  UUID cut;
  UUID shampoo;
  UUID hoa;
  UUID minh;

  @BeforeEach
  void openSalon() throws Exception {
    cashier = member("CASHIER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Tóc\", \"position\": 0, \"active\": true}");
    cut = addItem("Cắt tóc", 80_000, true);
    shampoo = addItem("Dầu gội", 120_000, false);
    hoa = UUID.randomUUID();
    minh = UUID.randomUUID();
    ok(put(worker(hoa)), shop.owner(), person("Hoa", 30, null));
    ok(put(worker(minh)), shop.owner(), person("Minh", 10, null));
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 1000000}".formatted(drawer));
  }

  /** AC1. */
  @Test
  void commissionIsOnWhatTheGuestReallyPaid() throws Exception {
    finish(sell(line(cut, hoa)));
    assertThat(commission("Hoa")).isEqualTo(24_000);

    var both = sell(line(cut, hoa), line(shampoo, null));
    discount(both, "{\"percent\": 10, \"reason\": \"REGULAR_CUSTOMER\"}");
    finish(both);
    assertThat(commission("Hoa")).isEqualTo(24_000 + 21_600);
    assertThat(sum("paid")).isEqualTo(80_000 + 72_000);

    var gift = sell(line(cut, hoa), line(shampoo, null));
    ok(
        put(inStore("/order-lines/" + lineOf(gift, 0) + "/gifts/" + UUID.randomUUID())),
        shop.owner(),
        "{\"quantity\": 1, \"reason\": \"REGULAR_CUSTOMER\"}");
    finish(gift);
    assertThat(commission("Hoa")).isEqualTo(24_000 + 21_600);
  }

  /** AC11 của docs/specs/CRM-5: dầu gội không gánh voucher của dịch vụ. */
  @Test
  void aVoucherForTheServiceComesOffTheCommission() throws Exception {
    ok(
        put("/api/v1/vouchers/" + UUID.randomUUID()),
        shop.owner(),
        """
        {"code": "CAT50", "name": "Cắt nửa giá", "percent": 50, "amount": 100000, "minSubtotal": 0,
         "startsOn": "2020-01-01", "endsOn": "2099-01-01", "maxUses": 9, "oncePerCustomer": false,
         "itemIds": ["%s"]}\
        """
            .formatted(cut));
    var both = sell(line(cut, hoa), line(shampoo, null));
    ok(
        put(inStore("/orders/" + both + "/vouchers/" + UUID.randomUUID())),
        cashier,
        "{\"code\": \"CAT50\"}");
    finish(both);
    assertThat(commission("Hoa")).isEqualTo(12_000);
    assertThat(sum("paid")).isEqualTo(40_000);
  }

  /** AC2. */
  @Test
  void onlyPeopleAtWorkHereDoServices() throws Exception {
    assertThat(refusal(put(sale()), cashier, body(line(shampoo, hoa))))
        .isEqualTo("409 NOT_A_SERVICE");
    ok(put(worker(hoa)), shop.owner(), person("Hoa", 30, 0).replace("true", "false"));
    assertThat(refusal(put(sale()), cashier, body(line(cut, hoa)))).isEqualTo("409 WORKER_OFF");
    var elsewhere = UUID.randomUUID();
    ok(
        put("/api/v1/stores/" + shop.store2() + "/workers/" + elsewhere),
        shop.owner(),
        person("Lan", 10, null));
    assertThat(status(put(sale()), cashier, body(line(cut, elsewhere)))).isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isZero();
    var mine = minh;
    shop = openShop();
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Tóc\", \"position\": 0, \"active\": true}");
    var theirs = addItem("Cắt tóc", 80_000, true);
    assertThat(status(put(sale()), shop.owner(), body(line(theirs, mine)))).isEqualTo(404);
  }

  /** AC3. */
  @Test
  void sendingAgainNeitherDoublesNorSwapsTheWorker() throws Exception {
    var id = sale();
    ok(put(id), cashier, body(line(cut, hoa)));
    ok(put(id), cashier, body(line(cut, hoa)));
    assertThat(inTenant(shop.id(), () -> count("order_line"))).isEqualTo(1);
    assertThat(refusal(put(id), cashier, body(line(cut, minh)))).isEqualTo("409 ROUND_REUSED");
  }

  /** AC4. */
  @Test
  void aNewRateLeavesOldOrdersAlone() throws Exception {
    finish(sell(line(cut, hoa)));
    ok(put(worker(hoa)), shop.owner(), person("Hoa", 20, 0));
    assertThat(commission("Hoa")).isEqualTo(24_000);
    finish(sell(line(cut, hoa)));
    assertThat(commission("Hoa")).isEqualTo(24_000 + 16_000);
    // Lưu mà không nhắc tới mức thì mức giữ nguyên.
    ok(put(worker(hoa)), shop.owner(), "{\"name\": \"Hoa Lê\", \"active\": true, \"version\": 1}");
    assertThat(
            JsonPath.<List<Integer>>read(
                read(inStore("/workers"), shop.owner()),
                "$[?(@.name == 'Hoa Lê')].commissionPercent"))
        .containsExactly(20);
  }

  /** AC5. */
  @Test
  void whoDidItIsCorrectedByTheRightPerson() throws Exception {
    var order = sell(line(cut, null));
    var line = lineOf(order, 0);
    var named = ok(put(assignment(line)), cashier, worker("\"" + hoa + "\""));
    assertThat(JsonPath.<String>read(named, "$.lines[0].workerName")).isEqualTo("Hoa");
    ok(put(assignment(line)), cashier, worker("\"" + hoa + "\""));
    assertThat(logs()).hasSize(1);
    assertThat(refusal(put(assignment(lineOf(sell(line(shampoo, null)), 0))), cashier, hoaBody()))
        .isEqualTo("409 NOT_A_SERVICE");
    finish(order);
    assertThat(status(put(assignment(line)), cashier, worker("null"))).isEqualTo(403);
    var manager = member("MANAGER", shop.store1());
    ok(put(assignment(line)), manager, worker("\"" + minh + "\""));
    assertThat(commission("Minh")).isEqualTo(8_000);
    assertThat(logs()).hasSize(2);
    assertThat(logs().getLast()).contains(hoa.toString(), minh.toString(), "30", "10");
    asAdmin()
        .sql("update sales_order set business_date = business_date - 32 where id = ?")
        .param(order)
        .update();
    assertThat(refusal(put(assignment(line)), manager, worker("null"))).isEqualTo("409 TOO_LATE");
  }

  /** AC6. */
  @Test
  void aRefundTakesTheCommissionBack() throws Exception {
    var order = sell(line(cut, hoa), line(shampoo, null));
    discount(order, "{\"amount\": 33333, \"reason\": \"REGULAR_CUSTOMER\"}");
    finish(order);
    assertThat(commission("Hoa")).isPositive();
    long paid = sum("paid");
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "NOT_RETURNED"}],
         "reason": "DEFECTIVE", "amount": %d, "exchange": []}\
        """
            .formatted(lineOf(order, 0), paid));
    assertThat(commission("Hoa")).isPositive(); // chưa duyệt thì chưa trừ
    ok(put(inStore("/returns/" + ticket + "/decision")), shop.owner(), "{\"approve\": true}");
    assertThat(commission("Hoa")).isZero();
    assertThat(sum("refunded")).isEqualTo(paid);
    var rows = read(work(hoa), shop.owner());
    assertThat(JsonPath.<List<Boolean>>read(rows, "$[*].refund"))
        .containsExactlyInAnyOrder(false, true);
  }

  /** AC6: hoàn tiền không kèm phiếu trả thì chia theo số khách còn trả cho từng dòng. */
  @Test
  void moneyBackWithoutATicketComesOffEachLineInProportion() throws Exception {
    var order = sell(line(cut, hoa), line(shampoo, null));
    finish(order);
    assertThat(number(read(report(), shop.owner()), "$.totals.services")).isEqualTo(80_000);
    assertThat(number(read(report(), shop.owner()), "$.totals.goods")).isEqualTo(120_000);
    refund(order, 50_000);
    // Cắt tóc trả 80.000 trên 200.000, nên gánh 20.000.
    assertThat(sum("refunded")).isEqualTo(20_000);
    assertThat(commission("Hoa")).isEqualTo(24_000 - 6_000);
    refund(order, 150_000);
    assertThat(sum("refunded")).isEqualTo(80_000);
    assertThat(commission("Hoa")).isZero();
    var goodsOnly = sell(line(shampoo, null));
    finish(goodsOnly);
    refund(goodsOnly, 10_000);
    assertThat(sum("refunded")).isEqualTo(80_000);
  }

  /** AC7. */
  @Test
  void ratesAndEarningsAreForManagersOnly() throws Exception {
    assertThat(read(inStore("/workers"), cashier)).contains("\"commissionPercent\":null");
    assertThat(status(put(worker(hoa)), cashier, person("Hoa", 90, 0))).isEqualTo(403);
    assertThat(status(get(work(hoa)), cashier, null)).isEqualTo(403);
    assertThat(status(get(report()), cashier, null)).isEqualTo(403);
    var neighbour = member("MANAGER", shop.store2());
    assertThat(status(get(work(hoa)), neighbour, null)).isEqualTo(404);
    assertThat(status(put(worker(hoa)), shop.owner(), person("Hoa", 101, 0))).isEqualTo(400);
  }

  /** AC8: đơn chưa xong không tính; dòng chưa ghi vẫn hiện để chủ sửa. */
  @Test
  void everyPaidServiceIsAccountedFor() throws Exception {
    var order = sell(line(cut, hoa), line(cut, minh), line(cut, null), line(shampoo, null));
    discount(order, "{\"amount\": 10001, \"reason\": \"REGULAR_CUSTOMER\"}");
    sell(line(cut, hoa));
    assertThat(JsonPath.<List<Object>>read(read(report(), shop.owner()), "$.workers")).isEmpty();
    finish(order);
    // 10.001 chia theo giá: mỗi lần cắt gánh 2.222, dầu gội gánh phần còn lại.
    assertThat(sum("paid")).isEqualTo(3 * (80_000 - 2_222));
    var rows = JsonPath.<List<Object>>read(read(report(), shop.owner()), "$.workers[*].workerId");
    assertThat(rows).hasSize(3).last().isNull();
    assertThat(JsonPath.<List<Object>>read(read(work(null), shop.owner()), "$")).hasSize(1);
  }

  /** AC9. */
  @Test
  void queriesDoNotGrowWithTheNumberOfOrders() throws Exception {
    finish(sell(line(cut, hoa)));
    long one = statementsFor(() -> read(report(), shop.owner()));
    for (int i = 0; i < 4; i++) {
      finish(sell(line(cut, i % 2 == 0 ? hoa : minh)));
    }
    assertThat(statementsFor(() -> read(report(), shop.owner()))).isEqualTo(one);
  }

  /** SVC-4 AC1, AC2. */
  @Test
  void aServiceCanHaveItsOwnRate() throws Exception {
    var wash = addItem("Gội đầu", 50_000, true);
    var dye = addItem("Nhuộm", 90_000, true);
    var own = "{\"itemId\": \"%s\", \"percent\": %d}";
    ok(put(worker(hoa)), shop.owner(), rates(0, own.formatted(cut, 50), own.formatted(dye, 0)));
    finish(sell(line(cut, hoa), line(wash, hoa), line(dye, hoa)));
    assertThat(commission("Hoa")).isEqualTo(40_000 + 15_000);

    assertThat(refusal(put(worker(hoa)), shop.owner(), rates(1, own.formatted(shampoo, 5))))
        .isEqualTo("409 NOT_A_SERVICE");
    assertThat(
            status(
                put(worker(hoa)),
                shop.owner(),
                rates(1, own.formatted(cut, 5), own.formatted(cut, 6))))
        .isEqualTo(400);
    // Lưu tên mà không nhắc tới mức riêng thì mức riêng giữ nguyên.
    ok(put(worker(hoa)), shop.owner(), "{\"name\": \"Hoa Lê\", \"active\": true, \"version\": 1}");
    assertThat(
            JsonPath.<List<Integer>>read(
                read(inStore("/workers"), shop.owner()),
                "$[?(@.name == 'Hoa Lê')].rates[*].percent"))
        .containsExactlyInAnyOrder(50, 0);
    assertThat(read(inStore("/workers"), cashier)).doesNotContain("percent\":");
  }

  /** SVC-4 AC3, AC4, AC5. */
  @Test
  void aPeriodIsPaidOnceForExactlyWhatWasEarned() throws Exception {
    finish(sell(line(cut, hoa)));
    var today = BusinessDay.of(Instant.now());
    var yesterday = today.minusDays(1);
    assertThat(refusal(put(payment()), shop.owner(), pay(hoa, today, today, 24_000)))
        .isEqualTo("409 DAY_NOT_OVER");
    dayPasses();
    var id = payment();
    assertThat(refusal(put(id), shop.owner(), pay(hoa, yesterday, yesterday, 24_001)))
        .isEqualTo("409 AMOUNT_CHANGED");
    sell(line(cut, hoa));
    dayPasses();
    var from = yesterday.minusDays(1);
    assertThat(refusal(put(id), shop.owner(), pay(hoa, from, yesterday, 24_000)))
        .as("còn đơn mở")
        .isEqualTo("409 ORDERS_OPEN");
    var earlier = ok(put(id), shop.owner(), pay(hoa, from, from, 24_000));
    assertThat(ok(put(id), shop.owner(), pay(hoa, from, from, 24_000))).isEqualTo(earlier);
    assertThat(refusal(put(id), shop.owner(), pay(minh, from, from, 0)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(actions("WORKER_PAID")).isEqualTo(1);
    var draft =
        read(
            inStore("/worker-payments/draft?workerId=%s&from=2020-01-01&to=%s")
                .formatted(hoa, yesterday),
            shop.owner());
    assertThat(JsonPath.<String>read(draft, "$.from")).isEqualTo(yesterday.toString());
    assertThat(JsonPath.<Boolean>read(draft, "$.continues")).isTrue();
    assertThat(JsonPath.<String>read(draft, "$.openOrder")).startsWith("Quầy");
  }

  /** SVC-4 AC6, AC8. */
  @Test
  void periodsFollowEachOtherAndOnlyTheLastIsCancelled() throws Exception {
    var today = BusinessDay.of(Instant.now());
    var first = today.minusDays(10);
    assertThat(
            overlapAtAudit(
                () -> status(put(payment()), shop.owner(), pay(hoa, first, first, 0)),
                () -> status(put(payment()), shop.owner(), pay(hoa, first, first, 0))))
        .containsExactlyInAnyOrder(200, 409);
    for (var gap : List.of(first, first.plusDays(2))) {
      assertThat(refusal(put(payment()), shop.owner(), pay(hoa, gap, first.plusDays(3), 0)))
          .isEqualTo("409 PERIOD_NOT_NEXT");
    }
    var second = payment();
    ok(put(second), shop.owner(), pay(hoa, first.plusDays(1), first.plusDays(3), 0));
    var list = inStore("/worker-payments?workerId=" + hoa);
    var ids = JsonPath.<List<String>>read(read(list, shop.owner()), "$[*].id");
    assertThat(ids).hasSize(2);
    assertThat(
            refusal(put(inStore("/worker-payments/" + ids.get(1) + "/voided")), shop.owner(), null))
        .isEqualTo("409 NOT_LATEST");
    ok(put(second + "/voided"), shop.owner(), null);
    ok(put(second + "/voided"), shop.owner(), null);
    assertThat(actions("WORKER_PAYMENT_VOIDED")).isEqualTo(1);
    assertThat(JsonPath.<List<Boolean>>read(read(list, shop.owner()), "$[*].latest"))
        .containsExactly(false, true);
    ok(put(payment()), shop.owner(), pay(hoa, first.plusDays(1), first.plusDays(5), 0));
  }

  /** SVC-4 AC7. */
  @Test
  void aPaidDayKeepsItsWorkers() throws Exception {
    var order = sell(line(cut, hoa));
    finish(order);
    var line = lineOf(order, 0);
    dayPasses();
    var day = BusinessDay.of(Instant.now()).minusDays(1);
    var id = payment();
    ok(put(id), shop.owner(), pay(minh, day, day, 0));
    assertThat(refusal(put(assignment(line)), shop.owner(), worker("\"" + minh + "\"")))
        .as("thêm việc cho người đã chốt")
        .isEqualTo("409 COMMISSION_PAID");
    ok(put(id + "/voided"), shop.owner(), null);
    ok(put(payment()), shop.owner(), pay(hoa, day, day, 24_000));
    assertThat(refusal(put(assignment(line)), shop.owner(), worker("null")))
        .as("bớt việc của người đã chốt")
        .isEqualTo("409 COMMISSION_PAID");
  }

  /** SVC-4 AC10. */
  @Test
  void paymentsAreForManagersOfThisStoreOnly() throws Exception {
    var day = BusinessDay.of(Instant.now()).minusDays(1);
    var id = payment();
    var list = "/worker-payments?workerId=" + hoa;
    assertThat(status(put(id), cashier, pay(hoa, day, day, 0))).isEqualTo(403);
    assertThat(status(get(inStore(list)), cashier, null)).isEqualTo(403);
    var other = "/api/v1/stores/" + shop.store2();
    assertThat(status(get(other + list), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(other + "/worker-payments/" + UUID.randomUUID()),
                shop.owner(),
                pay(hoa, day, day, 0)))
        .isEqualTo(404);
    ok(put(id), shop.owner(), pay(hoa, day, day, 0));
    assertThatThrownBy(
            () -> inTenant(shop.id(), () -> jdbc.sql("delete from worker_payment").update()))
        .hasMessageContaining("permission denied");
    shop = openShop();
    assertThat(status(get(inStore(list)), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(id.replaceAll("stores/[^/]+", "stores/" + shop.store1()) + "/voided"),
                shop.owner(),
                null))
        .isEqualTo(404);
  }

  // ---

  /** Mọi đơn của quán lùi một ngày, như vừa qua ngày mới. */
  private void dayPasses() {
    asAdmin()
        .sql("update sales_order set business_date = business_date - 1 where tenant_id = ?")
        .param(shop.id())
        .update();
  }

  private long actions(String action) {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = ?")
                .param(action)
                .query(Long.class)
                .single());
  }

  private String payment() {
    return inStore("/worker-payments/" + UUID.randomUUID());
  }

  private static String pay(UUID worker, LocalDate from, LocalDate to, long amount) {
    return "{\"workerId\": \"%s\", \"from\": \"%s\", \"to\": \"%s\", \"amount\": %d}"
        .formatted(worker, from, to, amount);
  }

  private static String rates(int version, String... rates) {
    return "{\"name\": \"Hoa\", \"active\": true, \"version\": %d, \"rates\": [%s]}"
        .formatted(version, String.join(",", rates));
  }

  private UUID addItem(String name, long price, boolean service) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "version": null,
         "goods": {"unit": "lần", "barcodes": [], "service": %s}}\
        """
            .formatted(category, name, price, service));
    return id;
  }

  private UUID sell(String... lines) throws Exception {
    return UUID.fromString(JsonPath.read(ok(put(sale()), cashier, body(lines)), "$.id"));
  }

  private void discount(UUID order, String body) throws Exception {
    ok(put(inStore("/orders/" + order + "/discounts/" + UUID.randomUUID())), shop.owner(), body);
  }

  private void finish(UUID order) throws Exception {
    long due = number(read(inStore("/orders/" + order), cashier), "$.due");
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
  }

  private void refund(UUID order, long amount) throws Exception {
    var payment =
        JsonPath.<String>read(
            read(inStore("/orders/" + order + "/payments"), shop.owner()), "$[0].id");
    var id = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + payment + "/refunds/" + id)),
        cashier,
        "{\"amount\": %d, \"reason\": \"COMPLAINT\"}".formatted(amount));
    ok(put(inStore("/refunds/" + id + "/decision")), shop.owner(), "{\"approve\": true}");
  }

  private String lineOf(UUID order, int position) throws Exception {
    return JsonPath.read(
        read(inStore("/orders/" + order), cashier), "$.lines[" + position + "].id");
  }

  private long commission(String name) throws Exception {
    var found =
        JsonPath.<List<Number>>read(
            read(report(), shop.owner()), "$.workers[?(@.name == '" + name + "')].commission");
    return found.getFirst().longValue();
  }

  private long sum(String column) throws Exception {
    return JsonPath.<List<Number>>read(read(report(), shop.owner()), "$.workers[*]." + column)
        .stream()
        .mapToLong(Number::longValue)
        .sum();
  }

  private String report() {
    return inStore("/sales-report?" + today());
  }

  private String work(@Nullable UUID worker) {
    return inStore("/service-work?" + today() + (worker == null ? "" : "&workerId=" + worker));
  }

  private static String today() {
    var day = BusinessDay.of(Instant.now());
    return "from=" + day + "&to=" + day;
  }

  private List<String> logs() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    "select payload::text from audit_log where action = 'SERVICE_WORKER_CHANGED'"
                        + " order by seq")
                .query(String.class)
                .list());
  }

  private String hoaBody() {
    return worker("\"" + hoa + "\"");
  }

  private static String worker(String id) {
    return "{\"workerId\": " + id + "}";
  }

  private String worker(UUID id) {
    return inStore("/workers/" + id);
  }

  private String assignment(String line) {
    return inStore("/order-lines/" + line + "/worker");
  }

  private static String person(String name, int percent, @Nullable Integer version) {
    return "{\"name\": \"%s\", \"active\": true, \"commissionPercent\": %d, \"version\": %s}"
        .formatted(name, percent, version);
  }

  private static String line(UUID item, @Nullable UUID worker) {
    return "{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1, \"workerId\": %s}"
        .formatted(item, worker == null ? null : "\"" + worker + "\"");
  }

  private static String body(String... lines) {
    return "{\"lines\": [%s]}".formatted(String.join(",", lines));
  }

  private String sale() {
    return inStore("/counter-sales/" + UUID.randomUUID());
  }
}

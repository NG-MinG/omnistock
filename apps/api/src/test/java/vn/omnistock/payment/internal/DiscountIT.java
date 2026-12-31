package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC12 của docs/specs/ORD-7. Ở module payment vì phải thử cùng tiền đã thu. */
class DiscountIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID waiter;
  UUID kitchen;
  UUID cashier;
  UUID manager;
  UUID pho;
  UUID session;
  UUID order;

  @BeforeEach
  void orderTwoBowls() throws Exception {
    waiter = member("WAITER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    pho = addItem("Phở", 50_000);
    openTable("Bàn 1");
    send(pho, 2);
  }

  /** Kèm AC2 của docs/specs/DIN-5: phí dịch vụ cộng vào sau mọi khoản giảm. */
  @ParameterizedTest
  @ValueSource(ints = {0, 7})
  void totalAlwaysMatchesTheFormulaOnEveryScreen(int service) throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": " + service + "}");
    openTable("Bàn 2");
    send(pho, 2);
    var random = new Random(20261223);
    // Giá lẻ để phép chia phần trăm có phần lẻ.
    var items = List.of(addItem("A", 33_333), addItem("B", 12_501), addItem("C", 7_777));
    var prices = List.of(33_333L, 12_501L, 7_777L);
    record Mine(UUID id, long amount, boolean gift) {}
    var mine = new ArrayList<Mine>();
    mine.add(new Mine(lineIds().getFirst(), 100_000, false));
    UUID whole = null;
    Integer percent = null;
    long fixed = 0;
    for (int step = 0; step < 40; step++) {
      switch (random.nextInt(5)) {
        case 0, 1 -> {
          int pick = random.nextInt(3);
          int quantity = 1 + random.nextInt(3);
          var before = lineIds();
          send(items.get(pick), quantity);
          var added = new ArrayList<>(lineIds());
          added.removeAll(before);
          mine.add(new Mine(added.getFirst(), prices.get(pick) * quantity, false));
        }
        case 2 -> {
          var plain = mine.stream().filter(m -> !m.gift()).toList();
          if (!plain.isEmpty()) {
            var line = plain.get(random.nextInt(plain.size()));
            var quantity = quantityOf(line.id());
            ok(put(gift(line.id(), UUID.randomUUID())), shop.owner(), giftJson(quantity));
            mine.set(mine.indexOf(line), new Mine(line.id(), line.amount(), true));
          }
        }
        case 3 -> {
          if (mine.size() > 1) {
            var line = mine.remove(random.nextInt(mine.size()));
            var request = UUID.randomUUID();
            ok(put(cancel(line.id(), request)), waiter, cancelJson(quantityOf(line.id())));
            ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
          }
        }
        default -> {
          if (whole != null) {
            ok(put(removed(whole)), cashier, null);
            whole = null;
            percent = null;
            fixed = 0;
          } else {
            whole = UUID.randomUUID();
            if (random.nextBoolean()) {
              percent = 1 + random.nextInt(60);
              ok(put(discount(whole)), shop.owner(), percentJson(percent));
            } else {
              fixed = 1 + random.nextInt(90_000);
              ok(put(discount(whole)), shop.owner(), amountJson(fixed));
            }
          }
        }
      }
      long gross = mine.stream().mapToLong(Mine::amount).sum();
      long base = gross - mine.stream().filter(Mine::gift).mapToLong(Mine::amount).sum();
      long off = percent == null ? Math.min(fixed, base) : percentOf(percent, base);
      long fee = percentOf(service, base - off);
      var view = view();
      assertThat(number(view, "$.subtotal")).as("bước " + step).isEqualTo(gross);
      assertThat(number(view, "$.total")).as("bước " + step).isEqualTo(base - off + fee);
      assertThat(number(view, "$.serviceFee")).as("bước " + step).isEqualTo(fee);
      assertThat(
              JsonPath.<List<Number>>read(view, "$.discounts[*].value").stream()
                  .mapToLong(Number::longValue)
                  .sum())
          .as("các khoản cộng lại đúng bằng phần giảm, bước " + step)
          .isEqualTo(gross - base + off);
    }
    long total = number(view(), "$.total");
    assertThat(
            JsonPath.<List<Integer>>read(
                read(inStore("/floor"), waiter), "$[?(@.name == 'Bàn 2')].total"))
        .containsExactly((int) total);
    var date = JsonPath.<String>read(view(), "$.businessDate");
    assertThat(
            JsonPath.<List<Integer>>read(
                read(inStore("/orders?date=" + date), cashier),
                "$[?(@.id == '" + order + "')].total"))
        .containsExactly((int) total);
  }

  @Test
  void withinTheLimitItAppliesAtOnceAndBeyondItWaits() throws Exception {
    assertThat(give(cashier, percentJson(1))).isEqualTo("PENDING");
    assertThat(number(view(), "$.total")).isEqualTo(100_000);
    ok(put(removed(currentDiscount())), cashier, null);

    ok(put(inStore("/discount-policy")), shop.owner(), policy(10, 20));
    assertThat(give(cashier, percentJson(11))).isEqualTo("PENDING");
    ok(put(removed(currentDiscount())), cashier, null);
    assertThat(give(cashier, amountJson(10_000))).isEqualTo("APPROVED");
    assertThat(number(view(), "$.total")).isEqualTo(90_000);
  }

  @Test
  void splittingIntoSmallGiftsDoesNotGetAroundTheLimit() throws Exception {
    ok(put(inStore("/discount-policy")), shop.owner(), policy(10, 20));
    var candy = addItem("Kẹo", 5_000);
    send(candy, 1);
    var first = lineIds().getLast();
    send(candy, 1);
    var second = lineIds().stream().filter(l -> !l.equals(first)).toList().getLast();
    send(candy, 1);
    var third =
        lineIds().stream().filter(l -> !l.equals(first) && !l.equals(second)).toList().getLast();
    assertThat(giveGift(cashier, first, 1)).isEqualTo("APPROVED");
    assertThat(giveGift(cashier, second, 1)).isEqualTo("APPROVED"); // 10.000 / 115.000
    assertThat(giveGift(cashier, third, 1)).isEqualTo("PENDING"); // 15.000 / 115.000
  }

  @Test
  void afterTheBillIsPrintedSomeoneElseMustApprove() throws Exception {
    ok(put(inStore("/discount-policy")), shop.owner(), policy(10, 20));
    ok(put(newPrint()), cashier, printing("BILL", order));
    assertThat(give(cashier, percentJson(5))).isEqualTo("PENDING");
    ok(put(removed(currentDiscount())), cashier, null);

    assertThat(give(manager, percentJson(5))).isEqualTo("PENDING");
    var mine = currentDiscount();
    assertThat(refusal(put(decision(mine)), manager, APPROVE)).isEqualTo("409 OWN_REQUEST");
    ok(put(decision(mine)), shop.owner(), APPROVE);
    ok(put(decision(mine)), shop.owner(), APPROVE);
    assertThat(refusal(put(decision(mine)), shop.owner(), REJECT)).isEqualTo("409 ALREADY_DECIDED");
    assertThat(number(view(), "$.total")).isEqualTo(95_000);
  }

  @Test
  void managersApproveOnlyWithinTheirOwnLimit() throws Exception {
    assertThat(give(cashier, percentJson(50))).isEqualTo("PENDING");
    var big = currentDiscount();
    for (var person : List.of(waiter, kitchen, cashier)) {
      assertThat(status(put(decision(big)), person, APPROVE)).isEqualTo(403);
    }
    assertThat(refusal(put(decision(big)), manager, APPROVE)).isEqualTo("409 NEEDS_OWNER");
    var seen = read(inStore("/discounts"), manager);
    assertThat(JsonPath.<Boolean>read(seen, "$[0].needsOwner")).isTrue();
    assertThat(JsonPath.<Boolean>read(seen, "$[0].canDecide")).isFalse();
    assertThat(number(seen, "$[0].value")).isEqualTo(50_000);
    assertThat(number(seen, "$[0].totalAfter")).isEqualTo(50_000);
    assertThat(JsonPath.<Boolean>read(read(inStore("/discounts"), shop.owner()), "$[0].canDecide"))
        .isTrue();
    ok(put(decision(big)), manager, REJECT); // từ chối thì không cần hạn mức
    assertThat(number(view(), "$.total")).isEqualTo(100_000);
    assertThat(refusal(put(removed(big)), cashier, null)).isEqualTo("409 ALREADY_DECIDED");

    assertThat(give(cashier, percentJson(20))).isEqualTo("PENDING");
    ok(put(decision(currentDiscount())), manager, APPROVE);
    assertThat(number(view(), "$.total")).isEqualTo(80_000);
    for (var person : List.of(waiter, kitchen)) {
      assertThat(status(put(discount(UUID.randomUUID())), person, percentJson(1))).isEqualTo(403);
      assertThat(status(put(gift(lineIds().getFirst(), UUID.randomUUID())), person, giftJson(1)))
          .isEqualTo(403);
      assertThat(status(put(removed(currentDiscount())), person, null)).isEqualTo(403);
      assertThat(status(get(inStore("/discounts")), person, null)).isEqualTo(403);
    }
  }

  @Test
  void resendingGivesOnceAndDifferentContentIsRefused() throws Exception {
    var id = UUID.randomUUID();
    ok(put(discount(id)), manager, percentJson(10));
    ok(put(discount(id)), manager, percentJson(10));
    assertThat(refusal(put(discount(id)), manager, percentJson(11)))
        .isEqualTo("409 DISCOUNT_REUSED");
    assertThat(refusal(put(discount(UUID.randomUUID())), manager, percentJson(5)))
        .isEqualTo("409 DISCOUNT_EXISTS");
    ok(put(removed(id)), manager, null);
    ok(put(removed(id)), manager, null);
    assertThat(number(view(), "$.total")).isEqualTo(100_000);

    var line = lineIds().getFirst();
    var gift = UUID.randomUUID();
    ok(put(gift(line, gift)), shop.owner(), giftJson(1));
    ok(put(gift(line, gift)), shop.owner(), giftJson(1));
    assertThat(refusal(put(gift(line, gift)), shop.owner(), giftJson(2)))
        .isEqualTo("409 DISCOUNT_REUSED");
    assertThat(refusal(put(gift(line, UUID.randomUUID())), shop.owner(), giftJson(1)))
        .isEqualTo("409 LINE_CHANGED");
    assertThat(number(view(), "$.total")).isEqualTo(50_000);
    assertThat(number(view(), "$.lines.length()")).isEqualTo(2);
    ok(put(removed(gift)), cashier, null);
    assertThat(number(view(), "$.total")).isEqualTo(100_000);

    for (var bad :
        List.of(
            "{\"reason\": \"APOLOGY\"}",
            "{\"percent\": 5, \"amount\": 1000, \"reason\": \"APOLOGY\"}",
            "{\"percent\": 101, \"reason\": \"APOLOGY\"}",
            "{\"amount\": -5, \"reason\": \"APOLOGY\"}",
            "{\"percent\": 5, \"reason\": \"OTHER\"}")) {
      assertThat(status(put(discount(UUID.randomUUID())), manager, bad)).as(bad).isEqualTo(400);
    }
  }

  @Test
  void twoPeopleDiscountingAtOnceLeaveOneDiscount() throws Exception {
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(discount(UUID.randomUUID())), manager, percentJson(10)),
                () -> status(put(discount(UUID.randomUUID())), shop.owner(), percentJson(10))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(number(view(), "$.total")).isEqualTo(90_000);
  }

  @Test
  void discountNeverDropsBelowWhatWasPaid() throws Exception {
    give(cashier, percentJson(15));
    var waiting = currentDiscount();
    pay(90_000);
    assertThat(refusal(put(decision(waiting)), manager, APPROVE)).isEqualTo("409 REFUND_FIRST");
    ok(put(decision(waiting)), manager, REJECT);
    assertThat(refusal(put(discount(UUID.randomUUID())), shop.owner(), amountJson(10_001)))
        .isEqualTo("409 REFUND_FIRST");
    ok(put(discount(UUID.randomUUID())), shop.owner(), amountJson(10_000));
    assertThat(number(view(), "$.due")).isZero();

    // Hủy món tính theo tổng đã giảm.
    var request = UUID.randomUUID();
    ok(put(cancel(lineIds().getFirst(), request)), waiter, cancelJson(1));
    assertThat(refusal(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE))
        .isEqualTo("409 REFUND_FIRST");
    assertThat(number(view(), "$.total")).isEqualTo(90_000);
  }

  @Test
  void aFullyGiftedTableIsNotShownAsEmpty() throws Exception {
    ok(put(gift(lineIds().getFirst(), UUID.randomUUID())), shop.owner(), giftJson(2));
    var floor = read(inStore("/floor"), waiter);
    assertThat(number(floor, "$[0].total")).isZero();
    assertThat(JsonPath.<Boolean>read(floor, "$[0].ordered")).isTrue();
  }

  @Test
  void aFullyGiftedOrderIsStillASale() throws Exception {
    var line = lineIds().getFirst();
    assertThat(giveGift(cashier, line, 2)).isEqualTo("PENDING");
    assertThat(refusal(put(cancel(line, UUID.randomUUID())), waiter, cancelJson(1)))
        .isEqualTo("409 DISCOUNT_PENDING");
    ok(put(inStore("/order-lines/" + line + "/status")), waiter, "{\"status\": \"SERVED\"}");
    var close = inStore("/sessions/" + session + "/closed");
    assertThat(refusal(put(close), waiter, null)).isEqualTo("409 DISCOUNT_PENDING");
    var gift = currentDiscount();
    ok(put(decision(gift)), shop.owner(), APPROVE);
    ok(put(close), waiter, null);
    assertThat(JsonPath.<String>read(view(), "$.status")).isEqualTo("COMPLETED");
    assertThat(number(view(), "$.total")).isZero();
    assertThat(refusal(put(removed(gift)), shop.owner(), null)).isEqualTo("409 ORDER_CLOSED");
    assertThat(refusal(put(discount(UUID.randomUUID())), shop.owner(), percentJson(5)))
        .isEqualTo("409 ORDER_CLOSED");
    var date = JsonPath.<String>read(view(), "$.businessDate");
    var day = read(inStore("/days/" + date), manager);
    assertThat(number(day, "$.sales.sales")).isZero();
    assertThat(number(day, "$.sales.discounted")).isEqualTo(100_000);
  }

  @Test
  void aGiftWaitingForCancelCannotBeGiftedTwice() throws Exception {
    var line = lineIds().getFirst();
    ok(put(cancel(line, UUID.randomUUID())), waiter, cancelJson(1));
    assertThat(refusal(put(gift(line, UUID.randomUUID())), shop.owner(), giftJson(1)))
        .isEqualTo("409 CANCEL_PENDING");
  }

  @Test
  void theRecordCannotBeRewritten() throws Exception {
    give(manager, percentJson(10));
    for (var sql :
        List.of(
            "delete from order_discount",
            "update order_discount set percent = 90",
            "update order_discount set reason = 'X'",
            "update order_discount set requested_by = gen_random_uuid()")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .hasStackTraceContaining("permission denied");
    }
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'DISCOUNT_APPROVED'")))
        .isEqualTo(1);
  }

  @Test
  void onlyTheOwnerSetsLimitsAndOthersSeeNothing() throws Exception {
    var policy = inStore("/discount-policy");
    assertThat(number(read(policy, cashier), "$.cashierPercent")).isZero();
    assertThat(number(read(policy, cashier), "$.managerPercent")).isEqualTo(20);
    assertThat(status(put(policy), manager, policy(50, 50))).isEqualTo(403);
    assertThat(status(put(policy), shop.owner(), policy(30, 20))).isEqualTo(400);

    give(cashier, percentJson(5));
    var waiting = currentDiscount();
    var line = lineIds().getFirst();
    var branch = "/api/v1/stores/" + shop.store1();
    assertHidden("/api/v1/stores/" + shop.store2(), shop.owner(), line, waiting);
    assertHidden(branch, member("MANAGER", shop.store2()), line, waiting);
    shop = openShop();
    assertHidden(branch, shop.owner(), line, waiting);
    assertHidden("/api/v1/stores/" + shop.store1(), shop.owner(), line, waiting);
    assertThat(status(get(branch + "/discounts"), shop.owner(), null)).isEqualTo(404);
    assertThat(status(get(branch + "/discount-policy"), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(branch + "/discount-policy"), shop.owner(), policy(1, 2))).isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("order_discount"))).isZero();
  }

  @Test
  void theApprovalListDoesNotQueryPerRow() throws Exception {
    giveGift(cashier, lineIds().getFirst(), 1);
    long one = statementsFor(() -> read(inStore("/discounts"), manager));
    for (int i = 2; i < 12; i++) {
      openTable("Bàn " + i);
      send(pho, 2);
      giveGift(cashier, lineIds().getFirst(), 1);
    }
    assertThat(statementsFor(() -> read(inStore("/discounts"), manager))).isEqualTo(one);
  }

  // Trợ giúp ----------------------------------------------------------------

  private void assertHidden(String store, UUID person, UUID line, UUID discount) throws Exception {
    assertThat(
            status(
                put(store + "/orders/" + order + "/discounts/" + UUID.randomUUID()),
                person,
                percentJson(1)))
        .isEqualTo(404);
    assertThat(
            status(
                put(store + "/order-lines/" + line + "/gifts/" + UUID.randomUUID()),
                person,
                giftJson(1)))
        .isEqualTo(404);
    assertThat(status(put(store + "/discounts/" + discount + "/decision"), person, APPROVE))
        .isEqualTo(404);
    assertThat(status(put(store + "/discounts/" + discount + "/removed"), person, null))
        .isEqualTo(404);
  }

  private void openTable(String name) throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"%s\", \"position\": 0, \"active\": true}".formatted(name));
    session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), waiter, "{\"tableId\": \"%s\"}".formatted(table));
    order = UUID.fromString(JsonPath.read(opened, "$.orderId"));
  }

  private void send(UUID item, int quantity) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        waiter,
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
            .formatted(item, quantity));
  }

  private void pay(long amount) throws Exception {
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
  }

  private static long percentOf(int percent, long amount) {
    return BigDecimal.valueOf(amount)
        .multiply(BigDecimal.valueOf(percent))
        .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
        .longValueExact();
  }

  private String view() throws Exception {
    return read(inStore("/orders/" + order), waiter);
  }

  private List<UUID> lineIds() throws Exception {
    return JsonPath.<List<String>>read(view(), "$.lines[?(@.status!='VOIDED')].id").stream()
        .map(UUID::fromString)
        .toList();
  }

  private int quantityOf(UUID line) throws Exception {
    return JsonPath.<List<Integer>>read(view(), "$.lines[?(@.id=='" + line + "')].quantity")
        .getFirst();
  }

  private UUID currentDiscount() throws Exception {
    return UUID.fromString(JsonPath.read(view(), "$.discounts[0].id"));
  }

  private String give(UUID person, String body) throws Exception {
    return JsonPath.read(ok(put(discount(UUID.randomUUID())), person, body), "$.status");
  }

  private String giveGift(UUID person, UUID line, int quantity) throws Exception {
    return JsonPath.read(
        ok(put(gift(line, UUID.randomUUID())), person, giftJson(quantity)), "$.status");
  }

  private String discount(UUID id) {
    return inStore("/orders/" + order + "/discounts/" + id);
  }

  private String gift(UUID line, UUID id) {
    return inStore("/order-lines/" + line + "/gifts/" + id);
  }

  private String removed(UUID id) {
    return inStore("/discounts/" + id + "/removed");
  }

  private String decision(UUID id) {
    return inStore("/discounts/" + id + "/decision");
  }

  private String cancel(UUID line, UUID request) {
    return inStore("/order-lines/" + line + "/cancel-requests/" + request);
  }

  private static String cancelJson(int quantity) {
    return "{\"quantity\": %d, \"reason\": \"CUSTOMER_CHANGED\"}".formatted(quantity);
  }

  private static String percentJson(int percent) {
    return "{\"percent\": %d, \"reason\": \"REGULAR_CUSTOMER\"}".formatted(percent);
  }

  private static String amountJson(long amount) {
    return "{\"amount\": %d, \"reason\": \"PROMOTION\"}".formatted(amount);
  }

  private static String giftJson(int quantity) {
    return "{\"quantity\": %d, \"reason\": \"APOLOGY\"}".formatted(quantity);
  }

  private static String policy(int cashier, int manager) {
    return "{\"cashierPercent\": %d, \"managerPercent\": %d}".formatted(cashier, manager);
  }
}

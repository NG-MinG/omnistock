package vn.omnistock.risk.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC14 của docs/specs/RSK-2. */
class RiskIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";

  UUID cashier;
  UUID manager;
  UUID otherManager;
  UUID drawer;
  UUID cheap;
  UUID dear;
  UUID order;

  @BeforeEach
  void openTable() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    otherManager = member("MANAGER", shop.store1());
    drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    dear = addItem("Lẩu", 60_000);
    cheap = addItem("Phở", 50_000);
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        manager,
        "{\"area\": \"Trệt\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var session =
        ok(
            put(inStore("/sessions/" + UUID.randomUUID())),
            cashier,
            "{\"tableId\": \"" + table + "\"}");
    order = UUID.fromString(JsonPath.read(session, "$.orderId"));
  }

  @Test
  void cancellingInSmallStepsAfterTheBillStillAddsUp() throws Exception {
    cancel(orderLine(dear), manager); // trước khi in: không tính
    var first = orderLine(dear);
    var second = orderLine(cheap);
    var third = orderLine(cheap);
    printBill();
    cancel(first, manager);
    assertThat(open(shop.owner())).isEmpty();
    printBill(); // in lại không được làm quên phần đã hủy
    cancel(second, otherManager);

    var list = read(alerts(), shop.owner());
    assertThat(number(list, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<String>read(list, "$[0].rule")).isEqualTo("CANCEL_AFTER_BILL");
    assertThat(JsonPath.<String>read(list, "$[0].orderLabel")).isEqualTo("Bàn 1");
    assertThat(number(list, "$[0].amount")).isEqualTo(110_000);
    assertThat(JsonPath.<List<String>>read(list, "$[0].people"))
        .containsExactly(cashier.toString(), manager.toString(), otherManager.toString());

    var id = open(shop.owner()).getFirst();
    conclude(id, shop.owner(), "FALSE_ALARM");
    assertThat(open(shop.owner())).isEmpty();
    cancel(third, manager);
    assertThat(open(shop.owner())).hasSize(1).doesNotContain(id);
  }

  @Test
  void managersNeitherSeeNorConcludeAlertsAboutThemselves() throws Exception {
    var lines = List.of(orderLine(dear), orderLine(dear));
    printBill();
    for (var line : lines) {
      cancel(line, manager);
    }
    var id = open(shop.owner()).getFirst();
    assertThat(open(manager)).isEmpty();
    assertThat(refusal(put(conclusion(id)), manager, outcome("FALSE_ALARM"))).startsWith("404");
    assertThat(open(otherManager)).containsExactly(id);
    conclude(id, otherManager, "CONFIRMED");
    conclude(id, otherManager, "CONFIRMED");
    assertThat(refusal(put(conclusion(id)), shop.owner(), outcome("UNCLEAR")))
        .isEqualTo("409 ALREADY_CONCLUDED");
    var list = read(alerts(), shop.owner());
    assertThat(JsonPath.<String>read(list, "$[0].conclusion.by"))
        .isEqualTo(otherManager.toString());
    assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql("delete from risk_alert").update()))
        .hasStackTraceContaining("permission denied");
  }

  @Test
  void theThirdBadShiftInFiveRaisesAnAlert() throws Exception {
    closeShift(-50_000);
    closeShift(49_999);
    closeShift(60_000);
    assertThat(open(shop.owner())).isEmpty();
    closeShift(0);
    assertThat(open(shop.owner())).isEmpty();
    closeShift(-70_000);
    var list = read(alerts(), shop.owner());
    assertThat(JsonPath.<String>read(list, "$[0].rule")).isEqualTo("CASH_DIFFERENCE");
    assertThat(number(list, "$[0].amount")).isEqualTo(180_000);
    assertThat(number(list, "$[0].hits")).isEqualTo(3);
    assertThat(number(list, "$[0].sample")).isEqualTo(5);

    // Đã kết luận mà lại lệch thì là cảnh báo mới.
    conclude(open(shop.owner()).getFirst(), shop.owner(), "UNCLEAR");
    closeShift(-50_000);
    assertThat(open(shop.owner())).hasSize(1);
    conclude(open(shop.owner()).getFirst(), shop.owner(), "UNCLEAR");
    // Các ca lệch cũ trôi khỏi 5 ca gần nhất: 0, 0, 0, 0, -50.000.
    for (int i = 0; i < 4; i++) {
      closeShift(0);
    }
    closeShift(-50_000);
    assertThat(open(shop.owner())).isEmpty();
  }

  @Test
  void onlySomeoneCancellingThreeTimesTheUsualIsFlagged() throws Exception {
    var normal = member("WAITER", shop.store1());
    var tooFewOrders = member("WAITER", shop.store1());
    sold(cashier, 20, 6); // 300‰
    sold(normal, 40, 4); // 100‰
    sold(tooFewOrders, 19, 19);
    closeShift(0);
    assertThat(open(shop.owner())).as("mới có hai người so được").isEmpty();

    var third = member("WAITER", shop.store1());
    sold(third, 20, 2); // 100‰, trung vị 100‰
    sold(cashier, 1, 0); // 285‰
    closeShift(0);
    assertThat(open(shop.owner())).as("chưa tới 3 lần").isEmpty();

    sold(cashier, 1, 1); // 7 trên 22 = 318‰
    closeShift(0);
    var list = read(alerts(), shop.owner());
    assertThat(number(list, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<List<String>>read(list, "$[0].people"))
        .containsExactly(cashier.toString());
    assertThat(number(list, "$[0].hits")).isEqualTo(7);
    assertThat(number(list, "$[0].sample")).isEqualTo(22);
    assertThat(number(list, "$[0].usual")).isEqualTo(100);

    conclude(open(shop.owner()).getFirst(), shop.owner(), "FALSE_ALARM");
    closeShift(0);
    assertThat(open(shop.owner())).as("không nhắc lại trong 7 ngày").isEmpty();
  }

  @Test
  void reducingTheBillAfterTheGuestSawItIsReported() throws Exception {
    ok(
        put(inStore("/discount-policy")),
        shop.owner(),
        "{\"cashierPercent\": 0, \"managerPercent\": 100}");
    for (int i = 0; i < 9; i++) {
      orderLine(dear);
    }
    orderLine(dear);
    var gift = orderLine(cheap);
    var before = discount("{\"amount\": 100000, \"reason\": \"REGULAR_CUSTOMER\"}", manager);
    printBill();
    assertThat(open(shop.owner())).as("giảm trước khi in").isEmpty();

    ok(put(inStore("/discounts/" + before + "/removed")), cashier, null);
    var again = discount("{\"amount\": 100000, \"reason\": \"REGULAR_CUSTOMER\"}", manager);
    assertThat(open(shop.owner())).as("bỏ rồi giảm lại y như bill đã in").isEmpty();

    ok(put(inStore("/discounts/" + again + "/removed")), cashier, null);
    discount("{\"amount\": 160000, \"reason\": \"REGULAR_CUSTOMER\"}", manager); // thêm 60.000
    assertThat(open(shop.owner())).isEmpty();
    var id = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + gift + "/gifts/" + id)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"REGULAR_CUSTOMER\"}");
    ok(put(inStore("/discounts/" + id + "/decision")), otherManager, APPROVE);

    var list = read(alerts(), shop.owner());
    assertThat(number(list, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<String>read(list, "$[0].rule")).isEqualTo("DISCOUNT_AFTER_BILL");
    assertThat(number(list, "$[0].amount")).isEqualTo(110_000);
    assertThat(JsonPath.<String>read(list, "$[0].orderLabel")).isEqualTo("Bàn 1");
    assertThat(JsonPath.<List<String>>read(list, "$[0].people"))
        .containsExactly(cashier.toString(), manager.toString(), otherManager.toString());
    assertThat(open(manager)).isEmpty();
  }

  @Test
  void whatTheOwnerGivesAwayIsNotReportedToTheOwner() throws Exception {
    for (int i = 0; i < 5; i++) {
      orderLine(dear);
    }
    printBill();
    discount("{\"amount\": 200000, \"reason\": \"REGULAR_CUSTOMER\"}", shop.owner());
    assertThat(open(shop.owner())).isEmpty();
  }

  @Test
  void losingATenthOfAnIngredientIsReported() throws Exception {
    var keeper = member("WAREHOUSE", shop.store1());
    var beef = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + beef),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    ok(
        put("/api/v1/recipes/" + cheap),
        shop.owner(),
        "{\"target\": \"ITEM\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 100}]}"
            .formatted(beef));
    document(keeper, null, "RECEIPT", null, beef, 10_000);
    sell(cheap, 49);
    document(keeper, manager, "ISSUE", "SPOILED", beef, 555);
    assertThat(open(shop.owner())).as("mới bán 49 phần").isEmpty();
    sell(cheap, 1);
    document(keeper, manager, "ISSUE", "INTERNAL_USE", beef, 1_000);
    document(keeper, manager, "COUNT", null, beef, 10_000 - 5_000 - 1_000 - 555);
    assertThat(open(shop.owner())).as("555 trên 5.555 chưa tới 10%").isEmpty();
    document(keeper, manager, "COUNT", null, beef, 10_000 - 5_000 - 1_000 - 556);

    var list = read(alerts(), shop.owner());
    assertThat(number(list, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<String>read(list, "$[0].rule")).isEqualTo("STOCK_LOSS");
    assertThat(number(list, "$[0].amount")).isEqualTo(556);
    assertThat(number(list, "$[0].usual")).isEqualTo(100);
    assertThat(JsonPath.<String>read(list, "$[0].stockItem.name")).isEqualTo("Thịt bò");
    assertThat(JsonPath.<List<String>>read(list, "$[0].people"))
        .containsExactly(keeper.toString(), manager.toString());
    assertThat(open(manager)).isEmpty();
    assertThat(open(otherManager)).hasSize(1);

    document(keeper, otherManager, "ISSUE", "LOST", beef, 100);
    list = read(alerts(), shop.owner());
    assertThat(number(list, "$.length()")).as("cập nhật, không thêm").isEqualTo(1);
    assertThat(number(list, "$[0].amount")).isEqualTo(656);
    conclude(open(shop.owner()).getFirst(), shop.owner(), "CONFIRMED");
    document(keeper, manager, "ISSUE", "LOST", beef, 100);
    assertThat(open(shop.owner())).as("không nhắc lại trong 7 ngày").isEmpty();
  }

  /** Bán từ trước kỳ tính, hủy trong kỳ: lượng bán của kỳ là số âm. */
  @Test
  void salesCancelledFromBeforeThePeriodDoNotBlockAWriteOff() throws Exception {
    var keeper = member("WAREHOUSE", shop.store1());
    var beef = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + beef),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    ok(
        put("/api/v1/recipes/" + cheap),
        shop.owner(),
        "{\"target\": \"ITEM\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 100}]}"
            .formatted(beef));
    document(keeper, null, "RECEIPT", null, beef, 10_000);
    var line = orderLine(cheap);
    asAdmin()
        .sql(
            """
            update stock_entry set business_date = business_date - 40
            where tenant_id = ? and kind = 'SOLD'\
            """)
        .params(shop.id())
        .update();
    cancel(line, manager);

    document(keeper, manager, "ISSUE", "SPOILED", beef, 100);
    assertThat(open(shop.owner())).as("chưa bán đủ 50 phần trong kỳ").isEmpty();
  }

  @Test
  void tipsReachOnlyTheOwnerAndKeepTheNameHiddenWhenAsked() throws Exception {
    var hidden = UUID.randomUUID();
    ok(put(tip(hidden)), cashier, tipJson("Quản lý thu tiền riêng", false));
    ok(put(tip(hidden)), cashier, tipJson("Quản lý thu tiền riêng", false));
    assertThat(refusal(put(tip(hidden)), cashier, tipJson("Khác", false)))
        .isEqualTo("409 TIP_REUSED");
    assertThat(open(manager)).isEmpty();
    var seen = read(alerts(), shop.owner());
    assertThat(seen).contains("Quản lý thu tiền riêng").doesNotContain(cashier.toString());

    for (int i = 1; i < 10; i++) {
      ok(put(tip(UUID.randomUUID())), cashier, tipJson("Tin " + i, true));
    }
    assertThat(read(alerts(), shop.owner())).contains(cashier.toString());
    assertThat(refusal(put(tip(UUID.randomUUID())), cashier, tipJson("Tin nữa", true)))
        .isEqualTo("409 TOO_MANY_TIPS");
    assertThat(status(put(tip(UUID.randomUUID())), manager, tipJson(" ", true))).isEqualTo(400);
  }

  @Test
  void concludedAlertsStayReachableAndTipsDoNotCrowdOutTheManager() throws Exception {
    var lines = List.of(orderLine(dear), orderLine(dear));
    printBill();
    for (var line : lines) {
      cancel(line, manager);
    }
    var about = open(otherManager).getFirst();
    conclude(about, otherManager, "CONFIRMED");
    for (int i = 0; i < 5; i++) {
      var id = UUID.randomUUID();
      ok(put(tip(id)), cashier, tipJson("Tin " + i, false));
      conclude(id, shop.owner(), "UNCLEAR");
    }
    var concluded = alerts() + "/concluded";
    assertThat(readInPages(concluded, shop.owner(), "$")).hasSize(6);
    // Quản lý thấy trọn trang của mình, không thấy báo tin hay cảnh báo về mình.
    assertThat(readInPages(concluded, otherManager, "$"))
        .extracting(r -> r.get("id"))
        .containsExactly(about.toString());
    assertThat(readInPages(concluded, manager, "$")).isEmpty();
    assertThat(status(get(concluded + "?before=" + about), manager, null)).isEqualTo(404);
    assertThat(status(get(concluded), cashier, null)).isEqualTo(403);
  }

  @Test
  void staffOtherStoresAndOtherShopsHaveNoAccess() throws Exception {
    assertThat(status(get(alerts()), cashier, null)).isEqualTo(403);
    assertThat(status(get("/api/v1/stores/" + shop.store2() + "/risk-alerts"), manager, null))
        .isEqualTo(404);
    var id = UUID.randomUUID();
    ok(put(tip(id)), cashier, tipJson("Tin", true));
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/risk-alerts/" + id + "/conclusion";
    assertThat(status(put(elsewhere), shop.owner(), outcome("UNCLEAR"))).isEqualTo(404);
    var mine = conclusion(id);
    shop = openShop();
    assertThat(status(put(mine), shop.owner(), outcome("UNCLEAR"))).isEqualTo(404);
    assertThat(open(shop.owner())).isEmpty();
  }

  private UUID orderLine(UUID item) throws Exception {
    var view =
        ok(
            put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
            cashier,
            "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}"
                .formatted(item));
    List<String> ids = JsonPath.read(view, "$.lines[*].id");
    return UUID.fromString(ids.getLast());
  }

  private void printBill() throws Exception {
    ok(put(newPrint()), cashier, printing("BILL", order));
  }

  private void cancel(UUID line, UUID approver) throws Exception {
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), approver, APPROVE);
  }

  private UUID discount(String body, UUID approver) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/orders/" + order + "/discounts/" + id)), cashier, body);
    ok(put(inStore("/discounts/" + id + "/decision")), approver, APPROVE);
    return id;
  }

  private void sell(UUID item, int quantity) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
            .formatted(item, quantity));
  }

  private void document(
      UUID author,
      @Nullable UUID approver,
      String kind,
      @Nullable String reason,
      UUID item,
      long quantity)
      throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/stock-documents/" + id)),
        author,
        "{\"kind\": \"%s\", \"reason\": %s, \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": %d}]}"
            .formatted(kind, reason == null ? null : "\"" + reason + "\"", item, quantity));
    if (approver != null) {
      ok(put(inStore("/stock-documents/" + id + "/decision")), approver, APPROVE);
    }
  }

  private void closeShift(long difference) throws Exception {
    var shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 500000}".formatted(drawer));
    ok(
        put(inStore("/shifts/" + shift + "/count")),
        cashier,
        "{\"countedCash\": %d}".formatted(500_000 + difference));
  }

  /** Ghi thẳng vào database: hàng chục đơn qua API thì chậm mà không thử thêm được gì. */
  private void sold(UUID person, int orders, int cancelled) {
    inTenant(
        shop.id(),
        () -> {
          for (int i = 0; i < orders; i++) {
            var id = UUID.randomUUID();
            jdbc.sql(
                    """
                    insert into sales_order (tenant_id, id, store_id, label, status, business_date,
                      paid, refunded, opened_by, opened_at, bill_prints, closed_at, version, kind,
                      channel, number)
                    values (?, ?, ?, 'Bàn', 'COMPLETED', ?, 0, 0, ?, now(), 0, now(), 0, 'DINE_IN',
                      'DIRECT', (select coalesce(max(number), 0) + 1 from sales_order))\
                    """)
                .params(shop.id(), id, shop.store1(), BusinessDay.of(Instant.now()), person)
                .update();
            jdbc.sql(
                    """
                    insert into order_event (tenant_id, order_id, actor_id, kind, occurred_at)
                    values (?, ?, ?, 'ROUND_SENT', now())\
                    """)
                .params(shop.id(), id, person)
                .update();
            if (i < cancelled) {
              cancelledLine(id, person);
            }
          }
          return null;
        });
  }

  private void cancelledLine(UUID orderId, UUID person) {
    var line = UUID.randomUUID();
    var round = UUID.randomUUID();
    jdbc.sql(
            """
            insert into order_round (tenant_id, id, order_id, content, created_by, created_at)
            values (?, ?, ?, 'x', ?, now())\
            """)
        .params(shop.id(), round, orderId, person)
        .update();
    jdbc.sql(
            """
            insert into order_line (tenant_id, id, order_id, store_id, round_id, position, item_id,
              name, unit_price, quantity, status, wasted, sent_at, updated_at, version)
            values (?, ?, ?, ?, ?, 0, ?, 'Phở', 1, 1, 'VOIDED', false, now(), now(), 0)\
            """)
        .params(shop.id(), line, orderId, shop.store1(), round, cheap)
        .update();
    jdbc.sql(
            """
            insert into cancel_request (tenant_id, id, order_id, store_id, line_id, reason, status,
              requested_by, requested_at, decided_by, decided_at, version)
            values (?, ?, ?, ?, ?, 'CUSTOMER_CHANGED', 'APPROVED', ?, now(), ?, now(), 0)\
            """)
        .params(shop.id(), UUID.randomUUID(), orderId, shop.store1(), line, person, manager)
        .update();
  }

  private List<UUID> open(UUID person) throws Exception {
    List<String> ids = JsonPath.read(read(alerts(), person), "$[?(@.conclusion == null)].id");
    return ids.stream().map(UUID::fromString).toList();
  }

  private void conclude(UUID id, UUID person, String outcome) throws Exception {
    ok(put(conclusion(id)), person, outcome(outcome));
  }

  private String alerts() {
    return inStore("/risk-alerts");
  }

  private String conclusion(UUID id) {
    return inStore("/risk-alerts/" + id + "/conclusion");
  }

  private String tip(UUID id) {
    return inStore("/tips/" + id);
  }

  private static String outcome(String outcome) {
    return "{\"outcome\": \"%s\", \"note\": \"đã hỏi\"}".formatted(outcome);
  }

  private static String tipJson(String message, boolean named) {
    return "{\"message\": \"%s\", \"named\": %s}".formatted(message, named);
  }

  /** docs/specs/TEN-9-cau-hinh. */
  @Test
  void theOwnerSetsWhatIsWorthAnAlert() throws Exception {
    var lines = List.of(orderLine(dear), orderLine(dear), orderLine(dear));
    printBill();
    setting("ALERT_CANCEL_AFTER_BILL_AMOUNT", 150_000);
    cancel(lines.get(0), manager);
    cancel(lines.get(1), manager);
    assertThat(open(shop.owner())).as("120.000 chưa tới mức").isEmpty();
    setting("ALERT_CANCEL_AFTER_BILL", 0);
    cancel(lines.get(2), manager);
    assertThat(open(shop.owner())).as("luật đã tắt").isEmpty();
  }
}

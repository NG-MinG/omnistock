package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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

/** Tiêu chí AC1–AC11 của docs/specs/PAY-1. */
class PaymentIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID cashier;
  UUID manager;
  UUID drawer;
  UUID shift;
  UUID pho;
  UUID session;
  UUID order;
  UUID line;

  @BeforeEach
  void startShiftWithOneServedOrder() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    drawer = addDrawer("Quầy 1");
    shift = UUID.randomUUID();
    ok(put(inStore("/shifts/" + shift)), cashier, openJson(drawer, 500_000));
    pho = addItem("Phở", 50_000);
    newOrder(2);
  }

  @Test
  void resendingAPaymentTakesMoneyOnce() throws Exception {
    var id = UUID.randomUUID();
    var paid = ok(put(payment(id)), cashier, cash(60_000, 100_000));
    assertThat(number(paid, "$.change")).isEqualTo(40_000);
    ok(put(payment(id)), cashier, cash(60_000, 100_000));
    assertThat(refusal(put(payment(id)), cashier, cash(40_000, 100_000)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(number(orderView(), "$.paid")).isEqualTo(60_000);
    assertThat(number(orderView(), "$.due")).isEqualTo(40_000);
    assertThat(refusal(put(payment(UUID.randomUUID())), cashier, cash(40_001, 50_000)))
        .isEqualTo("409 OVERPAID");
    assertThat(refusal(put(payment(UUID.randomUUID())), cashier, cash(40_000, 39_999)))
        .isEqualTo("400 NOT_ENOUGH_CASH");
    assertThat(status(put(payment(UUID.randomUUID())), cashier, cash(0, 0))).isEqualTo(400);
    ok(put(payment(UUID.randomUUID())), cashier, cash(40_000, 40_000));
    assertLedgerMatchesOrders();
  }

  @Test
  void twoPeopleCannotBothCollectTheSameOrder() throws Exception {
    ok(put(inStore("/shifts/" + UUID.randomUUID())), manager, openJson(addDrawer("Quầy 2"), 0));
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(payment(UUID.randomUUID())), cashier, cash(100_000, 100_000)),
                () -> status(put(payment(UUID.randomUUID())), manager, cash(100_000, 100_000))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(number(orderView(), "$.paid")).isEqualTo(100_000);
    assertLedgerMatchesOrders();
  }

  @Test
  void collectingNeedsYourOwnOpenShiftInThisStore() throws Exception {
    assertThat(refusal(put(payment(UUID.randomUUID())), manager, cash(1000, 1000)))
        .isEqualTo("409 NO_OPEN_SHIFT");
    // Chủ quán mở ca ở cửa hàng 2 thì vẫn chưa có ca ở cửa hàng 1.
    var other = "/api/v1/stores/" + shop.store2();
    var otherDrawer = UUID.randomUUID();
    ok(put(other + "/drawers/" + otherDrawer), shop.owner(), drawerJson("Q", true));
    ok(put(other + "/shifts/" + UUID.randomUUID()), shop.owner(), openJson(otherDrawer, 0));
    assertThat(refusal(put(payment(UUID.randomUUID())), shop.owner(), cash(1000, 1000)))
        .isEqualTo("409 NO_OPEN_SHIFT");
  }

  @Test
  void expectedCashFollowsTheFormulaAndStaysHiddenUntilCounted() throws Exception {
    var paid = UUID.randomUUID();
    ok(put(payment(paid)), cashier, cash(100_000, 200_000));
    move("PAY_IN", 20_000);
    var ice = move("PAY_OUT", 30_000);
    move("SAFE_DROP", 200_000);
    var refused = move("PAY_OUT", 7_000);
    ok(put(inStore("/cash-movements/" + ice + "/decision")), manager, APPROVE);
    ok(put(inStore("/cash-movements/" + refused + "/decision")), manager, REJECT);
    var refund = requestRefund(paid, 50_000);
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    requestRefund(paid, 10_000); // đang chờ, tiền chưa ra

    var today = BusinessDay.of(Instant.now());
    for (var open :
        List.of(read(inStore("/shifts/mine"), cashier), read(inStore("/days/" + today), manager))) {
      assertThat(open).contains("\"result\":null").doesNotContain("expected", "340000");
    }

    // 500.000 + 100.000 + 20.000 − 30.000 − 50.000 − 200.000
    var closed = ok(put(count(shift)), cashier, counted(335_000));
    assertThat(number(closed, "$.result.expected")).isEqualTo(340_000);
    assertThat(number(closed, "$.result.difference")).isEqualTo(-5_000);
    ok(put(count(shift)), cashier, counted(335_000));
    assertThat(refusal(put(count(shift)), cashier, counted(340_000))).isEqualTo("409 SHIFT_CLOSED");
    assertThat(JsonPath.<Object>read(read(inStore("/shifts/mine"), cashier), "$.shift")).isNull();
    var day = read(inStore("/days/" + today), manager);
    assertThat(number(day, "$.shifts[0].result.difference")).isEqualTo(-5_000);
    assertThat(number(day, "$.pendingApprovals")).isEqualTo(3);
  }

  @Test
  void decisionsAfterClosingDoNotChangeTheClosedShift() throws Exception {
    var drop = move("SAFE_DROP", 100_000);
    ok(put(count(shift)), cashier, counted(400_000));
    ok(put(inStore("/cash-movements/" + drop + "/decision")), manager, REJECT);
    var day = read(inStore("/days/" + BusinessDay.of(Instant.now())), manager);
    assertThat(number(day, "$.shifts[0].result.expected")).isEqualTo(400_000);
    assertThat(number(day, "$.shifts[0].result.safeDrops")).isEqualTo(100_000);
    assertThat(refusal(put(movement(UUID.randomUUID())), cashier, moveJson("PAY_IN", 1)))
        .isEqualTo("409 SHIFT_CLOSED");
  }

  @Test
  void requesterNeedsSomeoneElseUnlessTheyRunTheShopAlone() throws Exception {
    var ownerDrawer = addDrawer("Quầy chủ");
    var ownerShift = UUID.randomUUID();
    ok(put(inStore("/shifts/" + ownerShift)), shop.owner(), openJson(ownerDrawer, 100_000));
    var id = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + ownerShift + "/movements/" + id)),
        shop.owner(),
        moveJson("PAY_OUT", 5_000));
    var paid = UUID.randomUUID();
    ok(put(payment(paid)), shop.owner(), cash(100_000, 100_000));
    var refund = UUID.randomUUID();
    ok(put(refund(paid, refund)), shop.owner(), refundJson(1_000));

    var decideMove = inStore("/cash-movements/" + id + "/decision");
    var decideRefund = inStore("/refunds/" + refund + "/decision");
    assertThat(refusal(put(decideMove), shop.owner(), APPROVE)).isEqualTo("409 OWN_REQUEST");
    assertThat(refusal(put(decideRefund), shop.owner(), APPROVE)).isEqualTo("409 OWN_REQUEST");
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update membership set status = 'DISABLED' where role = 'MANAGER'").update());
    ok(put(decideMove), shop.owner(), APPROVE);
    ok(put(decideRefund), shop.owner(), APPROVE);
    ok(put(decideRefund), shop.owner(), APPROVE);
    assertThat(refusal(put(decideRefund), shop.owner(), REJECT)).isEqualTo("409 ALREADY_DECIDED");
    assertThat(number(orderView(), "$.refunded")).isEqualTo(1_000);
  }

  @Test
  void refundsNeverExceedWhatWasPaid() throws Exception {
    var paid = UUID.randomUUID();
    ok(put(payment(paid)), cashier, cash(100_000, 100_000));
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(refund(paid, UUID.randomUUID())), cashier, refundJson(60_000)),
                () -> status(put(refund(paid, UUID.randomUUID())), cashier, refundJson(60_000))))
        .containsExactlyInAnyOrder(204, 409);
    var id = UUID.randomUUID();
    ok(put(refund(paid, id)), cashier, refundJson(40_000));
    ok(put(refund(paid, id)), cashier, refundJson(40_000));
    assertThat(refusal(put(refund(paid, id)), cashier, refundJson(1)))
        .isEqualTo("409 REFUND_REUSED");
    assertThat(refusal(put(refund(paid, UUID.randomUUID())), cashier, refundJson(1)))
        .isEqualTo("409 REFUND_TOO_LARGE");

    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<List<String>>read(waiting, "$[*].orderLabel")).hasSize(2);
    // Hai người cùng duyệt một yêu cầu: tiền chỉ ra một lần.
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(inStore("/refunds/" + id + "/decision")), manager, APPROVE),
                () -> status(put(inStore("/refunds/" + id + "/decision")), shop.owner(), APPROVE)))
        .containsExactly(204, 204);
    assertThat(number(orderView(), "$.refunded")).isEqualTo(40_000);
    assertLedgerMatchesOrders();

    // Ca của người xin đóng rồi thì không còn ngăn nào để lấy tiền ra.
    ok(put(count(shift)), cashier, counted(0));
    var stuck =
        JsonPath.<List<String>>read(read(inStore("/cash-approvals"), manager), "$[*].id")
            .getFirst();
    assertThat(refusal(put(inStore("/refunds/" + stuck + "/decision")), manager, APPROVE))
        .isEqualTo("409 SHIFT_CLOSED");
    ok(put(inStore("/refunds/" + stuck + "/decision")), manager, REJECT);
    assertThat(read(inStore("/cash-approvals"), manager)).isEqualTo("[]");
  }

  @Test
  void paidItemsAreRefundedBeforeTheyCanBeCancelled() throws Exception {
    var paid = UUID.randomUUID();
    ok(put(payment(paid)), cashier, cash(100_000, 100_000));
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"QUALITY\"}");
    var decide = inStore("/cancel-requests/" + request + "/decision");
    assertThat(refusal(put(decide), manager, APPROVE)).isEqualTo("409 REFUND_FIRST");
    var refund = requestRefund(paid, 50_000);
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    ok(put(decide), manager, APPROVE);
    assertThat(number(orderView(), "$.due")).isZero();
    ok(put(inStore("/sessions/" + session + "/closed")), cashier, null);
    var today = BusinessDay.of(Instant.now());
    var day = read(inStore("/days/" + today), manager);
    assertThat(number(day, "$.sales.completedOrders")).isEqualTo(1);
    assertThat(number(day, "$.sales.sales")).isEqualTo(50_000);
    assertThat(number(day, "$.sales.hours.length()")).isEqualTo(1);
    assertThat(number(day, "$.sales.hours[0].sales")).isEqualTo(50_000);
    assertThat(number(day, "$.sales.hours[0].orders")).isEqualTo(1);
    assertThat(number(day, "$.sales.cancelledAmount")).isEqualTo(50_000);
    assertThat(number(day, "$.sales.wastedAmount")).isEqualTo(50_000);
    var list = read(inStore("/orders?date=" + today), cashier);
    assertThat(number(list, "$[0].total")).isEqualTo(50_000);
    assertThat(refusal(put(payment(UUID.randomUUID())), cashier, cash(1, 1)))
        .isEqualTo("409 ORDER_CLOSED");
    assertThat(number(read(inStore("/orders/" + order + "/payments"), cashier), "$[0].amount"))
        .isEqualTo(100_000);
  }

  @Test
  void tableClosesOncePaidInFull() throws Exception {
    var close = inStore("/sessions/" + session + "/closed");
    ok(put(payment(UUID.randomUUID())), cashier, cash(99_999, 100_000));
    assertThat(refusal(put(close), cashier, null)).isEqualTo("409 NOT_FULLY_PAID");
    ok(put(payment(UUID.randomUUID())), cashier, cash(1, 1));
    ok(put(close), cashier, null);
    assertThat(JsonPath.<String>read(orderView(), "$.status")).isEqualTo("COMPLETED");
  }

  @Test
  void oneOpenShiftPerDrawerAndPerPerson() throws Exception {
    ok(put(inStore("/shifts/" + shift)), cashier, openJson(drawer, 500_000));
    assertThat(refusal(put(inStore("/shifts/" + shift)), cashier, openJson(drawer, 1)))
        .isEqualTo("409 SHIFT_REUSED");
    var second = addDrawer("Quầy 2");
    assertThat(refusal(put(inStore("/shifts/" + UUID.randomUUID())), cashier, openJson(second, 0)))
        .isEqualTo("409 SHIFT_ALREADY_OPEN");
    assertThat(refusal(put(inStore("/shifts/" + UUID.randomUUID())), manager, openJson(drawer, 0)))
        .isEqualTo("409 DRAWER_IN_USE");
    var stop = drawerJson("Quầy 1", false).replace("}", ", \"version\": 0}");
    assertThat(refusal(put(inStore("/drawers/" + drawer)), manager, stop))
        .isEqualTo("409 DRAWER_IN_USE");
    assertThat(refusal(put(inStore("/drawers/" + drawer)), manager, drawerJson("Khác", true)))
        .isEqualTo("409 EDIT_CONFLICT");
    assertThat(number(read(inStore("/drawers"), cashier), "$.length()")).isEqualTo(2);

    var id = UUID.randomUUID();
    ok(put(movement(id)), cashier, moveJson("PAY_IN", 5));
    ok(put(movement(id)), cashier, moveJson("PAY_IN", 5));
    assertThat(refusal(put(movement(id)), cashier, moveJson("PAY_IN", 6)))
        .isEqualTo("409 MOVEMENT_REUSED");
  }

  @Test
  void managerMayCloseAShiftLeftOpenButOtherCashiersMayNot() throws Exception {
    var colleague = member("CASHIER", shop.store1());
    assertThat(status(put(count(shift)), colleague, counted(1))).isEqualTo(403);
    assertThat(status(put(movement(UUID.randomUUID())), colleague, moveJson("PAY_IN", 1)))
        .isEqualTo(404);
    ok(put(count(shift)), manager, counted(500_000));
  }

  @Test
  void ledgerCannotBeRewritten() throws Exception {
    ok(put(payment(UUID.randomUUID())), cashier, cash(1_000, 1_000));
    for (var sql :
        List.of(
            "update payment set amount = 1",
            "delete from payment",
            "delete from refund",
            "update refund set amount = 1",
            "update cash_movement set amount = 1",
            "update cash_shift set opening_cash = 1",
            "delete from cash_shift")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void rolesStoresAndTenantsAreEnforced() throws Exception {
    var paid = UUID.randomUUID();
    ok(put(payment(paid)), cashier, cash(1_000, 1_000));
    var refund = requestRefund(paid, 500);
    var move = move("PAY_OUT", 1_000);
    var today = BusinessDay.of(Instant.now());
    for (var role : List.of("WAITER", "KITCHEN")) {
      var person = member(role, shop.store1());
      assertThat(status(put(payment(UUID.randomUUID())), person, cash(1, 1))).isEqualTo(403);
      assertThat(status(put(count(shift)), person, counted(1))).isEqualTo(403);
      assertThat(status(get(inStore("/shifts/mine")), person, null)).isEqualTo(403);
      assertThat(status(get(inStore("/orders?date=" + today)), person, null)).isEqualTo(403);
    }
    assertThat(status(get(inStore("/days/" + today)), cashier, null)).isEqualTo(403);
    assertThat(status(get(inStore("/cash-approvals")), cashier, null)).isEqualTo(403);
    assertThat(status(put(inStore("/refunds/" + refund + "/decision")), cashier, APPROVE))
        .isEqualTo(403);
    assertThat(status(put(inStore("/cash-movements/" + move + "/decision")), cashier, APPROVE))
        .isEqualTo(403);

    var mine = "/api/v1/stores/" + shop.store1();
    assertMoneyHidden("/api/v1/stores/" + shop.store2(), shop.owner(), paid, refund, move);
    assertMoneyHidden(mine, member("MANAGER", shop.store2()), paid, refund, move);
    shop = openShop();
    assertMoneyHidden(mine, shop.owner(), paid, refund, move);
    assertMoneyHidden("/api/v1/stores/" + shop.store1(), shop.owner(), paid, refund, move);
  }

  /** docs/specs/TEN-9, AC10. */
  @Test
  void smallSpendingNeedsNoApprovalUntilTheShiftTotalIsReached() throws Exception {
    move("PAY_OUT", 5_000);
    assertThat(waitingMoves()).as("mặc định khoản nào cũng chờ").isEqualTo(1);
    setting("PETTY_CASH", 50_000);
    setting("PETTY_CASH_SHIFT", 80_000);

    var id = UUID.randomUUID();
    ok(put(movement(id)), cashier, moveJson("PAY_OUT", 50_000));
    ok(put(movement(id)), cashier, moveJson("PAY_OUT", 50_000));
    var shiftNow = read(inStore("/shifts/mine"), cashier);
    assertThat(JsonPath.<List<Boolean>>read(shiftNow, "$.shift.movements[*].allowed"))
        .containsExactly(false, true);
    assertThat(waitingMoves()).isEqualTo(1);

    move("PAY_OUT", 30_001); // quá tổng của ca
    move("PAY_OUT", 50_001); // quá mức mỗi khoản
    move("SAFE_DROP", 1_000);
    move("PAY_IN", 1_000);
    assertThat(waitingMoves()).isEqualTo(5);
    move("PAY_OUT", 30_000);
    assertThat(waitingMoves()).isEqualTo(5);
    assertThat(
            inTenant(shop.id(), () -> count("audit_log where action = 'CASH_SPENT_WITHIN_LIMIT'")))
        .isEqualTo(2);

    // 500.000 − 5.000 − 50.000 − 30.001 − 50.001 − 1.000 + 1.000 − 30.000
    var closed = ok(put(count(shift)), cashier, counted(334_998));
    assertThat(number(closed, "$.result.expected")).isEqualTo(334_998);
  }

  @Test
  void payingASupplierAlwaysWaits() throws Exception {
    setting("PETTY_CASH", 50_000);
    var supplier = UUID.randomUUID();
    ok(
        put("/api/v1/suppliers/" + supplier),
        shop.owner(),
        "{\"name\": \"Cô Ba\", \"active\": true}");
    ok(
        put(movement(UUID.randomUUID())),
        cashier,
        "{\"kind\": \"PAY_OUT\", \"amount\": 1000, \"reason\": \"Trả\", \"supplierId\": \"%s\"}"
            .formatted(supplier));
    assertThat(waitingMoves()).isEqualTo(1);
  }

  private long waitingMoves() throws Exception {
    return number(
        read(inStore("/days/" + BusinessDay.of(Instant.now())), manager), "$.pendingApprovals");
  }

  // Trợ giúp ----------------------------------------------------------------

  private void assertMoneyHidden(String store, UUID person, UUID paid, UUID refund, UUID move)
      throws Exception {
    assertThat(
            status(
                put(store + "/orders/" + order + "/payments/" + UUID.randomUUID()),
                person,
                cash(1, 1)))
        .isEqualTo(404);
    assertThat(
            status(
                put(store + "/payments/" + paid + "/refunds/" + UUID.randomUUID()),
                person,
                refundJson(1)))
        .isEqualTo(404);
    assertThat(status(put(store + "/refunds/" + refund + "/decision"), person, APPROVE))
        .isEqualTo(404);
    assertThat(status(put(store + "/cash-movements/" + move + "/decision"), person, APPROVE))
        .isEqualTo(404);
    assertThat(status(put(store + "/shifts/" + shift + "/count"), person, counted(1)))
        .isEqualTo(404);
    assertThat(status(put(store + "/shifts/" + UUID.randomUUID()), person, openJson(drawer, 1)))
        .isEqualTo(404);
  }

  /** {@code paid}, {@code refunded} trên đơn là bản chép; sổ giao dịch mới là gốc. */
  private void assertLedgerMatchesOrders() {
    long wrong =
        inTenant(
            shop.id(),
            () ->
                count(
                    """
                    sales_order o where paid <> (
                        select coalesce(sum(amount), 0) from payment p where p.order_id = o.id)
                      or refunded <> (select coalesce(sum(amount), 0) from refund r
                        where r.order_id = o.id and r.status = 'APPROVED')\
                    """));
    assertThat(wrong).isZero();
  }

  private void newOrder(int quantity) throws Exception {
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        manager,
        "{\"area\": \"A\", \"name\": \"%s\", \"position\": 0, \"active\": true}"
            .formatted("Bàn " + table.toString().substring(0, 8)));
    session = UUID.randomUUID();
    var opened =
        ok(put(inStore("/sessions/" + session)), cashier, "{\"tableId\": \"" + table + "\"}");
    order = UUID.fromString(JsonPath.read(opened, "$.orderId"));
    var sent =
        ok(
            put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
            cashier,
            "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
                .formatted(pho, quantity));
    line = UUID.fromString(JsonPath.read(sent, "$.lines[0].id"));
    ok(put(inStore("/order-lines/" + line + "/status")), cashier, "{\"status\": \"SERVED\"}");
  }

  private UUID addDrawer(String name) throws Exception {
    var id = UUID.randomUUID();
    ok(put(inStore("/drawers/" + id)), shop.owner(), drawerJson(name, true));
    return id;
  }

  private UUID move(String kind, long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(put(movement(id)), cashier, moveJson(kind, amount));
    return id;
  }

  private UUID requestRefund(UUID paid, long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(put(refund(paid, id)), cashier, refundJson(amount));
    return id;
  }

  private String orderView() throws Exception {
    return read(inStore("/orders/" + order), cashier);
  }

  private String payment(UUID id) {
    return inStore("/orders/" + order + "/payments/" + id);
  }

  private String refund(UUID paid, UUID id) {
    return inStore("/payments/" + paid + "/refunds/" + id);
  }

  private String movement(UUID id) {
    return inStore("/shifts/" + shift + "/movements/" + id);
  }

  private String count(UUID id) {
    return inStore("/shifts/" + id + "/count");
  }

  private static String cash(long amount, long tendered) {
    return "{\"amount\": %d, \"tendered\": %d}".formatted(amount, tendered);
  }

  private static String counted(long amount) {
    return "{\"countedCash\": " + amount + "}";
  }

  private static String openJson(UUID drawer, long cash) {
    return "{\"drawerId\": \"%s\", \"openingCash\": %d}".formatted(drawer, cash);
  }

  private static String drawerJson(String name, boolean active) {
    return "{\"name\": \"%s\", \"active\": %b}".formatted(name, active);
  }

  private static String moveJson(String kind, long amount) {
    return "{\"kind\": \"%s\", \"amount\": %d, \"reason\": \"Mua đá\"}".formatted(kind, amount);
  }

  private static String refundJson(long amount) {
    return "{\"amount\": %d, \"reason\": \"Món nguội\"}".formatted(amount);
  }
}

package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import vn.omnistock.ShopIT;

/** docs/specs/PAY-7-tien-coc. Mỗi bill là một món hàng 400.000 bán ở quầy. */
class DepositIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID cashier;
  UUID manager;
  UUID item;
  UUID shift;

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
        {"categoryId": "%s", "name": "Bánh kem", "price": 400000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category));
    shift = openShift(cashier, "Quầy");
  }

  @Test
  void aDepositIsInTheDrawerButIsNotASale() throws Exception {
    var id = UUID.randomUUID();
    var one = ok(put(path(id)), cashier, taken(500_000));
    ok(put(path(id)), cashier, taken(500_000));
    assertThat(number(one, "$.left")).isEqualTo(500_000);
    assertThat(JsonPath.<String>read(one, "$.phone")).isEqualTo("0901234567");
    assertThat(refusal(put(path(id)), cashier, taken(400_000))).isEqualTo("409 DEPOSIT_REUSED");
    assertThat(refusal(put(path(UUID.randomUUID())), manager, taken(500_000)))
        .isEqualTo("409 NO_OPEN_SHIFT");
    var result = close(500_000);
    assertThat(number(result, "$.result.depositsIn")).isEqualTo(500_000);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void usingADepositPaysTheBillWithoutNewCash() throws Exception {
    var id = take(500_000);
    var order = sale();
    var payment = UUID.randomUUID();
    ok(put(use(id, payment)), cashier, bill(order, 400_000));
    var after = ok(put(use(id, payment)), cashier, bill(order, 400_000));
    assertThat(number(after, "$.left")).isEqualTo(100_000);
    assertThat(refusal(put(use(id, payment)), cashier, bill(order, 300_000)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(number(read(inStore("/orders/" + order), cashier), "$.due")).isZero();
    var paid = read(inStore("/orders/" + order + "/payments"), cashier);
    assertThat(JsonPath.<String>read(paid, "$[0].method")).isEqualTo("DEPOSIT");
    assertThat(JsonPath.<String>read(paid, "$[0].customer")).isEqualTo("Chị Lan");
    var result = close(500_000);
    assertThat(number(result, "$.result.byDeposit")).isEqualTo(400_000);
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void neitherTheBillNorTheDepositGoesBelowZero() throws Exception {
    var order = sale();
    assertThat(refusal(put(use(take(500_000))), cashier, bill(order, 400_001)))
        .isEqualTo("409 OVERPAID");
    assertThat(refusal(put(use(take(100_000))), cashier, bill(order, 100_001)))
        .isEqualTo("409 DEPOSIT_TOO_SMALL");
  }

  @Test
  void twoTillsCannotSpendTheSameDepositTwice() throws Exception {
    var other = member("CASHIER", shop.store1());
    openShift(other, "Hai");
    var id = take(400_000);
    var first = sale();
    var second = sale();
    var statuses =
        overlapAtAudit(
            () -> status(put(use(id)), cashier, bill(first, 400_000)),
            () -> status(put(use(id)), other, bill(second, 400_000)));
    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    assertThat(left(id)).isZero();
  }

  @Test
  void givingBackLeavesTheDrawerAtOnceAndNeedsSomeoneElse() throws Exception {
    var id = take(500_000);
    var movement = UUID.randomUUID();
    ok(put(giveBack(id, movement)), cashier, end(100_000));
    var asked = ok(put(giveBack(id, movement)), cashier, end(100_000));
    assertThat(number(asked, "$.left")).isEqualTo(400_000);
    assertThat(number(asked, "$.waiting")).isEqualTo(100_000);
    assertThat(refusal(put(giveBack(id, UUID.randomUUID())), cashier, end(400_001)))
        .isEqualTo("409 DEPOSIT_TOO_SMALL");
    var decision = inStore("/cash-movements/" + movement + "/decision");
    assertThat(status(put(decision), cashier, APPROVE)).isEqualTo(403);
    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].kind")).isEqualTo("DEPOSIT_OUT");
    assertThat(JsonPath.<String>read(waiting, "$[0].depositor")).isEqualTo("Chị Lan");
    ok(put(decision), manager, APPROVE);
    ok(put(decision), manager, APPROVE);
    assertThat(left(id)).isEqualTo(400_000);
    var result = close(400_000);
    assertThat(number(result, "$.result.depositsOut")).isEqualTo(100_000);
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void aRefusedReturnPutsEverythingBack() throws Exception {
    var id = take(500_000);
    var movement = UUID.randomUUID();
    ok(put(giveBack(id, movement)), cashier, end(500_000));
    var decision = inStore("/cash-movements/" + movement + "/decision");
    ok(put(decision), manager, REJECT);
    ok(put(decision), manager, REJECT);
    assertThat(left(id)).isEqualTo(500_000);
    assertThat(number(close(500_000), "$.result.difference")).isZero();
  }

  @Test
  void aManagerWhoAsksCannotApproveIt() throws Exception {
    var id = take(500_000);
    openShift(manager, "Hai");
    var movement = UUID.randomUUID();
    ok(put(giveBack(id, movement)), manager, end(500_000));
    assertThat(status(put(inStore("/cash-movements/" + movement + "/decision")), manager, APPROVE))
        .isIn(403, 409);
  }

  @Test
  void keepingIsForManagersAndMovesNoCash() throws Exception {
    var id = take(500_000);
    ok(put(use(id)), cashier, bill(sale(), 200_000));
    var kept = path(id) + "/kept";
    assertThat(status(put(kept), cashier, end(300_000))).isEqualTo(403);
    assertThat(refusal(put(kept), manager, end(500_000))).isEqualTo("409 DEPOSIT_CHANGED");
    ok(put(kept), manager, end(300_000));
    var after = ok(put(kept), manager, end(300_000));
    assertThat(number(after, "$.left")).isZero();
    assertThat(JsonPath.<List<Object>>read(after, "$.lines[?(@.kind == 'KEPT')]")).hasSize(1);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where action = 'DEPOSIT_KEPT'"
                            + " and payload::text like '%Khách bỏ%'")))
        .isEqualTo(1);
    var result = close(500_000);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void refundingABillPaidByDepositIsCash() throws Exception {
    var id = take(500_000);
    var payment = UUID.randomUUID();
    ok(put(use(id, payment)), cashier, bill(sale(), 400_000));
    var refund = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + payment + "/refunds/" + refund)),
        cashier,
        "{\"amount\": 400000, \"reason\": \"Khách đổi ý\"}");
    ok(put(inStore("/refunds/" + refund + "/decision")), manager, APPROVE);
    assertThat(left(id)).isEqualTo(100_000);
    var result = close(100_000);
    assertThat(number(result, "$.result.refunds")).isEqualTo(400_000);
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void aDepositFollowsABookingOfTheSameStore() throws Exception {
    var booking = UUID.randomUUID();
    ok(
        put(inStore("/bookings/" + booking)),
        cashier,
        """
        {"guestName": "Chị Lan", "phone": null, "guests": 4, "startsAt": "%s", "minutes": 120,
         "tableId": null, "note": null, "version": null}\
        """
            .formatted(Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS)));
    assertThat(
            status(put(path(UUID.randomUUID())), cashier, taken(500_000, UUID.randomUUID(), null)))
        .isEqualTo(404);
    var id = UUID.randomUUID();
    ok(put(path(id)), cashier, taken(500_000, booking, null));
    var waiter = member("WAITER", shop.store1());
    assertThat(JsonPath.<List<String>>read(read(inStore("/deposits/bookings"), waiter), "$"))
        .containsExactly(booking.toString());
    ok(
        put(inStore("/bookings/" + booking + "/ended")),
        cashier,
        "{\"reason\": \"GUEST_CANCELLED\"}");
    assertThat(left(id)).isEqualTo(500_000);
  }

  @Test
  void aBookedDepositSpentOnSomeoneElsesBillIsReported() throws Exception {
    var booking = book();
    var id = UUID.randomUUID();
    ok(put(path(id)), cashier, taken(500_000, booking, null));
    ok(put(use(id)), cashier, bill(sale(), 60_000));
    assertThat(rules()).as("mới 60.000").isEmpty();
    var second = sale();
    var payment = UUID.randomUUID();
    ok(put(use(id, payment)), cashier, bill(second, 40_000));
    ok(put(use(id, payment)), cashier, bill(second, 40_000));
    var list = read(inStore("/risk-alerts"), shop.owner());
    assertThat(rules()).containsExactly("DEPOSIT_ELSEWHERE");
    assertThat(number(list, "$[0].amount")).as("chia ra hai bill vẫn cộng").isEqualTo(100_000);
    assertThat(JsonPath.<String>read(list, "$[0].orderId")).isEqualTo(second.toString());
    assertThat(JsonPath.<List<String>>read(list, "$[0].people"))
        .containsExactly(cashier.toString());
  }

  @Test
  void theBookedGuestsOwnBillIsNotReported() throws Exception {
    var booking = book();
    var id = UUID.randomUUID();
    ok(put(path(id)), cashier, taken(500_000, booking, null));
    var seated =
        ok(
            put(inStore("/bookings/" + booking + "/seated")),
            cashier,
            "{\"tableId\": \"%s\"}".formatted(table("Bàn 1")));
    var session = JsonPath.<String>read(seated, "$.sessionId");
    var own =
        UUID.fromString(JsonPath.read(read(inStore("/sessions/" + session), cashier), "$.orderId"));
    order(own);
    // Khách sang ngồi chung bàn khác: bill của mình vẫn là của mình.
    var other = UUID.randomUUID();
    ok(
        put(inStore("/sessions/" + other)),
        cashier,
        "{\"tableId\": \"%s\"}".formatted(table("Bàn 2")));
    ok(
        put(inStore("/sessions/" + other + "/tables/" + table("Bàn 1"))),
        cashier,
        "{\"sessionId\": \"%s\", \"oneBill\": false}".formatted(session));
    ok(put(use(id)), cashier, bill(own, 200_000));
    assertThat(rules()).isEmpty();
    ok(put(use(id)), cashier, bill(sale(), 200_000));
    assertThat(rules()).containsExactly("DEPOSIT_ELSEWHERE");
  }

  @Test
  void ownersAndDepositsWithoutABookingAreNotReported() throws Exception {
    ok(put(use(take(500_000))), cashier, bill(sale(), 400_000));
    openShift(shop.owner(), "Hai");
    var id = UUID.randomUUID();
    ok(put(path(id)), cashier, taken(500_000, book(), null));
    ok(put(use(id)), shop.owner(), bill(sale(), 400_000));
    assertThat(rules()).isEmpty();
  }

  @Test
  void marketplaceOrdersTakeNoDeposit() throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + order)),
        cashier,
        """
        {"channel": "SHOPEE", "channelCode": "SP1", "guest": null,
         "lines": [{"itemId": "%s", "optionIds": [], "quantity": 1}]}\
        """
            .formatted(item));
    assertThat(refusal(put(use(take(500_000))), cashier, bill(order, 100_000)))
        .isEqualTo("409 MARKETPLACE_NO_DEPOSIT");
  }

  @Test
  void namesGoThirtyDaysAfterTheMoneyIsGone() throws Exception {
    var done = take(100_000);
    ok(put(path(done) + "/kept"), manager, end(100_000));
    var open = take(100_000);
    var admin =
        JdbcClient.create(
            new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
    admin
        .sql("update deposit_entry set at = at - interval '31 days' where deposit_id in (?, ?)")
        .params(done, open)
        .update();
    admin
        .sql("update deposit set created_at = created_at - interval '31 days' where id in (?, ?)")
        .params(done, open)
        .update();
    take(100_000);
    assertThat(
            inTenant(
                shop.id(),
                () -> count("deposit where guest_name = 'Đã xóa tên' and phone is null")))
        .isEqualTo(1);
    assertThat(read(path(null), cashier)).contains(open.toString()).doesNotContain(done.toString());
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where payload::text like '%Chị Lan%'"
                            + " or payload::text like '%901234567%'")))
        .isZero();
  }

  @Test
  void othersSeeNothingAndTheBookCannotBeRewritten() throws Exception {
    var id = take(500_000);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE", "DRIVER")) {
      assertThat(status(get(path(null)), member(role, shop.store1()), null)).isEqualTo(403);
    }
    var elsewhere = "/api/v1/stores/" + shop.store2() + "/deposits/" + id + "/kept";
    assertThat(status(put(elsewhere), shop.owner(), end(500_000))).isEqualTo(404);
    for (var change :
        List.of(
            "update deposit_entry set amount = 1",
            "delete from deposit_entry",
            "update deposit set amount = 1",
            "delete from deposit")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(change).update()))
          .isInstanceOf(DataAccessException.class);
    }
    var here = path(id) + "/kept";
    shop = openShop();
    assertThat(status(put(here), shop.owner(), end(500_000))).isEqualTo(404);
  }

  @Test
  void queriesDoNotGrowWithTheNumberOfDeposits() throws Exception {
    take(100_000);
    long one = statementsFor(() -> read(path(null), cashier));
    for (int i = 0; i < 5; i++) {
      take(100_000);
    }
    assertThat(statementsFor(() -> read(path(null), cashier))).isEqualTo(one);
  }

  // ---

  private final Map<String, UUID> tables = new HashMap<>();

  private UUID table(String name) throws Exception {
    var id = tables.get(name);
    if (id == null) {
      id = UUID.randomUUID();
      tables.put(name, id);
      ok(
          put(inStore("/tables/" + id)),
          manager,
          "{\"area\": \"Trệt\", \"name\": \"%s\", \"position\": 0, \"active\": true}"
              .formatted(name));
    }
    return id;
  }

  private void order(UUID order) throws Exception {
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}]}".formatted(item));
  }

  /** Lần đặt bàn sắp tới trong cùng ngày kinh doanh. */
  private UUID book() throws Exception {
    var booking = UUID.randomUUID();
    ok(
        put(inStore("/bookings/" + booking)),
        cashier,
        """
        {"guestName": "Chị Lan", "phone": null, "guests": 4, "startsAt": "%s", "minutes": 120,
         "tableId": null, "note": null, "version": null}\
        """
            .formatted(Instant.now().plus(1, ChronoUnit.MINUTES).truncatedTo(ChronoUnit.SECONDS)));
    return booking;
  }

  private List<String> rules() throws Exception {
    return JsonPath.read(read(inStore("/risk-alerts"), shop.owner()), "$[*].rule");
  }

  private UUID openShift(UUID person, String drawerName) throws Exception {
    var drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        manager,
        "{\"name\": \"%s\", \"active\": true}".formatted(drawerName));
    var id = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + id)),
        person,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    return id;
  }

  private UUID take(long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(put(path(id)), cashier, taken(amount));
    return id;
  }

  private static String taken(long amount) {
    return taken(amount, null, "Bánh sinh nhật");
  }

  private static String taken(long amount, UUID booking, String note) {
    return """
    {"guestName": "Chị Lan", "phone": "+84 901 234 567", "note": %s, "bookingId": %s,
     "amount": %d}\
    """
        .formatted(quoted(note), quoted(booking), amount);
  }

  private static String quoted(Object value) {
    return value == null ? "null" : "\"" + value + "\"";
  }

  private static String bill(UUID order, long amount) {
    return "{\"orderId\": \"%s\", \"amount\": %d}".formatted(order, amount);
  }

  private static String end(long amount) {
    return "{\"amount\": %d, \"reason\": \"Khách bỏ\"}".formatted(amount);
  }

  private String path(UUID id) {
    return inStore("/deposits" + (id == null ? "" : "/" + id));
  }

  private String use(UUID id) {
    return use(id, UUID.randomUUID());
  }

  private String use(UUID id, UUID payment) {
    return path(id) + "/uses/" + payment;
  }

  private String giveBack(UUID id, UUID movement) {
    return path(id) + "/returns/" + movement;
  }

  private long left(UUID id) throws Exception {
    return JsonPath.<List<Number>>read(
            read(path(null), cashier), "$[?(@.id == '%s')].left".formatted(id))
        .getFirst()
        .longValue();
  }

  private UUID sale() throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + order)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}".formatted(item));
    return order;
  }

  private String close(long counted) throws Exception {
    return ok(
        put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": " + counted + "}");
  }
}

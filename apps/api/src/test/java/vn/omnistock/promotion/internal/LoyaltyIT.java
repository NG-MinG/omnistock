package vn.omnistock.promotion.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.dao.DataAccessException;

/** Điểm và hạng trong docs/specs/CRM-2. */
class LoyaltyIT extends PromotionCase {
  @Test
  void aFinishedBillEarnsOnceAtTheRateOfTheTier() throws Exception {
    var order = shirtsFor(guest, 2);
    assertThat(number(read(memberOf(order), cashier), "$.member.earning")).isEqualTo(10_000);
    assertThat(points()).isZero();
    finish(order);
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
    assertThat(points()).isEqualTo(10_000);
    assertThat(number(read(memberOf(order), cashier), "$.member.earned")).isEqualTo(10_000);

    // Mua đủ 1 triệu thì từ bill sau mới tích 10%.
    finish(shirtsFor(guest, 8));
    assertThat(points()).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(ledger(), "$.standing.tier.name")).isEqualTo("Vàng");
    finish(shirtsFor(guest, 1));
    assertThat(points()).isEqualTo(60_000);
  }

  @Test
  void theServiceChargeEarnsNothing() throws Exception {
    ok(put(inStore("/service-charge")), shop.owner(), "{\"percent\": 5}");
    var table = UUID.randomUUID();
    ok(
        put(inStore("/tables/" + table)),
        shop.owner(),
        "{\"area\": \"A\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    var session = inStore("/sessions/" + UUID.randomUUID());
    var opened = ok(put(session), cashier, "{\"tableId\": \"%s\"}".formatted(table));
    var order = UUID.fromString(JsonPath.read(opened, "$.orderId"));
    ok(
        put(inStore("/orders/" + order + "/rounds/" + UUID.randomUUID())),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 4}]}".formatted(pho));
    attach(order, guest);
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    ok(put(inStore("/order-lines/" + line + "/status")), cashier, "{\"status\": \"SERVED\"}");
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 210000, \"tendered\": 210000}");
    ok(put(session + "/closed"), cashier, null);
    assertThat(points()).isEqualTo(10_000);
  }

  @Test
  void pointsPayPartOfTheBillAndThatPartEarnsNothing() throws Exception {
    grant(10_000);
    var order = shirtsFor(guest, 1);
    var id = UUID.randomUUID();
    ok(put(usePoints(order, id)), cashier, pointsJson(10_000));
    ok(put(usePoints(order, id)), cashier, pointsJson(10_000));
    assertThat(refusal(put(usePoints(order, id)), cashier, pointsJson(9_000)))
        .isEqualTo("409 DISCOUNT_REUSED");
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(1_000)))
        .isEqualTo("409 NOT_ENOUGH_POINTS");
    assertThat(total(order)).isEqualTo(90_000);
    assertThat(points()).isZero();
    finish(order);
    assertThat(points()).isEqualTo(4_500);
  }

  /** AC17. */
  @Test
  void marketplaceOrdersNeitherEarnNorSpend() throws Exception {
    var order = UUID.randomUUID();
    var lines = "\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]";
    ok(
        put(inStore("/counter-sales/" + order)),
        cashier,
        ("{\"channel\": \"SHOPEE\", \"channelCode\": \"2412ABC\", " + lines + "}")
            .formatted(shirt));
    assertThat(refusal(put(memberOf(order)), cashier, memberJson(guest)))
        .isEqualTo("409 MARKETPLACE_BILL");
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(1_000)))
        .isEqualTo("409 MARKETPLACE_BILL");
    var voucher = inStore("/orders/" + order + "/vouchers/" + UUID.randomUUID());
    assertThat(refusal(put(voucher), cashier, "{\"code\": \"TET2027\"}"))
        .isEqualTo("409 MARKETPLACE_BILL");
    finish(order);
    assertThat(points()).isZero();

    var chat = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + chat)),
        cashier,
        ("{\"channel\": \"ZALO\", " + lines + "}").formatted(shirt));
    attach(chat, guest);
    finish(chat);
    assertThat(points()).as("khách nhắn tin là khách của cửa hàng").isEqualTo(5_000);
  }

  @Test
  void refusalsTakeNothing() throws Exception {
    grant(500_000);
    var order = shirtsFor(guest, 1);
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(101_000)))
        .isEqualTo("409 POINTS_TOO_MANY");
    assertThat(
            refusal(
                put(usePoints(order)), cashier, "{\"points\": 1000, \"phone\": \"0901234568\"}"))
        .isEqualTo("409 PHONE_MISMATCH");
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(1_500)))
        .isEqualTo("400 VALIDATION_FAILED");
    assertThat(refusal(put(usePoints(shirts(1))), cashier, pointsJson(1_000)))
        .isEqualTo("409 MEMBER_NEEDED");
    ok(put(usePoints(order)), cashier, pointsJson(1_000));
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(1_000)))
        .isEqualTo("409 POINTS_EXIST");
    assertThat(points()).isEqualTo(499_000);
    assertThat(total(order)).isEqualTo(99_000);
  }

  @Test
  void anOverdueDebtorCannotSpendPoints() throws Exception {
    grant(5_000);
    ok(
        put("/api/v1/customers/" + guest + "/adjustments/" + UUID.randomUUID()),
        shop.owner(),
        "{\"storeId\": \"%s\", \"amount\": 1000, \"note\": \"Nợ cũ\"}".formatted(shop.store1()));
    asAdmin()
        .sql("update customer_entry set business_date = business_date - 31 where customer_id = ?")
        .param(guest)
        .update();
    assertThat(refusal(put(usePoints(shirtsFor(guest, 1))), cashier, pointsJson(1_000)))
        .isEqualTo("409 CREDIT_OVERDUE");
  }

  @Test
  void twoTillsCannotSpendTheSamePoints() throws Exception {
    grant(50_000);
    var first = usePoints(shirtsFor(guest, 1));
    var second = usePoints(shirtsFor(guest, 1));
    var statuses =
        overlap(
            "customer",
            guest,
            () -> status(put(first), cashier, pointsJson(50_000)),
            () -> status(put(second), manager, pointsJson(50_000)));
    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
    assertThat(points()).isZero();
  }

  @Test
  void afterPrintingSomeoneElseApprovesAndRejectingGivesBack() throws Exception {
    grant(20_000);
    var order = shirtsFor(guest, 1);
    print(order);
    var id = UUID.randomUUID();
    var sent = ok(put(usePoints(order, id)), cashier, pointsJson(20_000));
    assertThat(JsonPath.<Boolean>read(sent, "$.waiting")).isTrue();
    assertThat(total(order)).isEqualTo(100_000);
    assertThat(points()).isZero();
    var waiting = read(inStore("/discounts"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].kind")).isEqualTo("POINTS");
    assertThat(number(waiting, "$[0].totalAfter")).isEqualTo(80_000);
    // Điểm không xét hạn mức 20% của quản lý.
    assertThat(JsonPath.<Boolean>read(waiting, "$[0].canDecide")).isTrue();
    ok(put(decision(id)), manager, REJECT);
    ok(put(decision(id)), manager, REJECT);
    assertThat(points()).isEqualTo(20_000);

    var again = UUID.randomUUID();
    ok(put(usePoints(order, again)), cashier, pointsJson(20_000));
    ok(put(decision(again)), manager, APPROVE);
    assertThat(total(order)).isEqualTo(80_000);
    ok(put(removed(again)), cashier, null);
    assertThat(points()).isEqualTo(20_000);
    assertThat(total(order)).isEqualTo(100_000);
  }

  @Test
  void pointsNeverPushTheBillBelowWhatWasPaid() throws Exception {
    grant(20_000);
    var order = shirtsFor(guest, 1);
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": 90000, \"tendered\": 90000}");
    assertThat(refusal(put(usePoints(order)), cashier, pointsJson(20_000)))
        .isEqualTo("409 REFUND_FIRST");
    assertThat(points()).isEqualTo(20_000);
  }

  /** Bill 200.000 dùng 10.000 điểm, tích 9.500. */
  @ParameterizedTest
  @CsvSource({"2, 190000, 50000", "1, 95000, 49750"})
  void returnedGoodsUndoTheirShareOfPoints(int quantity, long refunded, long left)
      throws Exception {
    grant(50_000);
    var order = shirtsFor(guest, 2);
    ok(put(usePoints(order)), cashier, pointsJson(10_000));
    finish(order);
    assertThat(points()).isEqualTo(49_500);
    giveBack(order, quantity, refunded);
    assertThat(points()).isEqualTo(left);
    assertThat(number(ledger(), "$.standing.spent")).isEqualTo(190_000 - refunded);
  }

  @Test
  void aBillPaidEntirelyWithPointsCanStillBeReturned() throws Exception {
    grant(100_000);
    var order = shirtsFor(guest, 1);
    ok(put(usePoints(order)), cashier, pointsJson(100_000));
    finish(order);
    assertThat(points()).isZero();
    giveBack(order, 1, 0);
    assertThat(points()).isEqualTo(100_000);
  }

  @Test
  void spentPointsLeaveADebtWhenTheirGoodsComeBack() throws Exception {
    var first = shirtsFor(guest, 4);
    finish(first);
    var second = shirtsFor(guest, 1);
    ok(put(usePoints(second)), cashier, pointsJson(20_000));
    finish(second);
    giveBack(first, 4, 400_000);
    assertThat(points()).isEqualTo(-16_000);
    assertThat(refusal(put(usePoints(shirtsFor(guest, 1))), cashier, pointsJson(1_000)))
        .isEqualTo("409 NOT_ENOUGH_POINTS");
  }

  @Test
  void onlyTheUnusedPartOfOldPointsExpires() throws Exception {
    grant(30_000);
    var early = shirtsFor(guest, 1);
    var use = UUID.randomUUID();
    ok(put(usePoints(early, use)), cashier, pointsJson(10_000));
    expireEverything();
    assertThat(points()).isZero();
    assertThat(number(read("/api/v1/loyalty/program", manager), "$.outstanding")).isZero();
    grant(5_000);
    assertThat(points()).isEqualTo(5_000);
    assertThat(number(read("/api/v1/loyalty/program", manager), "$.outstanding")).isEqualTo(5_000);
    assertThat(refusal(put(usePoints(shirtsFor(guest, 1))), cashier, pointsJson(6_000)))
        .isEqualTo("409 NOT_ENOUGH_POINTS");
    // Trả lại điểm đã quá hạn thì điểm vẫn quá hạn: dùng rồi bỏ không kéo dài được hạn.
    ok(put(removed(use)), cashier, null);
    assertThat(points()).isEqualTo(5_000);
    ok(put(usePoints(shirtsFor(guest, 1))), cashier, pointsJson(5_000));
    assertThat(points()).isZero();
  }

  @Test
  void pointsAboutToExpireAreShown() throws Exception {
    grant(30_000);
    asAdmin()
        .sql("update point_entry set expires_on = ? where customer_id = ?")
        .params(today().plusDays(10), guest)
        .update();
    grant(7_000);
    ok(put(usePoints(shirtsFor(guest, 1))), cashier, pointsJson(10_000));
    assertThat(points()).isEqualTo(27_000);
    assertThat(number(ledger(), "$.standing.expiring")).isEqualTo(20_000);
  }

  @Test
  void switchingOffStopsEarningButKeepsWhatPeopleHave() throws Exception {
    grant(10_000);
    program(false, 0);
    var order = shirtsFor(guest, 1);
    ok(put(usePoints(order)), cashier, pointsJson(10_000));
    finish(order);
    assertThat(points()).isZero();
    assertThat(refusal(put("/api/v1/loyalty/program"), shop.owner(), programJson(true, 0)))
        .isEqualTo("409 EDIT_CONFLICT");
  }

  @Test
  void theMemberCannotChangeWhileTheirPointsAreOnTheBill() throws Exception {
    grant(10_000);
    var other = enrol("Anh Nam", "0912345678");
    var order = shirtsFor(guest, 1);
    var use = UUID.randomUUID();
    ok(put(usePoints(order, use)), cashier, pointsJson(10_000));
    for (var next : new UUID[] {other, null}) {
      assertThat(refusal(put(memberOf(order)), cashier, memberJson(next)))
          .isEqualTo("409 BENEFIT_IN_USE");
    }
    ok(put(removed(use)), cashier, null);
    attach(order, other);
    attach(order, null);
    attach(order, other);
    finish(order);
    assertThat(points()).isEqualTo(10_000);
    assertThat(refusal(put(memberOf(order)), cashier, memberJson(guest)))
        .isEqualTo("409 ORDER_CLOSED");
  }

  @Test
  void aCancelledBillGivesPointsBackAndEarnsNothing() throws Exception {
    grant(50_000);
    var order = bowls(1);
    attach(order, guest);
    ok(put(usePoints(order)), cashier, pointsJson(50_000));
    cancelAll(order);
    assertThat(total(order)).isZero();
    finish(order, "takeaways");
    assertThat(JsonPath.<String>read(view(order), "$.status")).isEqualTo("CANCELLED");
    assertThat(points()).isEqualTo(50_000);
  }

  @Test
  void thirdBillOfTheDayRaisesOneAlertAndStillEarns() throws Exception {
    for (int i = 0; i < 4; i++) {
      finish(shirtsFor(guest, 1));
    }
    assertThat(points()).isEqualTo(20_000);
    var alerts = read(inStore("/risk-alerts"), manager);
    assertThat(JsonPath.<List<String>>read(alerts, "$[*].rule")).containsExactly("POINTS_OFTEN");
    assertThat(JsonPath.<String>read(alerts, "$[0].customer")).isEqualTo("Chị Lan");
    assertThat(number(alerts, "$[0].hits")).isEqualTo(4);
    assertThat(number(alerts, "$[0].amount")).isEqualTo(400_000);
    assertThat(JsonPath.<List<String>>read(alerts, "$[0].people")).hasSize(1);
  }

  @Test
  void erasingTheCustomerEmptiesThePointsAndOpenBillsStillClose() throws Exception {
    grant(9_000);
    var order = shirtsFor(guest, 1);
    ok(put("/api/v1/customers/" + guest + "/erasure"), shop.owner(), null);
    finish(order);
    assertThat(number(read("/api/v1/loyalty/program", manager), "$.outstanding")).isZero();
    assertThat(JsonPath.<Object>read(read(memberOf(order), cashier), "$.member")).isNull();
    assertThat(status(get("/api/v1/loyalty/members/" + guest), manager, null)).isEqualTo(404);
  }

  @Test
  void olderPointEntriesAreReachedPageByPage() throws Exception {
    for (int i = 1; i <= 5; i++) {
      grant(1_000L * i);
    }
    assertThat(readInPages("/api/v1/loyalty/members/" + guest, manager, "$.entries")).hasSize(5);
  }

  @Test
  void everyRoleDoesOnlyItsPart() throws Exception {
    var give = "{\"points\": 1000, \"note\": \"Tặng\"}";
    for (var person : List.of(cashier, manager)) {
      assertThat(status(put("/api/v1/loyalty/program"), person, programJson(true, 0)))
          .isEqualTo(403);
      assertThat(status(put(adjustment(UUID.randomUUID())), person, give)).isEqualTo(403);
    }
    assertThat(status(get("/api/v1/loyalty/members/" + guest), cashier, null)).isEqualTo(403);
    assertThat(status(get("/api/v1/loyalty/program"), cashier, null)).isEqualTo(403);
    var order = shirts(1);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      var person = member(role, shop.store1());
      assertThat(status(put(memberOf(order)), person, memberJson(guest))).isEqualTo(403);
      assertThat(status(put(usePoints(order)), person, pointsJson(1_000))).isEqualTo(403);
    }
    var elsewhere = member("CASHIER", shop.store2());
    assertThat(status(put(memberOf(order)), elsewhere, memberJson(guest))).isEqualTo(404);
    var mine = guest;
    shop = openShop();
    assertThat(status(get("/api/v1/loyalty/members/" + mine), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(memberOf(order)), shop.owner(), memberJson(null))).isEqualTo(404);
  }

  @Test
  void adjustingIsRecordedOnceAndNeverBelowZero() throws Exception {
    var id = UUID.randomUUID();
    var give = "{\"points\": 5000, \"note\": \"Thẻ cũ\"}";
    ok(put(adjustment(id)), shop.owner(), give);
    ok(put(adjustment(id)), shop.owner(), give);
    assertThat(refusal(put(adjustment(id)), shop.owner(), give.replace("5000", "6000")))
        .isEqualTo("409 ENTRY_REUSED");
    assertThat(
            refusal(
                put(adjustment(UUID.randomUUID())),
                shop.owner(),
                "{\"points\": -5001, \"note\": \"Sửa\"}"))
        .isEqualTo("409 NOT_ENOUGH_POINTS");
    assertThat(points()).isEqualTo(5_000);
  }

  @Test
  void theBookCannotBeRewritten() throws Exception {
    grant(5_000);
    for (var sql :
        List.of(
            "update point_entry set points = 9",
            "delete from point_entry",
            "delete from bill_member",
            "delete from loyalty_program")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .isInstanceOf(DataAccessException.class);
    }
  }

  @Test
  void tiersMustRise() throws Exception {
    var bad = programJson(true, 0).replace("\"minSpent\": 0", "\"minSpent\": 5");
    assertThat(refusal(put("/api/v1/loyalty/program"), shop.owner(), bad))
        .isEqualTo("400 VALIDATION_FAILED");
    var falling = programJson(true, 0).replace("\"permille\": 100", "\"permille\": 40");
    assertThat(refusal(put("/api/v1/loyalty/program"), shop.owner(), falling))
        .isEqualTo("400 VALIDATION_FAILED");
  }

  @Test
  void cashiersEnrolButOnlyWithANewNumber() throws Exception {
    var id = UUID.randomUUID();
    var path = "/api/v1/customers/" + id + "/enrolment";
    var body = "{\"name\": \"Bà Tám\", \"phone\": \"+84 987 654 321\"}";
    ok(put(path), cashier, body);
    ok(put(path), cashier, body);
    assertThat(refusal(put(path), cashier, body.replace("Tám", "Chín")))
        .isEqualTo("409 CUSTOMER_REUSED");
    assertThat(refusal(put("/api/v1/customers/" + UUID.randomUUID() + "/enrolment"), cashier, body))
        .isEqualTo("409 PHONE_TAKEN");
    assertThat(status(put(path), member("WAITER", shop.store1()), body)).isEqualTo(403);
  }

  private void cancelAll(UUID order) throws Exception {
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), manager, APPROVE);
  }

  private void expireEverything() {
    asAdmin()
        .sql(
            "update point_entry set expires_on = ? where customer_id = ? and expires_on is not null")
        .params(today().minusDays(1), guest)
        .update();
  }
}

package vn.omnistock.dining.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí AC1–AC8 của docs/specs/RSK-3. */
class BillReportIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String ASKED_MORE =
      "{\"problem\": \"WRONG_TOTAL\", \"asked\": 80000, \"message\": \" Đòi thêm tiền khăn \"}";
  private static final String EXTRA = "{\"problem\": \"EXTRA_ITEMS\"}";

  UUID cashier;
  UUID kitchen;
  UUID manager;
  UUID otherManager;
  UUID table;
  UUID session;
  UUID order;
  String code;
  UUID pho;
  final String phone = UUID.randomUUID().toString();
  final String friend = UUID.randomUUID().toString();

  @BeforeEach
  void seatTheGuest() throws Exception {
    cashier = member("CASHIER", shop.store1());
    kitchen = member("KITCHEN", shop.store1());
    manager = member("MANAGER", shop.store1());
    otherManager = member("MANAGER", shop.store1());
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    pho = addItem("Phở", 50_000);
    table = UUID.randomUUID();
    code = newTable(table, "Bàn 1");
    seat(phone);
    session = one("select id from table_session");
    order = one("select order_id from table_session");
  }

  @Test
  void whatTheGuestSaysReachesTheOwnerWithTheAmountOnRecord() throws Exception {
    var seen = see(phone);
    assertThat(number(seen, "$.bill.total")).isEqualTo(50_000);
    assertThat(JsonPath.<Object>read(seen, "$.bill.closedAt")).isNull();

    var id = UUID.randomUUID();
    var after = ok(report(id, phone, ASKED_MORE));
    assertThat(JsonPath.<Boolean>read(after, "$.bill.reported")).isTrue();
    assertThat(number(after, "$.order.total")).as("bill không đổi").isEqualTo(50_000);

    var alerts = read(alerts(), shop.owner());
    assertThat(number(alerts, "$.length()")).isEqualTo(1);
    assertThat(JsonPath.<String>read(alerts, "$[0].rule")).isEqualTo("GUEST_REPORT");
    assertThat(JsonPath.<String>read(alerts, "$[0].orderLabel")).isEqualTo("Bàn 1");
    assertThat(number(alerts, "$[0].amount")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(alerts, "$[0].guestReport.problem")).isEqualTo("WRONG_TOTAL");
    assertThat(number(alerts, "$[0].guestReport.asked")).isEqualTo(80_000);
    assertThat(JsonPath.<String>read(alerts, "$[0].message")).isEqualTo("Đòi thêm tiền khăn");
    assertThat(JsonPath.<List<String>>read(alerts, "$[0].people")).hasSize(1);
  }

  @Test
  void theBillStaysReportableForTwoHoursAfterTheTableCloses() throws Exception {
    pay(50_000);
    close();
    var seen = see(phone);
    assertThat(JsonPath.<Object>read(seen, "$.order")).isNull();
    assertThat(number(seen, "$.bill.total")).isEqualTo(50_000);
    assertThat(JsonPath.<String>read(seen, "$.bill.closedAt")).isNotBlank();
    closedAgo("119 minutes");
    assertThat(number(see(phone), "$.bill.total")).isEqualTo(50_000);

    closedAgo("121 minutes");
    assertThat(JsonPath.<Object>read(see(phone), "$.bill")).isNull();
    assertThat(refusal(report(UUID.randomUUID(), phone, EXTRA))).isEqualTo("409 NO_BILL");

    closedAgo("5 minutes");
    ok(report(UUID.randomUUID(), phone, EXTRA));
    assertThat(number(read(alerts(), shop.owner()), "$[0].amount")).isEqualTo(50_000);
  }

  @Test
  void aBillEmptiedBeforeClosingShowsZeroToTheGuest() throws Exception {
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), cashier), "$.lines[0].id");
    var request = UUID.randomUUID();
    ok(
        put(inStore("/order-lines/" + line + "/cancel-requests/" + request)),
        cashier,
        "{\"quantity\": 1, \"reason\": \"CUSTOMER_CHANGED\"}");
    ok(put(inStore("/cancel-requests/" + request + "/decision")), kitchen, APPROVE);
    close();
    assertThat(number(see(phone), "$.bill.total")).isZero();
    ok(
        report(
            UUID.randomUUID(), phone, "{\"problem\": \"OTHER\", \"message\": \"Tôi đã trả 50k\"}"));
    var alerts = read(alerts(), shop.owner());
    assertThat(number(alerts, "$[0].amount")).isZero();
    assertThat(JsonPath.<List<String>>read(alerts, "$[0].people"))
        .as("cả người xin hủy lẫn người duyệt")
        .hasSize(2);
  }

  @Test
  void onlyPhonesConfirmedInThatSittingSeeTheBill() throws Exception {
    assertNoBill(friend, code);
    var elsewhere = newTable(UUID.randomUUID(), "Bàn 2");
    assertNoBill(phone, elsewhere);
    pay(50_000);
    close();
    seat(friend); // lượt khách sau, cùng bàn
    assertThat(number(see(phone), "$.bill.total")).isEqualTo(50_000);
    assertThat(JsonPath.<Object>read(see(friend), "$.bill.closedAt")).isNull();
    ok(report(UUID.randomUUID(), friend, EXTRA));
    assertThat(JsonPath.<Boolean>read(see(phone), "$.bill.reported"))
        .as("hai lượt ngồi là hai bill")
        .isFalse();
  }

  @Test
  void eachSittingReportsOnce() throws Exception {
    seat(friend);
    var id = UUID.randomUUID();
    ok(report(id, phone, ASKED_MORE));
    ok(report(id, phone, ASKED_MORE));
    assertThat(refusal(report(id, phone, EXTRA))).isEqualTo("409 BILL_REPORTED");
    assertThat(refusal(report(id, friend, ASKED_MORE))).isEqualTo("409 BILL_REPORTED");
    assertThat(refusal(report(UUID.randomUUID(), friend, EXTRA))).isEqualTo("409 BILL_REPORTED");
    assertThat(JsonPath.<Boolean>read(see(friend), "$.bill.reported")).isTrue();
    assertThat(inTenant(shop.id(), () -> count("risk_alert"))).isEqualTo(1);
  }

  @Test
  void twoPhonesReportingTogetherMakeOneReport() throws Exception {
    seat(friend);
    var answers =
        overlap(
            "table_session",
            session,
            () -> report(UUID.randomUUID(), phone, EXTRA).getStatus(),
            () -> report(UUID.randomUUID(), friend, EXTRA).getStatus());
    assertThat(answers).containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("bill_report"))).isEqualTo(1);
    assertThat(inTenant(shop.id(), () -> count("risk_alert"))).isEqualTo(1);
  }

  @Test
  void managersWhoTouchedTheBillDoNotSeeTheReport() throws Exception {
    ok(put(newPrint()), manager, printing("BILL", order));
    ok(report(UUID.randomUUID(), phone, EXTRA));
    assertThat(read(alerts(), manager)).isEqualTo("[]");
    var seen = read(alerts(), otherManager);
    assertThat(number(seen, "$.length()")).isEqualTo(1);
    var conclusion = put(alerts() + "/" + JsonPath.<String>read(seen, "$[0].id") + "/conclusion");
    var unclear = "{\"outcome\": \"UNCLEAR\"}";
    assertThat(status(conclusion, manager, unclear)).isEqualTo(404);
    ok(conclusion, otherManager, unclear);
    assertThat(status(get(alerts()), cashier, null)).isEqualTo(403);
  }

  @Test
  void anIncompleteReportIsRefused() throws Exception {
    for (var json :
        List.of(
            "{}",
            "{\"problem\": \"OTHER\"}",
            "{\"problem\": \"OTHER\", \"message\": \"  \"}",
            "{\"problem\": \"WRONG_TOTAL\", \"asked\": -1}",
            "{\"problem\": \"OTHER\", \"message\": \"" + "a".repeat(301) + "\"}")) {
      assertThat(report(UUID.randomUUID(), phone, json).getStatus()).as(json).isEqualTo(400);
    }
    assertThat(inTenant(shop.id(), () -> count("bill_report"))).isZero();
  }

  @Test
  void reportsStayInTheirShopAndCannotBeChanged() throws Exception {
    ok(report(UUID.randomUUID(), phone, EXTRA));
    for (var sql : List.of("update bill_report set shown = 0", "delete from bill_report")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasStackTraceContaining("permission denied");
    }
    var other = openShop();
    assertThat(inTenant(other.id(), () -> count("bill_report"))).isZero();
  }

  private void assertNoBill(String who, String where) throws Exception {
    assertThat(JsonPath.<Object>read(ok(guest(get(TABLE), who, where)), "$.bill")).isNull();
    var request =
        put(REPORTS + UUID.randomUUID()).contentType(MediaType.APPLICATION_JSON).content(EXTRA);
    assertThat(refusal(guest(request, who, where))).isEqualTo("409 NO_BILL");
  }

  private static final String TABLE = "/api/v1/public/table";
  private static final String REPORTS = "/api/v1/public/bill-reports/";

  private String see(String who) throws Exception {
    return ok(guest(get(TABLE), who, code));
  }

  private MockHttpServletResponse report(UUID id, String who, String json) throws Exception {
    return guest(
        put(REPORTS + id).contentType(MediaType.APPLICATION_JSON).content(json), who, code);
  }

  /** Khách gọi một tô phở, thu ngân xác nhận điện thoại đó. */
  private void seat(String who) throws Exception {
    var round = UUID.randomUUID();
    var lines =
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}]}".formatted(pho);
    ok(
        guest(
            put("/api/v1/public/rounds/" + round)
                .contentType(MediaType.APPLICATION_JSON)
                .content(lines),
            who,
            code));
    ok(put(inStore("/guest-rounds/" + round + "/decision")), cashier, APPROVE);
  }

  /** Phục vụ hết món rồi thu đủ tiền. */
  private void pay(long amount) throws Exception {
    var view = read(inStore("/orders/" + order), cashier);
    for (var line : JsonPath.<List<String>>read(view, "$.lines[*].id")) {
      var status = put(inStore("/order-lines/" + line + "/status"));
      for (var next : List.of("PREPARING", "READY")) {
        ok(status, kitchen, "{\"status\": \"" + next + "\"}");
      }
      ok(status, cashier, "{\"status\": \"SERVED\"}");
    }
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
  }

  private void close() throws Exception {
    ok(put(inStore("/sessions/" + session + "/closed")), cashier, null);
  }

  private void closedAgo(String interval) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update table_session set closed_at = now() - cast(? as interval)")
                .param(interval)
                .update());
  }

  private String newTable(UUID id, String name) throws Exception {
    ok(
        put(inStore("/tables/" + id)),
        manager,
        "{\"area\": \"Trệt\", \"name\": \"%s\", \"position\": 0, \"active\": true}"
            .formatted(name));
    return JsonPath.read(ok(put(inStore("/tables/" + id + "/qr-code")), manager, "{}"), "$.code");
  }

  private String alerts() {
    return inStore("/risk-alerts");
  }

  private UUID one(String sql) {
    return inTenant(shop.id(), () -> jdbc.sql(sql).query(UUID.class).single());
  }

  private MockHttpServletResponse guest(
      MockHttpServletRequestBuilder request, String who, String where) throws Exception {
    return mvc.perform(request.header("X-Table-Code", where).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String ok(MockHttpServletResponse response) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }
}

package vn.omnistock.einvoice.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Tiêu chí AC1–AC12 của docs/specs/EIN-1, đợt 1. */
class InvoiceIT extends ShopIT {
  private static final String DOOR = "/api/v1/public/invoice";
  private static final String COMPANY =
      """
      {"kind": "COMPANY", "name": "Công ty Sao Mai", "taxCode": "0312345678",
       "address": "1 Lê Lợi", "email": "ketoan@saomai.vn"}\
      """;
  private static final String PERSON = "{\"kind\": \"PERSON\", \"name\": \"Trần Thị Bưởi\"}";

  private final String phone = UUID.randomUUID().toString();
  private final String stranger = UUID.randomUUID().toString();
  private final LocalDate today = BusinessDay.clockAt(Instant.now()).toLocalDate();
  private UUID cashier = UUID.randomUUID();
  private UUID manager = UUID.randomUUID();
  private UUID can = UUID.randomUUID();

  @BeforeEach
  void openTheCounter() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    can = addGoods();
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 500000}".formatted(drawer));
  }

  @Test
  void askingTwiceOrTogetherLeavesOneRequest() throws Exception {
    var order = sold(1);
    var id = UUID.randomUUID();
    ok(put(request(id)), cashier, ask(order, COMPANY));
    ok(put(request(id)), cashier, ask(order, COMPANY));
    assertThat(refusal(put(request(UUID.randomUUID())), manager, ask(order, PERSON)))
        .isEqualTo("409 INVOICE_ASKED");

    var other = sold(1);
    assertThat(
            overlap(
                "sales_order",
                other,
                () -> status(put(request(UUID.randomUUID())), cashier, ask(other, COMPANY)),
                () -> status(put(request(UUID.randomUUID())), manager, ask(other, PERSON))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("invoice_request"))).isEqualTo(2);
  }

  @Test
  void anUnpaidOrderWaitsUntilItIsPaidAndTheAmountComesFromTheOrder() throws Exception {
    var order = opened(2);
    var id = UUID.randomUUID();
    var held =
        ok(
            put(request(id)),
            cashier,
            ask(order, COMPANY).replace("\"fromCustomer\"", "\"amount\": 1, \"fromCustomer\""));
    assertThat(JsonPath.<String>read(held, "$.status")).isEqualTo("HELD");
    assertThat(JsonPath.<Object>read(held, "$.amount")).isNull();
    assertThat(refusal(put(record(id)), manager, issued(1))).isEqualTo("409 NOT_FULLY_PAID");
    finish(order, 2);
    var ready = read(inStore("/invoices/" + id), manager);
    assertThat(JsonPath.<String>read(ready, "$.request.status")).isEqualTo("WAITING");
    assertThat(number(ready, "$.request.amount")).isEqualTo(40_000);
  }

  @Test
  void aNumberIsUsedOnceAndOnlyCorrectedNeverChanged() throws Exception {
    var first = asked(sold(1));
    var second = asked(sold(1));
    var written = UUID.randomUUID();
    var path = request(first) + "/records/" + written;
    ok(put(path), manager, issued(7));
    ok(put(path), manager, issued(7));
    assertThat(refusal(put(path), manager, issued(8))).isEqualTo("409 RECORD_REUSED");
    assertThat(refusal(put(record(first)), manager, issued(8))).isEqualTo("409 INVOICE_RECORDED");
    assertThat(refusal(put(record(second)), manager, issued(7)))
        .isEqualTo("409 INVOICE_NUMBER_TAKEN");
    assertThat(refusal(put(request(first)), manager, ask(orderOf(first), PERSON)))
        .isEqualTo("409 INVOICE_RECORDED");
    assertThat(refusal(put(request(first) + "/cancelled"), manager, "{\"reason\": \"Nhầm\"}"))
        .isEqualTo("409 INVOICE_RECORDED");

    assertThat(status(put(record(first)), manager, correction(9, written, " "))).isEqualTo(400);
    var fixed = ok(put(record(first)), manager, correction(9, written, "Gõ nhầm số"));
    assertThat(JsonPath.<List<Integer>>read(fixed, "$.records[*].invoice.number"))
        .containsExactly(9, 7);
    assertThat(refusal(put(record(first)), manager, correction(10, written, "Lại nhầm")))
        .isEqualTo("409 EDIT_CONFLICT");
    ok(put(record(second)), manager, issued(7)); // số ghi nhầm trả lại cho đơn đúng

    for (var sql :
        List.of(
            "update invoice_record set number = 1",
            "delete from invoice_record",
            "delete from invoice_request",
            "update invoice_request set asked_at = now()")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasStackTraceContaining("permission denied");
    }
  }

  @Test
  void twoPeopleRecordingTogetherKeepOneNumber() throws Exception {
    var order = sold(1);
    var id = asked(order);
    assertThat(
            overlap(
                "sales_order",
                order,
                () -> status(put(record(id)), manager, issued(1)),
                () -> status(put(record(id)), shop.owner(), issued(2))))
        .containsExactlyInAnyOrder(200, 409);
    assertThat(inTenant(shop.id(), () -> count("invoice_record"))).isEqualTo(1);
  }

  @Test
  void aWrongSymbolOrDateIsRefused() throws Exception {
    var id = asked(sold(1));
    for (var symbol : List.of("C26TAA", "1C26taa", "1X26TAA", "0C26TAA")) {
      assertThat(status(put(record(id)), manager, issued(symbol, 1, today))).isEqualTo(400);
    }
    assertThat(status(put(record(id)), manager, issued(100_000_000))).isEqualTo(400);
    assertThat(refusal(put(record(id)), manager, issued(symbol(), 1, today.plusDays(1))))
        .isEqualTo("400 INVOICE_DATE");
    assertThat(refusal(put(record(id)), manager, issued(symbol(), 1, today.minusYears(1))))
        .isEqualTo("400 INVOICE_YEAR");
  }

  @Test
  void aBuyerWithoutWhatTheLawNeedsIsRefused() throws Exception {
    var order = sold(1);
    for (var buyer :
        List.of(
            COMPANY.replace("0312345678", "031234567"),
            COMPANY.replace("0312345678", ""),
            COMPANY.replace("1 Lê Lợi", " "),
            COMPANY.replace("ketoan@saomai.vn", "ketoan"),
            PERSON.replace("Trần Thị Bưởi", " "))) {
      assertThat(status(put(request(UUID.randomUUID())), cashier, ask(order, buyer)))
          .as(buyer)
          .isEqualTo(400);
    }
    for (var code : List.of("0312345678-001", "001099012345")) {
      ok(
          put(request(UUID.randomUUID())),
          cashier,
          ask(sold(1), COMPANY.replace("0312345678", code)));
    }
  }

  @Test
  void refundingLaterMarksTheRequestWithoutTouchingTheAmount() throws Exception {
    var order = sold(2);
    var id = asked(order);
    giveBack(order, 1);
    var after = read(inStore("/invoices/" + id), manager);
    assertThat(JsonPath.<Boolean>read(after, "$.request.changed")).isTrue();
    assertThat(number(after, "$.request.amount")).isEqualTo(40_000);

    var late = sold(2);
    giveBack(late, 1);
    var fresh = ok(put(request(UUID.randomUUID())), cashier, ask(late, COMPANY));
    assertThat(number(fresh, "$.amount")).as("phần khách thật sự trả").isEqualTo(20_000);
    assertThat(JsonPath.<Boolean>read(fresh, "$.changed")).isFalse();
  }

  @Test
  void askedAndMissingAlwaysAddUpToEverythingSold() throws Exception {
    var cancelled = asked(sold(3));
    ok(put(request(cancelled) + "/cancelled"), cashier, "{\"reason\": \"Khách đổi ý\"}");
    ok(put(record(asked(sold(1)))), manager, issued(1));
    var refunded = sold(2);
    asked(refunded);
    giveBack(refunded, 1);
    sold(1);
    opened(1);
    var sum = read(inPeriod("/invoice-summary"), manager);
    assertThat(number(sum, "$.sold.orders")).isEqualTo(4);
    assertThat(number(sum, "$.sold.total")).isEqualTo(140_000);
    assertThat(number(sum, "$.asked.total")).isEqualTo(60_000);
    assertThat(number(sum, "$.missing.total")).isEqualTo(80_000);
    assertThat(number(sum, "$.waiting")).isEqualTo(1);
    assertThat(number(sum, "$.recorded")).isEqualTo(1);
    var missing = read(inPeriod("/missing-invoices"), manager);
    assertThat(JsonPath.<List<Integer>>read(missing, "$[*].total"))
        .containsExactlyInAnyOrder(60_000, 20_000);
    assertThat(readInPages(inPeriod("/missing-invoices"), manager, "$[*]")).hasSize(2);
  }

  @Test
  void listsDoNotAskTheDatabaseOncePerRow() throws Exception {
    asked(sold(1));
    sold(1);
    var waiting = inPeriod("/invoices") + "&status=WAITING";
    long one = statementsFor(() -> read(waiting, manager));
    long oneMissing = statementsFor(() -> read(inPeriod("/missing-invoices"), manager));
    for (int i = 0; i < 3; i++) {
      asked(sold(1));
      sold(1);
    }
    assertThat(statementsFor(() -> read(waiting, manager))).isEqualTo(one);
    assertThat(statementsFor(() -> read(inPeriod("/missing-invoices"), manager)))
        .isEqualTo(oneMissing);
    assertThat(readInPages(waiting, manager, "$[*]")).hasSize(4);
  }

  @Test
  void aGuestFillsOnlyTheBillOnTheSlipAndNeverReadsItBack() throws Exception {
    var order = sold(1);
    var door = put(inStore("/orders/" + order + "/invoice-code"));
    assertThat(refusal(door, cashier, null)).as("quán chưa bật").isEqualTo("409 GUEST_INVOICE_OFF");
    setting("INVOICE_BY_GUEST", 1);
    var code = code(order);
    setting("INVOICE_BY_GUEST", 0);
    assertThat(refusal(see(code, phone))).as("tắt đi").isEqualTo("404 BILL_CODE_INVALID");
    setting("INVOICE_BY_GUEST", 1);
    assertThat(code(order)).as("in lại vẫn mã cũ").isEqualTo(code);
    assertThat(state(see(code, phone))).isEqualTo("READY");

    var sent = fill(code, phone, COMPANY);
    assertThat(state(sent)).isEqualTo("SENT");
    for (var who : List.of(phone, stranger)) {
      assertThat(see(code, who).getContentAsString(StandardCharsets.UTF_8))
          .doesNotContain("0312345678", "saomai", "Sao Mai", "Lê Lợi");
    }
    assertThat(state(see(code, stranger))).isEqualTo("TAKEN");
    assertThat(refusal(fill(code, stranger, PERSON))).isEqualTo("409 INVOICE_ASKED");
    assertThat(state(fill(code, phone, PERSON))).isEqualTo("SENT");
    assertThat(inTenant(shop.id(), () -> count("invoice_request"))).isEqualTo(1);

    var seen = read(inPeriod("/invoices") + "&status=WAITING", manager);
    assertThat(JsonPath.<List<String>>read(seen, "$[*].buyer.name"))
        .containsExactly("Trần Thị Bưởi");
    assertThat(JsonPath.<Object>read(seen, "$[0].askedBy")).isNull();
    var id = JsonPath.<String>read(seen, "$[0].id");
    ok(put(record(UUID.fromString(id))), manager, issued(1));
    assertThat(refusal(fill(code, phone, COMPANY))).isEqualTo("409 INVOICE_ASKED");
  }

  @Test
  void aGuestCannotFillLateOrGuessOrHammer() throws Exception {
    setting("INVOICE_BY_GUEST", 1);
    var order = sold(1);
    var code = code(order);
    asAdmin()
        .sql("update sales_order set closed_at = now() - interval '25 hours' where id = ?")
        .param(order)
        .update();
    assertThat(state(see(code, phone))).isEqualTo("EXPIRED");
    assertThat(refusal(fill(code, phone, COMPANY))).isEqualTo("409 INVOICE_EXPIRED");
    var guess = code.substring(0, code.length() - 4) + "AAAA";
    assertThat(refusal(see(guess, phone))).isEqualTo("404 BILL_CODE_INVALID");
    assertThat(see("x", phone).getStatus()).isEqualTo(404);

    var fresh = code(sold(1));
    int last = 0;
    for (int i = 0; i < 45 && last != 429; i++) { // hai phút liền nhau là nhiều nhất 40 lượt
      last = see(fresh, phone).getStatus();
    }
    assertThat(last).isEqualTo(429);
  }

  @Test
  void aCashierAsksButOnlyAManagerRecordsAndOthersSeeNothing() throws Exception {
    var order = sold(1);
    var id = asked(order);
    assertThat(status(put(record(id)), cashier, issued(1))).isEqualTo(403);
    assertThat(status(get(inPeriod("/invoices") + "&status=WAITING"), cashier, null))
        .isEqualTo(403);
    var elsewhere = member("MANAGER", shop.store2());
    assertThat(status(get(inStore("/invoices/" + id)), elsewhere, null)).isEqualTo(404);
    var wrongStore = "/api/v1/stores/" + shop.store2();
    assertThat(status(get(wrongStore + "/invoices/" + id), shop.owner(), null)).isEqualTo(404);
    assertThat(
            status(
                put(wrongStore + "/invoices/" + UUID.randomUUID()),
                shop.owner(),
                ask(sold(1), PERSON)))
        .isEqualTo(404);
    shop = openShop();
    assertThat(status(get(inStore("/invoices/" + id)), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(request(UUID.randomUUID())), shop.owner(), ask(order, PERSON)))
        .isEqualTo(404);
    assertThat(status(put(record(id)), shop.owner(), issued(1))).isEqualTo(404);
    for (var table : List.of("invoice_request", "invoice_record", "invoice_code")) {
      assertThat(inTenant(shop.id(), () -> count(table))).isZero();
    }
  }

  @Test
  void exportingIsWrittenDownWithoutBuyerDetails() throws Exception {
    asked(sold(1));
    var body = "{\"from\": \"%s\", \"to\": \"%s\"}".formatted(day(), day());
    var rows = ok(post(inStore("/invoices/export")), manager, body);
    assertThat(JsonPath.<List<String>>read(rows, "$[*].buyer.taxCode"))
        .containsExactly("0312345678");
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'INVOICES_EXPORTED'")))
        .isEqualTo(1);
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count(
                        "audit_log where payload::text like '%0312345678%'"
                            + " or payload::text like '%Sao Mai%'")))
        .isZero();
  }

  @Test
  void theCustomerProfileFillsTheFormAndErasingItKeepsOnlyRecordedOnes() throws Exception {
    var customer = UUID.randomUUID();
    ok(
        put("/api/v1/customers/" + customer),
        shop.owner(),
        """
        {"name": "Anh Tư", "phone": "0901234567", "marketing": false, "creditLimit": 0, "creditDays": 30,
         "details": {"companyName": "Công ty Tư", "taxCode": "0300000001",
                     "billingAddress": "2 Hai Bà Trưng"}}\
        """);
    var waiting = opened(1);
    ok(
        put(inStore("/orders/" + waiting + "/member")),
        cashier,
        "{\"customerId\": \"%s\"}".formatted(customer));
    var offered = read(inStore("/orders/" + waiting + "/invoice"), cashier);
    assertThat(JsonPath.<String>read(offered, "$.suggested.name")).isEqualTo("Công ty Tư");
    assertThat(JsonPath.<String>read(offered, "$.suggested.taxCode")).isEqualTo("0300000001");
    var id = UUID.randomUUID();
    ok(put(request(id)), cashier, ask(waiting, COMPANY).replace("false", "true"));
    ok(put("/api/v1/customers/" + customer + "/erasure"), shop.owner(), null);
    var after = read(inStore("/invoices/" + id), manager);
    assertThat(JsonPath.<String>read(after, "$.request.status")).isEqualTo("CANCELLED");
    assertThat(after).doesNotContain("Sao Mai", "0312345678");
  }

  @Test
  void aRequestIsEditedByVersionAndCancelledOnce() throws Exception {
    var order = sold(1);
    var id = asked(order);
    assertThat(refusal(put(request(id)), manager, ask(order, PERSON)))
        .isEqualTo("409 EDIT_CONFLICT");
    var changed =
        ok(put(request(id)), manager, ask(order, PERSON).replace("}}", "}, \"version\": 0}"));
    assertThat(JsonPath.<String>read(changed, "$.buyer.kind")).isEqualTo("PERSON");
    ok(put(request(id) + "/cancelled"), cashier, "{\"reason\": \"Khách đổi ý\"}");
    ok(put(request(id) + "/cancelled"), cashier, "{\"reason\": \"Khách đổi ý\"}");
    assertThat(refusal(put(record(id)), manager, issued(1))).isEqualTo("409 INVOICE_CANCELLED");
    asked(order);
  }

  // ---

  private UUID addGoods() throws Exception {
    addItem("Phở", 50_000);
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Bia", "price": 20000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "lon", "barcodes": []}}\
        """
            .formatted(
                JsonPath.<String>read(
                    read("/api/v1/menu", shop.owner()), "$.items[0].categoryId")));
    return id;
  }

  private UUID opened(int cans) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + id)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": %d, \"optionIds\": []}]}"
            .formatted(can, cans));
    return id;
  }

  private void finish(UUID order, int cans) throws Exception {
    long amount = 20_000L * cans;
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        cashier,
        "{\"amount\": %d, \"tendered\": %d}".formatted(amount, amount));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
  }

  private UUID sold(int cans) throws Exception {
    var id = opened(cans);
    finish(id, cans);
    return id;
  }

  private void giveBack(UUID order, int cans) throws Exception {
    var line = JsonPath.<String>read(read(inStore("/orders/" + order), cashier), "$.lines[0].id");
    var id = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + id)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": %d, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": %d, "exchange": []}\
        """
            .formatted(line, cans, 20_000 * cans));
    ok(put(inStore("/returns/" + id + "/decision")), manager, "{\"approve\": true}");
  }

  private UUID asked(UUID order) throws Exception {
    var id = UUID.randomUUID();
    ok(put(request(id)), cashier, ask(order, COMPANY));
    return id;
  }

  private UUID orderOf(UUID id) throws Exception {
    return UUID.fromString(
        JsonPath.read(read(inStore("/invoices/" + id), manager), "$.request.orderId"));
  }

  private String request(UUID id) {
    return inStore("/invoices/" + id);
  }

  private String record(UUID id) {
    return request(id) + "/records/" + UUID.randomUUID();
  }

  private static String ask(UUID order, String buyer) {
    return "{\"orderId\": \"%s\", \"fromCustomer\": false, \"buyer\": %s}".formatted(order, buyer);
  }

  private String symbol() {
    return "1C%02dTAA".formatted(today.getYear() % 100);
  }

  private String issued(int number) {
    return issued(symbol(), number, today);
  }

  private static String issued(String symbol, int number, LocalDate on) {
    return "{\"invoice\": {\"symbol\": \"%s\", \"number\": %d, \"issuedOn\": \"%s\"}}"
        .formatted(symbol, number, on);
  }

  private String correction(int number, UUID corrects, String reason) {
    return issued(number)
        .replace("}}", "}, \"corrects\": \"%s\", \"reason\": \"%s\"}".formatted(corrects, reason));
  }

  private static LocalDate day() {
    return BusinessDay.of(Instant.now());
  }

  private String inPeriod(String path) {
    return inStore(path) + "?from=" + day() + "&to=" + day();
  }

  private String code(UUID order) throws Exception {
    return JsonPath.read(
        ok(put(inStore("/orders/" + order + "/invoice-code")), cashier, null), "$.code");
  }

  private MockHttpServletResponse see(String code, String who) throws Exception {
    return guest(get(DOOR), code, who);
  }

  private MockHttpServletResponse fill(String code, String who, String buyer) throws Exception {
    return guest(put(DOOR).contentType(MediaType.APPLICATION_JSON).content(buyer), code, who);
  }

  private MockHttpServletResponse guest(
      MockHttpServletRequestBuilder request, String code, String who) throws Exception {
    return mvc.perform(request.header("X-Bill-Code", code).header("X-Guest-Key", who))
        .andReturn()
        .getResponse();
  }

  private static String state(MockHttpServletResponse response) throws Exception {
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return JsonPath.read(body, "$.state");
  }

  private static String refusal(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(StandardCharsets.UTF_8), "$.code");
  }
}

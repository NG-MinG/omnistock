package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import vn.omnistock.ShopIT;

/** docs/specs/PAY-5. Mỗi đơn là một món hàng 200.000 bán ở quầy. */
class CreditIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID cashier;
  UUID manager;
  UUID category;
  UUID item;
  UUID shift;
  UUID customer;

  @BeforeEach
  void openCounterAndTrustOneCustomer() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    item = goods("Áo", 200_000);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Quầy\", \"active\": true}");
    shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    customer = UUID.randomUUID();
    ok(put(path(customer)), manager, profile("Chú Hùng", "0901 234 567", 300_000, null));
  }

  @Test
  void creditSettlesTheBillWithoutTouchingTheDrawer() throws Exception {
    var order = sale(item);
    var id = UUID.randomUUID();
    ok(put(credit(order, id)), cashier, owes(200_000));
    ok(put(credit(order, id)), cashier, owes(200_000));
    assertThat(refusal(put(credit(order, id)), cashier, owes(100_000)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(number(view(order), "$.due")).isZero();
    assertThat(debt()).isEqualTo(200_000);
    var payment = read(inStore("/orders/" + order + "/payments"), cashier);
    assertThat(JsonPath.<String>read(payment, "$[0].method")).isEqualTo("CREDIT");
    assertThat(JsonPath.<String>read(payment, "$[0].customer")).isEqualTo("Chú Hùng");
    var result = close(0);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.onCredit")).isEqualTo(200_000);
    assertThat(number(result, "$.result.difference")).isZero();
  }

  @Test
  void theLimitHoldsForEveryoneAndForPartPayments() throws Exception {
    var first = sale(item);
    ok(put(credit(first)), cashier, owes(200_000));
    var second = sale(item);
    for (var person : List.of(cashier, manager)) {
      assertThat(refusal(put(credit(second)), person, owes(100_001)))
          .isIn("409 CREDIT_LIMIT", "409 NO_OPEN_SHIFT");
    }
    assertThat(refusal(put(credit(second)), cashier, owes(200_001))).isEqualTo("409 OVERPAID");
    ok(put(credit(second)), cashier, owes(100_000));
    ok(put(payment(second)), cashier, "{\"amount\": 100000, \"tendered\": 100000}");
    assertThat(number(view(second), "$.due")).isZero();
    assertThat(debt()).isEqualTo(300_000);
    assertThat(expected()).isEqualTo(100_000);
  }

  @Test
  void olderEntriesKeepTheirRunningBalance() throws Exception {
    ok(put(credit(sale(item))), cashier, owes(200_000));
    for (int i = 0; i < 4; i++) {
      ok(put(collect(UUID.randomUUID())), cashier, owes(10_000));
    }
    var rows = readInPages(path(customer) + "/ledger", manager, "$.entries");
    assertThat(rows)
        .extracting(r -> r.get("balance"))
        .containsExactly(160_000, 170_000, 180_000, 190_000, 200_000);
  }

  @Test
  void twoTillsCannotTogetherPassTheLimit() throws Exception {
    var other = member("CASHIER", shop.store1());
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Hai\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        other,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    var first = credit(sale(item));
    var second = credit(sale(item));
    var statuses =
        overlapAtAudit(
            () -> status(put(first), cashier, owes(200_000)),
            () -> status(put(second), other, owes(200_000)));
    assertThat(statuses).containsExactlyInAnyOrder(204, 409);
    assertThat(debt()).isEqualTo(200_000);
  }

  @Test
  void aCollectedDebtIsCashButNotASale() throws Exception {
    ok(put(credit(sale(item))), cashier, owes(200_000));
    var id = UUID.randomUUID();
    ok(put(collect(id)), cashier, owes(150_000));
    ok(put(collect(id)), cashier, owes(150_000));
    assertThat(debt()).isEqualTo(50_000);
    assertThat(refusal(put(collect(UUID.randomUUID())), cashier, owes(50_001)))
        .isEqualTo("409 DEBT_OVERPAID");
    // Người khác không ghi tiền vào ca của thu ngân.
    assertThat(status(put(collect(UUID.randomUUID())), manager, owes(1_000))).isEqualTo(404);
    var result = close(150_000);
    assertThat(number(result, "$.result.debtPaid")).isEqualTo(150_000);
    assertThat(number(result, "$.result.sales")).isZero();
    assertThat(number(result, "$.result.difference")).isZero();
    assertThat(refusal(put(collect(UUID.randomUUID())), cashier, owes(1_000)))
        .isEqualTo("409 SHIFT_CLOSED");
  }

  @Test
  void anOverdueCustomerNeedsAManager() throws Exception {
    adjust(100_000);
    ageLastEntry(31);
    adjust(50_000);
    assertThat(JsonPath.<Boolean>read(ledger(), "$.customer.overdue")).isTrue();
    assertThat(refusal(put(credit(sale(item))), cashier, owes(10_000)))
        .isEqualTo("409 CREDIT_OVERDUE");
    // Trả đủ khoản cũ nhất thì phần còn lại là khoản mới.
    ok(put(collect(UUID.randomUUID())), cashier, owes(99_999));
    assertThat(JsonPath.<Boolean>read(ledger(), "$.customer.overdue")).isTrue();
    ok(put(collect(UUID.randomUUID())), cashier, owes(1));
    assertThat(JsonPath.<Boolean>read(ledger(), "$.customer.overdue")).isFalse();
    ok(put(credit(sale(item))), cashier, owes(10_000));
  }

  @Test
  void aManagerMayStillLendToAnOverdueCustomer() throws Exception {
    adjust(100_000);
    ageLastEntry(31);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), manager, "{\"name\": \"Hai\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        manager,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    ok(put(credit(sale(item))), manager, owes(200_000));
    assertThat(debt()).isEqualTo(300_000);
  }

  /** Trả hàng: trừ nợ trước, khách đã trả bớt thì phần đó mới ra két. */
  @ParameterizedTest
  @CsvSource({"0, 0, 0", "150000, 0, 0", "200000, 0, 0"})
  void returnedGoodsPayOffTheDebtFirst(long paidBefore, long debtAfter, long drawerAfter)
      throws Exception {
    var order = handedOverOnCredit();
    if (paidBefore > 0) {
      ok(put(collect(UUID.randomUUID())), cashier, owes(paidBefore));
    }
    var ticket = giveBack(order, null);
    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(number(waiting, "$[0].returned.toCustomer")).isEqualTo(paidBefore);
    assertThat(number(waiting, "$[0].returned.toDebt")).isEqualTo(200_000 - paidBefore);
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
    assertThat(debt()).isEqualTo(debtAfter);
    assertThat(expected()).isEqualTo(drawerAfter);
  }

  /** Đổi hàng: két không đổi; nợ chỉ giảm khi hàng mới rẻ hơn. */
  @ParameterizedTest
  @CsvSource({"200000, 200000, 0", "120000, 120000, 0", "260000, 200000, 60000"})
  void anExchangeCarriesTheDebtAlong(long price, long debtAfter, long stillDue) throws Exception {
    var order = handedOverOnCredit();
    var ticket = giveBack(order, goods("Đổi", price));
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
    assertThat(debt()).isEqualTo(debtAfter);
    assertThat(expected()).isZero();
    assertThat(number(view(ticket), "$.due")).isEqualTo(stillDue);
    // Nợ chuyển đơn không tính là bán chịu lần nữa.
    assertThat(number(close(0), "$.result.onCredit")).isEqualTo(200_000);
  }

  @Test
  void payingWhileARefundWaitsMakesItsNumbersWrong() throws Exception {
    var order = sale(item);
    var paid = UUID.randomUUID();
    ok(put(credit(order, paid)), cashier, owes(200_000));
    var refund = askRefund(paid, 200_000);
    ok(put(collect(UUID.randomUUID())), cashier, owes(50_000));
    var decision = inStore("/refunds/" + refund + "/decision");
    assertThat(refusal(put(decision), manager, APPROVE)).isEqualTo("409 DEBT_CHANGED");
    assertThat(debt()).isEqualTo(150_000);
    ok(put(decision), manager, REJECT);
    var again = askRefund(paid, 200_000);
    var waiting = read(inStore("/cash-approvals"), manager);
    assertThat(number(waiting, "$[0].amount")).isEqualTo(50_000);
    assertThat(number(waiting, "$[0].toDebt")).isEqualTo(150_000);
    ok(put(inStore("/refunds/" + again + "/decision")), manager, APPROVE);
    assertThat(debt()).isZero();
    assertThat(expected()).isZero();
  }

  @Test
  void aBillHasOneDebtor() throws Exception {
    var neighbour = UUID.randomUUID();
    ok(put(path(neighbour)), manager, profile("Cô Tư", null, 500_000, null));
    var order = sale(item);
    ok(put(credit(order)), cashier, owes(100_000));
    assertThat(
            refusal(
                put(credit(order)),
                cashier,
                "{\"customerId\": \"%s\", \"amount\": 100000}".formatted(neighbour)))
        .isEqualTo("409 OTHER_DEBTOR");
  }

  @Test
  void cashiersFindPeopleTheyKnowButCannotBrowseThem() throws Exception {
    for (int i = 0; i < 12; i++) {
      ok(put(path(UUID.randomUUID())), manager, profile("Hùng " + i, null, 0, null));
    }
    var found = search("/lookup", cashier, "hung");
    assertThat(JsonPath.<List<Object>>read(found, "$")).hasSize(10);
    var one = search("/lookup", cashier, "0901234");
    assertThat(JsonPath.<String>read(one, "$[0].phone")).isEqualTo("•••567");
    assertThat(refusal(post("/api/v1/customers/lookup"), cashier, "{\"query\": \"h.\"}"))
        .isEqualTo("400 SEARCH_TOO_SHORT");
    assertThat(status(post("/api/v1/customers/search"), cashier, "{\"query\": \"\"}"))
        .isEqualTo(403);
    assertThat(status(get("/api/v1/customers/owing"), cashier, null)).isEqualTo(403);
    assertThat(status(get(path(customer) + "/ledger"), cashier, null)).isEqualTo(403);
    // Thêm khách là bước duyệt cho nợ, nên thu ngân không thêm, không sửa.
    assertThat(status(put(path(UUID.randomUUID())), cashier, profile("Bạn tôi", null, 0, null)))
        .isEqualTo(403);
    assertThat(status(put(path(customer)), cashier, profile("Chú Hùng", null, 900_000, 0)))
        .isEqualTo(403);
    for (var role : List.of("WAITER", "KITCHEN", "WAREHOUSE")) {
      assertThat(
              status(
                  post("/api/v1/customers/lookup"),
                  member(role, shop.store1()),
                  "{\"query\": \"hung\"}"))
          .isEqualTo(403);
    }
  }

  @Test
  void onePhoneNumberIsOneCustomerHoweverItIsTyped() throws Exception {
    assertThat(
            refusal(
                put(path(UUID.randomUUID())),
                manager,
                profile("Người khác", "+84 901.234.567", 0, null)))
        .isEqualTo("409 PHONE_TAKEN");
    assertThat(refusal(put(path(UUID.randomUUID())), manager, profile("Sai số", "12345", 0, null)))
        .isEqualTo("400 INVALID_PHONE");
    assertThat(refusal(put(path(customer)), manager, profile("Chú Hùng", null, 0, 7)))
        .isEqualTo("409 EDIT_CONFLICT");
  }

  @Test
  void adjustmentsAreTheOwnersAndNeverGoBelowZero() throws Exception {
    var entry = path(customer) + "/adjustments/" + UUID.randomUUID();
    assertThat(status(put(entry), manager, adjustment(100_000))).isEqualTo(403);
    ok(put(entry), shop.owner(), adjustment(100_000));
    ok(put(entry), shop.owner(), adjustment(100_000));
    assertThat(refusal(put(entry), shop.owner(), adjustment(90_000))).isEqualTo("409 ENTRY_REUSED");
    var tooMuch = path(customer) + "/adjustments/" + UUID.randomUUID();
    assertThat(refusal(put(tooMuch), shop.owner(), adjustment(-100_001)))
        .isEqualTo("409 DEBT_OVERPAID");
    assertThat(debt()).isEqualTo(100_000);
  }

  @Test
  void erasingRemovesThePersonButKeepsTheBook() throws Exception {
    adjust(10_000);
    var erasure = path(customer) + "/erasure";
    assertThat(status(put(erasure), manager, null)).isEqualTo(403);
    assertThat(refusal(put(erasure), shop.owner(), null)).isEqualTo("409 CUSTOMER_OWES");
    adjust(-10_000);
    ok(put(erasure), shop.owner(), null);
    ok(put(erasure), shop.owner(), null);
    assertThat(JsonPath.<List<Object>>read(ledger(), "$.entries")).hasSize(2);
    assertThat(search("/search", manager, "")).doesNotContain(customer.toString());
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    count("customer where phone is not null or name ilike '%hùng%'")
                        + count(
                            "audit_log where payload::text ilike '%hùng%'"
                                + " or payload::text like '%901234567%'")))
        .isZero();
    assertThat(status(put(path(customer)), manager, profile("Chú Hùng", null, 0, 1)))
        .isEqualTo(404);
  }

  @Test
  void consentIsKeptEachTimeItChanges() throws Exception {
    ok(put(path(customer)), manager, marketing(true, 0));
    ok(put(path(customer)), manager, marketing(true, 0));
    ok(put(path(customer)), manager, marketing(false, 1));
    assertThat(inTenant(shop.id(), () -> count("customer_consent"))).isEqualTo(2);
  }

  @Test
  void anotherShopSeesNothing() throws Exception {
    var mine = customer;
    shop = openShop();
    var stranger = shop.owner();
    assertThat(status(get(path(mine) + "/ledger"), stranger, null)).isEqualTo(404);
    assertThat(status(put(path(mine) + "/erasure"), stranger, null)).isEqualTo(404);
    assertThat(JsonPath.<List<Object>>read(search("/search", stranger, ""), "$.customers"))
        .isEmpty();
    assertThat(JsonPath.<List<Object>>read(search("/lookup", stranger, "hung"), "$")).isEmpty();
  }

  @Test
  void queriesDoNotGrowWithTheNumberOfDebtors() throws Exception {
    adjust(1_000);
    long one = statementsFor(() -> read("/api/v1/customers/owing", manager));
    for (int i = 0; i < 5; i++) {
      var id = UUID.randomUUID();
      ok(put(path(id)), manager, profile("Khách " + i, null, 0, null));
      ok(put(path(id) + "/adjustments/" + UUID.randomUUID()), shop.owner(), adjustment(1_000 + i));
    }
    assertThat(statementsFor(() -> read("/api/v1/customers/owing", manager))).isEqualTo(one);
    var list = read("/api/v1/customers/owing", manager);
    assertThat(JsonPath.<List<Object>>read(list, "$.customers")).hasSize(6);
    assertThat(number(list, "$.customers[0].debt")).isEqualTo(1_004);
  }

  // ---

  private UUID handedOverOnCredit() throws Exception {
    var order = sale(item);
    ok(put(credit(order)), cashier, owes(200_000));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
    return order;
  }

  private UUID giveBack(UUID order, UUID exchange) throws Exception {
    var ticket = UUID.randomUUID();
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    var taken =
        exchange == null
            ? ", \"exchange\": []"
            : ", \"exchange\": [{\"itemId\": \"%s\", \"quantity\": 1}]".formatted(exchange);
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": 200000%s}\
        """
            .formatted(line, taken));
    return ticket;
  }

  private UUID askRefund(UUID paid, long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + paid + "/refunds/" + id)),
        cashier,
        "{\"amount\": %d, \"reason\": \"Khách đổi ý\"}".formatted(amount));
    return id;
  }

  /**
   * Đẩy khoản mới nhất lùi về trước, bằng quyền quản trị database vì ứng dụng không sửa được sổ.
   */
  private void ageLastEntry(int days) {
    var admin = new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword());
    JdbcClient.create(admin)
        .sql(
            """
            update customer_entry set business_date = business_date - ?
            where id = (select max(id) from customer_entry where customer_id = ?)\
            """)
        .params(days, customer)
        .update();
  }

  private void adjust(long amount) throws Exception {
    ok(put(path(customer) + "/adjustments/" + UUID.randomUUID()), shop.owner(), adjustment(amount));
  }

  private String adjustment(long amount) {
    return "{\"storeId\": \"%s\", \"amount\": %d, \"note\": \"Nợ sổ cũ\"}"
        .formatted(shop.store1(), amount);
  }

  private static String path(UUID id) {
    return "/api/v1/customers/" + id;
  }

  private static String profile(String name, String phone, long limit, Integer version) {
    return """
    {"name": "%s", "phone": %s, "marketing": false, "creditLimit": %d, "creditDays": 30,
     "version": %s}\
    """
        .formatted(name, phone == null ? null : "\"" + phone + "\"", limit, version);
  }

  private static String marketing(boolean granted, int version) {
    return """
    {"name": "Chú Hùng", "phone": "0901234567", "marketing": %s, "creditLimit": 300000,
     "creditDays": 30, "version": %d}\
    """
        .formatted(granted, version);
  }

  private String search(String path, UUID person, String typed) throws Exception {
    return ok(post("/api/v1/customers" + path), person, "{\"query\": \"%s\"}".formatted(typed));
  }

  private String owes(long amount) {
    return "{\"customerId\": \"%s\", \"amount\": %d}".formatted(customer, amount);
  }

  private String ledger() throws Exception {
    return read(path(customer) + "/ledger", manager);
  }

  private long debt() throws Exception {
    return number(ledger(), "$.customer.debt");
  }

  private String collect(UUID id) {
    return inStore("/shifts/" + shift + "/debt-payments/" + id);
  }

  private String credit(UUID order) {
    return credit(order, UUID.randomUUID());
  }

  private String credit(UUID order, UUID id) {
    return inStore("/orders/" + order + "/credits/" + id);
  }

  private UUID goods(String name, long price) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/menu/items/" + id),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "%s", "price": %d, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category, name, price));
    return id;
  }

  private UUID sale(UUID item) throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/counter-sales/" + order)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": 1}]}".formatted(item));
    return order;
  }

  private long expected() throws Exception {
    return number(close(0), "$.result.expected");
  }

  private String close(long counted) throws Exception {
    return ok(
        put(inStore("/shifts/" + shift + "/count")), cashier, "{\"countedCash\": " + counted + "}");
  }

  private String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), cashier);
  }

  private String payment(UUID order) {
    return inStore("/orders/" + order + "/payments/" + UUID.randomUUID());
  }
}

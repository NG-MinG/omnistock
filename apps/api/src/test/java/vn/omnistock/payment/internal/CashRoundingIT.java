package vn.omnistock.payment.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import vn.omnistock.ShopIT;

/** docs/specs/PAY-8. Mặt hàng giá 141.750 thay cho bill có phí dịch vụ. */
class CashRoundingIT extends ShopIT {
  private static final String APPROVE = "{\"approve\": true}";
  private static final String REJECT = "{\"approve\": false}";

  UUID cashier;
  UUID manager;
  UUID category;
  UUID odd;
  UUID shift;

  @BeforeEach
  void openCounterRoundingTo500() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    category = UUID.randomUUID();
    ok(
        put("/api/v1/menu/categories/" + category),
        shop.owner(),
        "{\"name\": \"Hàng\", \"position\": 0, \"active\": true}");
    odd = goods("Set", 141_750);
    var drawer = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Q\", \"active\": true}");
    shift = UUID.randomUUID();
    ok(
        put(inStore("/shifts/" + shift)),
        cashier,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    round(500);
  }

  @ParameterizedTest
  @CsvSource({
    "0, 141750, 0",
    "500, 141750, 250",
    "1000, 141750, 750",
    "500, 300, 0",
    "500, 500, 0",
    "500, 501, 1",
    "1000, 142000, 0"
  })
  void roundsDownAndNeverToNothing(int unit, long due, long off) {
    assertThat(CashRounding.off(unit, due)).isEqualTo(off);
  }

  @Test
  void theBillIsSettledWhileTheDrawerHoldsLess() throws Exception {
    var order = sale(odd);
    var id = UUID.randomUUID();
    var paid = ok(put(payment(order, id)), cashier, cash(141_750, 250, 200_000));
    assertThat(number(paid, "$.roundedOff")).isEqualTo(250);
    assertThat(number(paid, "$.change")).isEqualTo(58_500);
    ok(put(payment(order, id)), cashier, cash(141_750, 250, 200_000));
    assertThat(refusal(put(payment(order, id)), cashier, cash(141_750, 0, 200_000)))
        .isEqualTo("409 PAYMENT_REUSED");
    assertThat(number(view(order), "$.due")).isZero();
    assertThat(number(view(order), "$.total")).isEqualTo(141_750);
    var closed = close(141_500);
    assertThat(number(closed, "$.result.sales")).isEqualTo(141_500);
    assertThat(number(closed, "$.result.roundedOff")).isEqualTo(250);
    assertThat(number(closed, "$.result.difference")).isZero();
  }

  @Test
  void onlyTheLastInstalmentIsRounded() throws Exception {
    var order = sale(odd);
    assertThat(refusal(put(payment(order)), cashier, cash(100_250, 250, 100_250)))
        .isEqualTo("409 ROUNDING_CHANGED");
    ok(put(payment(order)), cashier, cash(100_050, 0, 100_050));
    assertThat(refusal(put(payment(order)), cashier, cash(41_700, 200, 41_499)))
        .isEqualTo("400 NOT_ENOUGH_CASH");
    ok(put(payment(order)), cashier, cash(41_700, 200, 41_500));
    assertThat(expected()).isEqualTo(141_550);
  }

  @Test
  void theServerDecidesHowMuchIsForgiven() throws Exception {
    var order = sale(odd);
    for (long wrong : List.of(1L, 249L, 750L)) {
      assertThat(refusal(put(payment(order)), cashier, cash(141_750, wrong, 141_750)))
          .isEqualTo("409 ROUNDING_CHANGED");
    }
    assertThat(refusal(put(payment(order)), cashier, cash(141_750, -1, 141_750)))
        .isEqualTo("400 VALIDATION_FAILED");
    round(0);
    assertThat(refusal(put(payment(order)), cashier, cash(141_750, 250, 141_500)))
        .isEqualTo("409 ROUNDING_CHANGED");
    // Bản web cũ không biết trường này.
    round(500);
    ok(put(payment(order)), cashier, "{\"amount\": 141750, \"tendered\": 141750}");
    assertThat(expected()).isEqualTo(141_750);
  }

  @ParameterizedTest
  @CsvSource({"141750, 0, 0", "100000, 41750, 0", "141650, 100, 0", "141400, 200, 150"})
  void refundsNeverPayBackMoreThanTheCustomerGave(long first, long second, long third)
      throws Exception {
    var order = sale(odd);
    var id = UUID.randomUUID();
    ok(put(payment(order, id)), cashier, cash(141_750, 250, 141_500));
    // Bị từ chối thì phần lẻ của lần xin đó quay lại.
    var refused = refund(id, 141_750);
    assertThat(number(read(inStore("/cash-approvals"), manager), "$[0].amount")).isEqualTo(141_500);
    ok(put(inStore("/refunds/" + refused + "/decision")), manager, REJECT);
    for (long amount : List.of(first, second, third)) {
      if (amount > 0) {
        ok(put(inStore("/refunds/" + refund(id, amount) + "/decision")), manager, APPROVE);
      }
    }
    assertThat(number(view(order), "$.refunded")).isEqualTo(141_750);
    var closed = close(0);
    assertThat(number(closed, "$.result.refunds")).isEqualTo(141_500);
    assertThat(number(closed, "$.result.expected")).isZero();
    assertThat(number(closed, "$.result.roundedOff")).isZero();
  }

  /** Đơn đổi: két chỉ đổi đúng bằng tiền mặt thật qua tay. */
  @ParameterizedTest
  @CsvSource({
    // giá hàng đổi, đưa khách, khách bù
    "141750, 0, 0",
    "141650, 0, 0",
    "100000, 41500, 0",
    "200000, 0, 58000",
  })
  void anExchangeMovesExactlyTheCashThatChangesHands(long price, long toCustomer, long topUp)
      throws Exception {
    var order = sale(odd);
    ok(put(payment(order)), cashier, cash(141_750, 250, 141_500));
    ok(put(inStore("/counter-sales/" + order + "/handed-over")), cashier, null);
    var line = JsonPath.<String>read(view(order), "$.lines[0].id");
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": 1, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": 141750,
         "exchange": [{"itemId": "%s", "quantity": 1}]}\
        """
            .formatted(line, goods("Đổi", price)));
    assertThat(toCustomer(order)).isEqualTo(toCustomer);
    assertThat(number(read(inStore("/cash-approvals"), manager), "$[0].returned.toCustomer"))
        .isEqualTo(toCustomer);
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
    assertThat(toCustomer(order)).isEqualTo(toCustomer);
    long due = number(view(ticket), "$.due");
    if (due > 0) {
      ok(put(payment(ticket)), cashier, cash(due, due % 500, due));
    }
    assertThat(expected()).isEqualTo(141_500 - toCustomer + topUp);
  }

  @Test
  void onlyTheOwnerSetsItAndOnlyToRealNotes() throws Exception {
    var path = inStore("/cash-rounding");
    assertThat(number(read(path, cashier), "$.unit")).isEqualTo(500);
    for (var person : List.of(cashier, manager)) {
      assertThat(status(put(path), person, "{\"unit\": 0}")).isEqualTo(403);
    }
    assertThat(status(get(path), member("WAREHOUSE", shop.store1()), null)).isEqualTo(403);
    for (int unit : List.of(-500, 100, 5_000)) {
      assertThat(refusal(put(path), shop.owner(), "{\"unit\": " + unit + "}"))
          .isEqualTo("400 VALIDATION_FAILED");
    }
    assertThat(refusal(put(path), shop.owner(), "{}")).isEqualTo("400 VALIDATION_FAILED");
    var elsewhere = "/api/v1/stores/" + UUID.randomUUID() + "/cash-rounding";
    assertThat(status(get(elsewhere), shop.owner(), null)).isEqualTo(404);
    var neighbour = openShop();
    assertThat(status(get(path), neighbour.owner(), null)).isEqualTo(403);
    var next = "/api/v1/stores/" + neighbour.store1() + "/cash-rounding";
    assertThat(status(get(next), shop.owner(), null)).isEqualTo(404);
    assertThat(status(put(next), shop.owner(), "{\"unit\": 500}")).isEqualTo(404);
    var otherStore = "/api/v1/stores/" + shop.store2() + "/cash-rounding";
    assertThat(number(read(otherStore, shop.owner()), "$.unit")).isZero();
    assertThat(inTenant(shop.id(), () -> count("audit_log where action = 'CASH_ROUNDING_CHANGED'")))
        .isEqualTo(1);
    ok(put(payment(sale(odd))), cashier, cash(141_750, 250, 141_500));
    assertThatThrownBy(() ->
            inTenant(shop.id(), () -> jdbc.sql("update payment set rounded_off = 0").update()))
        .hasStackTraceContaining("permission denied");
  }

  private void round(int unit) throws Exception {
    ok(put(inStore("/cash-rounding")), shop.owner(), "{\"unit\": " + unit + "}");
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

  private UUID refund(UUID paid, long amount) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put(inStore("/payments/" + paid + "/refunds/" + id)),
        cashier,
        "{\"amount\": %d, \"reason\": \"Khách đổi ý\"}".formatted(amount));
    return id;
  }

  private long toCustomer(UUID order) throws Exception {
    return number(
        read(inStore("/orders/" + order + "/returns"), cashier), "$.returns[0].toCustomer");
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
    return payment(order, UUID.randomUUID());
  }

  private String payment(UUID order, UUID id) {
    return inStore("/orders/" + order + "/payments/" + id);
  }

  private static String cash(long amount, long off, long tendered) {
    return "{\"amount\": %d, \"roundedOff\": %d, \"tendered\": %d}"
        .formatted(amount, off, tendered);
  }
}

package vn.omnistock.promotion.internal;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import vn.omnistock.ShopIT;
import vn.omnistock.ordering.BusinessDay;

/** Cửa hàng tích 5% từ đầu, 10% khi mua từ 1 triệu; bán áo 100.000 ở quầy và phở 50.000 mang đi. */
abstract class PromotionCase extends ShopIT {
  static final String APPROVE = "{\"approve\": true}";
  static final String REJECT = "{\"approve\": false}";
  static final String PHONE = "0901234567";

  UUID cashier;
  UUID manager;
  UUID shirt;
  UUID pho;
  UUID guest;

  @BeforeEach
  void openCounterWithOneMember() throws Exception {
    cashier = member("CASHIER", shop.store1());
    manager = member("MANAGER", shop.store1());
    pho = addItem("Phở", 50_000);
    shirt = UUID.randomUUID();
    var category = UUID.nameUUIDFromBytes(shop.id().toString().getBytes("UTF-8"));
    ok(
        put("/api/v1/menu/items/" + shirt),
        shop.owner(),
        """
        {"categoryId": "%s", "name": "Áo", "price": 100000, "position": 0, "active": true,
         "optionGroupIds": [], "goods": {"unit": "cái", "barcodes": []}}\
        """
            .formatted(category));
    openShift(cashier, "Quầy");
    program(true, null);
    guest = enrol("Chị Lan", PHONE);
  }

  void openShift(UUID person, String drawerName) throws Exception {
    var drawer = UUID.randomUUID();
    ok(
        put(inStore("/drawers/" + drawer)),
        shop.owner(),
        "{\"name\": \"%s\", \"active\": true}".formatted(drawerName));
    ok(
        put(inStore("/shifts/" + UUID.randomUUID())),
        person,
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
  }

  void program(boolean enabled, Integer version) throws Exception {
    ok(put("/api/v1/loyalty/program"), shop.owner(), programJson(enabled, version));
  }

  static String programJson(boolean enabled, Integer version) {
    return """
    {"enabled": %s, "months": 12, "version": %s, "tiers": [
      {"name": "Thành viên", "minSpent": 0, "permille": 50},
      {"name": "Vàng", "minSpent": 1000000, "permille": 100}],
      "rates": [], "boosts": [],
      "limits": {"minBill": 0, "maxPoints": null, "minUse": 1000, "maxUsePercent": 100}}\
    """
        .formatted(enabled, version);
  }

  UUID enrol(String name, String phone) throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/customers/" + id + "/enrolment"),
        cashier,
        "{\"name\": \"%s\", \"phone\": \"%s\"}".formatted(name, phone));
    return id;
  }

  UUID shirts(int quantity) throws Exception {
    return sell("counter-sales", shirt, quantity);
  }

  UUID bowls(int quantity) throws Exception {
    return sell("takeaways", pho, quantity);
  }

  private UUID sell(String kind, UUID item, int quantity) throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/" + kind + "/" + order)),
        cashier,
        "{\"lines\": [{\"itemId\": \"%s\", \"optionIds\": [], \"quantity\": %d}]}"
            .formatted(item, quantity));
    return order;
  }

  UUID shirtsFor(UUID customer, int quantity) throws Exception {
    var order = shirts(quantity);
    attach(order, customer);
    return order;
  }

  void attach(UUID order, UUID customer) throws Exception {
    ok(put(memberOf(order)), cashier, memberJson(customer));
  }

  /** Thu đủ rồi giao. */
  void finish(UUID order, String kind) throws Exception {
    long due = number(view(order), "$.due");
    if (due > 0) {
      ok(
          put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
          cashier,
          "{\"amount\": %d, \"tendered\": %d}".formatted(due, due));
    }
    ok(put(inStore("/" + kind + "/" + order + "/handed-over")), cashier, null);
  }

  void finish(UUID order) throws Exception {
    finish(order, "counter-sales");
  }

  void print(UUID order) throws Exception {
    ok(put(newPrint()), cashier, printing("BILL", order));
  }

  String view(UUID order) throws Exception {
    return read(inStore("/orders/" + order), cashier);
  }

  long total(UUID order) throws Exception {
    return number(view(order), "$.total");
  }

  String memberOf(UUID order) {
    return inStore("/orders/" + order + "/member");
  }

  static String memberJson(UUID customer) {
    return "{\"customerId\": %s}".formatted(customer == null ? null : "\"" + customer + "\"");
  }

  String usePoints(UUID order, UUID id) {
    return inStore("/orders/" + order + "/points/" + id);
  }

  String usePoints(UUID order) {
    return usePoints(order, UUID.randomUUID());
  }

  static String pointsJson(long points) {
    return "{\"points\": %d, \"phone\": \"0901 234 567\"}".formatted(points);
  }

  String ledger() throws Exception {
    return read("/api/v1/loyalty/members/" + guest, manager);
  }

  long points() throws Exception {
    return number(ledger(), "$.standing.points");
  }

  void grant(long points) throws Exception {
    ok(
        put(adjustment(UUID.randomUUID())),
        shop.owner(),
        "{\"points\": %d, \"note\": \"Thẻ cũ\"}".formatted(points));
  }

  String adjustment(UUID id) {
    return "/api/v1/loyalty/members/" + guest + "/adjustments/" + id;
  }

  String removed(UUID discount) {
    return inStore("/discounts/" + discount + "/removed");
  }

  String decision(UUID discount) {
    return inStore("/discounts/" + discount + "/decision");
  }

  /** Trả hàng cả dòng đầu hoặc một phần, rồi quản lý duyệt. */
  void giveBack(UUID order, int quantity, long amount) throws Exception {
    var ticket = UUID.randomUUID();
    ok(
        put(inStore("/orders/" + order + "/returns/" + ticket)),
        cashier,
        """
        {"lines": [{"lineId": "%s", "quantity": %d, "condition": "RESELLABLE"}],
         "reason": "CHANGED_MIND", "amount": %d, "exchange": []}\
        """
            .formatted(JsonPath.<String>read(view(order), "$.lines[0].id"), quantity, amount));
    ok(put(inStore("/returns/" + ticket + "/decision")), manager, APPROVE);
  }

  static LocalDate today() {
    return BusinessDay.of(Instant.now());
  }
}

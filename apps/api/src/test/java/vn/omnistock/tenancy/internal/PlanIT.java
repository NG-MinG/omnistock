package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/TEN-4. */
class PlanIT extends ShopIT {
  private static final int LOCKED = -(Plan.GRACE_DAYS + 1);

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping mappings;

  @Test
  void aShopWithoutAPlanIsNotLimited() throws Exception {
    assertThat(state(shop.owner())).isEqualTo("NONE");
    addItem("Phở", 50_000);
  }

  @Test
  void workGoesOnThroughTheGraceDaysThenNothingNewStarts() throws Exception {
    var item = addItem("Phở", 50_000);
    openShift();
    for (int days : List.of(30, 0, -Plan.GRACE_DAYS)) {
      plan(days);
      takeaway(UUID.randomUUID(), item);
    }
    plan(LOCKED);
    assertThat(state(shop.owner())).isEqualTo("READ_ONLY");
    long orders = inTenant(shop.id(), () -> count("sales_order"));
    assertThat(refusal(put(inStore("/takeaways/" + UUID.randomUUID())), shop.owner(), lines(item)))
        .isEqualTo("403 PLAN_EXPIRED");
    for (var path :
        List.of(
            "/api/v1/menu/items/" + item,
            "/api/v1/stores/" + UUID.randomUUID(),
            inStore("/counter-sales/" + UUID.randomUUID()),
            inStore("/orders/" + UUID.randomUUID() + "/rounds/" + UUID.randomUUID()),
            inStore("/stock-documents/" + UUID.randomUUID()))) {
      assertThat(refusal(put(path), shop.owner(), "{}")).as(path).isEqualTo("403 PLAN_EXPIRED");
    }
    assertThat(refusal(post("/api/v1/invitations"), shop.owner(), "{}"))
        .isEqualTo("403 PLAN_EXPIRED");
    assertThat(inTenant(shop.id(), () -> count("sales_order"))).isEqualTo(orders);

    // Vẫn xem được hết, kể cả tìm khách bằng POST.
    for (var path : List.of("/api/v1/menu", inStore("/orders/open"), inStore("/cash-approvals"))) {
      assertThat(status(get(path), shop.owner(), null)).as(path).isEqualTo(200);
    }
    assertThat(status(post("/api/v1/customers/search"), shop.owner(), "{\"text\": \"\"}"))
        .isNotEqualTo(403);

    plan(30);
    takeaway(UUID.randomUUID(), item);
  }

  @Test
  void moneyAlreadyOnTheTableIsAlwaysCollectable() throws Exception {
    var item = addItem("Phở", 50_000);
    var shift = openShift();
    var order = UUID.randomUUID();
    takeaway(order, item);
    plan(LOCKED);
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        shop.owner(),
        "{\"amount\": 50000, \"tendered\": 50000}");
    ok(put(inStore("/takeaways/" + order + "/handed-over")), shop.owner(), null);
    ok(put(inStore("/shifts/" + shift + "/count")), shop.owner(), "{\"countedCash\": 50000}");
  }

  @Test
  void everyExceptionInTheSoftLockIsARealPath() {
    var writes =
        mappings.getHandlerMethods().keySet().stream()
            .filter(i ->
                i.getMethodsCondition().getMethods().stream()
                    .anyMatch(m -> !m.name().equals("GET")))
            .flatMap(i -> i.getPatternValues().stream())
            .filter(p -> p.startsWith("/api/v1/") && !p.startsWith("/api/v1/p"))
            .map(p -> p.replaceAll("\\{\\w+}", "x"))
            .toList();
    var open = writes.stream().filter(p -> !PlanLock.blocksStaff(writing(p))).toList();
    // Đổi số này là đổi điều cửa hàng làm được khi quá hạn: xem lại TEN-4 trước.
    assertThat(open).hasSizeGreaterThan(40);
    assertThat(PlanLock.allowedPaths())
        .allSatisfy(pattern -> assertThat(open).anyMatch(p -> p.matches(regex(pattern))));
    assertThat(writes.stream().filter(p -> p.contains("/menu/"))).noneMatch(open::contains);
  }

  @Test
  void guestsMayLookButNotOrder() throws Exception {
    var item = addItem("Áo", 50_000);
    var code = shopCode();
    plan(LOCKED);
    assertThat(guest(get("/api/v1/public/shop"), code).getStatus()).isEqualTo(200);
    var sent =
        guest(
            put("/api/v1/public/shop/orders/" + UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"name": "Lan", "phone": "0901234567", "total": 50000,
                     "lines": [{"itemId": "%s", "optionIds": [], "quantity": 1}]}\
                    """
                        .formatted(item)),
            code);
    assertThat(sent.getContentAsString(StandardCharsets.UTF_8))
        .contains("SHOP_PAUSED")
        .doesNotContain("hết hạn");
    assertThat(sent.getStatus()).isEqualTo(409);
  }

  @Test
  void theOperatorRecordsAndVoidsPayments() throws Exception {
    var first = UUID.randomUUID();
    var second = UUID.randomUUID();
    assertThat(record(first, body(10, null, null)).getStatus()).isEqualTo(204);
    assertThat(record(first, body(10, null, null)).getStatus()).isEqualTo(204);
    assertThat(why(record(first, body(11, null, null)))).isEqualTo("409 PLAN_TERM_TAKEN");
    assertThat(record(second, body(100, 3, 9)).getStatus()).isEqualTo(204);
    assertThat(JsonPath.<Integer>read(read("/api/v1/plan", shop.owner()), "$.maxStores"))
        .isEqualTo(3);

    var reason = "{\"reason\": \"Ghi nhầm quán\"}";
    assertThat(voided(second, "{\"reason\": \" \"}").getStatus()).isEqualTo(400);
    assertThat(voided(second, reason).getStatus()).isEqualTo(204);
    assertThat(voided(second, reason).getStatus()).isEqualTo(204);
    var now = read("/api/v1/plan", shop.owner());
    assertThat(JsonPath.<String>read(now, "$.endsOn"))
        .isEqualTo(Plan.today().plusDays(10).toString());
    assertThat(JsonPath.<@Nullable Integer>read(now, "$.maxStores")).isNull();
    assertThat(voided(first, reason).getStatus()).isEqualTo(204);
    assertThat(state(shop.owner())).isEqualTo("NONE");

    var listed = platform(get(terms(shop.id())), null).getContentAsString();
    assertThat(JsonPath.<List<?>>read(listed, "$")).hasSize(2);
    assertThat(audit("PLAN_RECORDED")).isEqualTo(2);
    assertThat(audit("PLAN_VOIDED")).isEqualTo(2);
  }

  @Test
  void nobodyElseWritesPlans() throws Exception {
    var path = terms(shop.id()) + "/" + UUID.randomUUID();
    assertThat(status(put(path), shop.owner(), body(10, null, null))).isEqualTo(403);
    assertThat(status(get(terms(shop.id())), shop.owner(), null)).isEqualTo(403);
    var partner = UUID.randomUUID();
    inTenant(
        partner,
        () ->
            jdbc.sql("insert into tenant (id, name, tax_code, kind) values (?, 'ĐL', ?, 'PARTNER')")
                .params(partner, randomTaxCode())
                .update());
    var toPartner = platform(put(terms(partner) + "/" + UUID.randomUUID()), body(10, null, null));
    assertThat(why(toPartner)).isEqualTo("409 NOT_A_SHOP");
    var nowhere =
        platform(put(terms(UUID.randomUUID()) + "/" + UUID.randomUUID()), body(10, null, null));
    assertThat(nowhere.getStatus()).isEqualTo(404);
  }

  @Test
  void limitsStopNewStoresAndStaffButKeepTheOldOnes() throws Exception {
    record(UUID.randomUUID(), body(30, 2, 3));
    var extra = put("/api/v1/stores/" + UUID.randomUUID());
    assertThat(refusal(extra, shop.owner(), "{\"name\": \"CN3\"}"))
        .isEqualTo("409 PLAN_STORE_LIMIT");
    ok(
        put("/api/v1/stores/" + shop.store1()),
        shop.owner(),
        "{\"name\": \"Tên mới\", \"version\": 0}");

    member("CASHIER", shop.store1());
    ok(post("/api/v1/invitations"), shop.owner(), invite("a@x.vn"));
    assertThat(refusal(post("/api/v1/invitations"), shop.owner(), invite("b@x.vn")))
        .isEqualTo("409 PLAN_STAFF_LIMIT");
    // Mời lại đúng người đó thì không tốn thêm chỗ.
    ok(post("/api/v1/invitations"), shop.owner(), invite("A@x.vn"));
    // Xuống gói nhỏ hơn: người đang làm vẫn làm.
    record(UUID.randomUUID(), body(30, 1, 1));
    assertThat(status(get("/api/v1/stores"), shop.owner(), null)).isEqualTo(200);
    assertThat(number(read("/api/v1/plan", shop.owner()), "$.staff")).isEqualTo(2);
  }

  @Test
  void twoNewStoresAtTheLastPlaceLeaveOne() throws Exception {
    record(UUID.randomUUID(), body(30, 3, null));
    var both =
        overlap(
            "tenant",
            shop.id(),
            () ->
                status(
                    put("/api/v1/stores/" + UUID.randomUUID()), shop.owner(), "{\"name\": \"A\"}"),
            () ->
                status(
                    put("/api/v1/stores/" + UUID.randomUUID()), shop.owner(), "{\"name\": \"B\"}"));
    assertThat(both).containsExactlyInAnyOrder(201, 409);
  }

  @Test
  void onlyThoseWhoRunTheShopHearAboutThePlan() throws Exception {
    plan(3);
    var manager = member("MANAGER", shop.store1());
    var cashier = member("CASHIER", shop.store1());
    assertThat(state(manager)).isEqualTo("ENDING");
    assertThat(state(cashier)).isEqualTo("NONE");
    assertThat(JsonPath.<List<?>>read(read("/api/v1/plan", shop.owner()), "$.payments")).hasSize(1);
    assertThat(JsonPath.<List<?>>read(read("/api/v1/plan", manager), "$.payments")).isEmpty();
    assertThat(status(get("/api/v1/plan"), cashier, null)).isEqualTo(403);
    plan(LOCKED);
    assertThat(state(cashier)).isEqualTo("READ_ONLY");
  }

  // --- thao tác dùng chung ---

  private void plan(int daysLeft) throws Exception {
    assertThat(record(UUID.randomUUID(), body(daysLeft, null, null)).getStatus()).isEqualTo(204);
  }

  private MockHttpServletResponse record(UUID id, String json) throws Exception {
    return platform(put(terms(shop.id()) + "/" + id), json);
  }

  private MockHttpServletResponse voided(UUID id, String json) throws Exception {
    return platform(put(terms(shop.id()) + "/" + id + "/voided"), json);
  }

  private static String terms(UUID tenant) {
    return "/api/v1/platform/tenants/" + tenant + "/plan-terms";
  }

  private static String body(int daysLeft, @Nullable Integer stores, @Nullable Integer staff) {
    LocalDate endsOn = Plan.today().plusDays(daysLeft);
    return """
    {"planName": "Gói năm", "endsOn": "%s", "maxStores": %s, "maxStaff": %s,
     "paidAmount": 2400000}\
    """
        .formatted(endsOn, stores, staff);
  }

  private String invite(String email) {
    return "{\"email\": \"%s\", \"role\": \"MANAGER\", \"storeIds\": [\"%s\"]}"
        .formatted(email, shop.store1());
  }

  private String state(UUID person) throws Exception {
    var mine =
        mvc.perform(get("/api/v1/me/tenants").with(login(person, person + "@x.vn")))
            .andReturn()
            .getResponse()
            .getContentAsString();
    return JsonPath.read(mine, "$[0].planState");
  }

  private UUID openShift() throws Exception {
    var drawer = UUID.randomUUID();
    var shift = UUID.randomUUID();
    ok(put(inStore("/drawers/" + drawer)), shop.owner(), "{\"name\": \"Quầy\", \"active\": true}");
    ok(
        put(inStore("/shifts/" + shift)),
        shop.owner(),
        "{\"drawerId\": \"%s\", \"openingCash\": 0}".formatted(drawer));
    return shift;
  }

  private void takeaway(UUID id, UUID item) throws Exception {
    ok(put(inStore("/takeaways/" + id)), shop.owner(), lines(item));
  }

  private static String lines(UUID item) {
    return "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}]}"
        .formatted(item);
  }

  private String shopCode() throws Exception {
    var made =
        ok(
            put(inStore("/web-shop")),
            shop.owner(),
            """
            {"accepting": true, "opensAt": 0, "closesAt": 1440, "pickup": true, "delivery": false,
             "leadMinutes": 0, "minTotal": 0, "checkStock": false, "zones": [], "feeBy": "ZONE",
             "distanceFees": []}\
            """);
    return JsonPath.read(made, "$.code");
  }

  private MockHttpServletResponse guest(MockHttpServletRequestBuilder request, String code)
      throws Exception {
    return mvc.perform(request.header("X-Shop-Code", code).header("X-Guest-Key", "k".repeat(32)))
        .andReturn()
        .getResponse();
  }

  private MockHttpServletResponse platform(
      MockHttpServletRequestBuilder request, @Nullable String json) throws Exception {
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request.with(operator())).andReturn().getResponse();
  }

  private static String why(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(), "$.code");
  }

  private long audit(String action) {
    return inTenant(shop.id(), () -> count("audit_log where action = '" + action + "'"));
  }

  private static MockHttpServletRequest writing(String path) {
    return new MockHttpServletRequest("PUT", path);
  }

  private static String regex(String pattern) {
    return pattern.replace("**", ".+").replaceAll("(?<!\\.)\\*", "[^/]+");
  }
}

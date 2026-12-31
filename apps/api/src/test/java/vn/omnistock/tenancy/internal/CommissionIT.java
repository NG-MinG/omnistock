package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/PAR-3. */
class CommissionIT extends ShopIT {
  private static final String MINE = "/api/v1/partner/commissions";
  private static final long YEAR = 4_800_000;

  private record Partner(UUID id, UUID person) {}

  private Partner partner;

  @BeforeEach
  void aShopOfAPartnerOnTwentyPercent() throws Exception {
    partner = partner();
    shop = shopOf(partner);
    rate(partner, 20);
  }

  @Test
  void eachPaymentEarnsOneHeldCommission() throws Exception {
    var term = UUID.randomUUID();
    pay(term, YEAR);
    pay(term, YEAR);
    var mine = mine(partner);
    assertThat(states(mine)).containsExactly("HELD");
    assertThat(number(mine, "$.lines[0].amount")).isEqualTo(960_000);
    assertThat(number(mine, "$.waiting")).isEqualTo(960_000);
    assertThat(number(mine, "$.payable")).isZero();
    assertThat(JsonPath.<String>read(mine, "$.lines[0].releasesOn"))
        .isEqualTo(Plan.today().plusDays(Commission.HOLD_DAYS).toString());
  }

  @Test
  void nothingIsEarnedWithoutMoneyARateOrAPartner() throws Exception {
    pay(UUID.randomUUID(), 0);
    pay(UUID.randomUUID(), 4); // 20% của 4 đồng chưa tới một đồng
    rate(partner, 0);
    pay(UUID.randomUUID(), YEAR);
    assertThat(states(mine(partner))).isEmpty();
    shop = openShop();
    pay(UUID.randomUUID(), YEAR);
    assertThat(
            admin()
                .sql("select count(*) from commission where tenant_id = ?")
                .param(shop.id())
                .query(Long.class)
                .single())
        .isZero();
  }

  @Test
  void aNewRateLeavesOldCommissionsAlone() throws Exception {
    pay(UUID.randomUUID(), YEAR);
    rate(partner, 10);
    rate(partner, 10);
    pay(UUID.randomUUID(), YEAR);
    var mine = mine(partner);
    assertThat(JsonPath.<List<Integer>>read(mine, "$.lines[*].amount"))
        .containsExactlyInAnyOrder(960_000, 480_000);
    assertThat(number(mine, "$.percent")).isEqualTo(10);
    assertThat(audit("COMMISSION_RATE_CHANGED")).isEqualTo(2);
  }

  @Test
  void onlyShopsThatStillSellArePaidFor() throws Exception {
    pay(UUID.randomUUID(), YEAR);
    release();
    assertThat(states(mine(partner))).containsExactly("NOT_SELLING");
    sold(Plan.today().minusDays(Commission.HOLD_DAYS + 10));
    assertThat(states(mine(partner))).containsExactly("NOT_SELLING");
    sold(Plan.today());
    assertThat(states(mine(partner))).containsExactly("READY");
    suspend(shop.id(), true);
    assertThat(states(mine(partner))).containsExactly("SHOP_SUSPENDED");
    assertThat(why(payout(UUID.randomUUID(), 960_000))).isEqualTo("409 PAYOUT_CHANGED");
    suspend(shop.id(), false);
    assertThat(number(mine(partner), "$.payable")).isEqualTo(960_000);
  }

  @Test
  void aPayoutTakesExactlyWhatIsReady() throws Exception {
    ready(YEAR);
    pay(UUID.randomUUID(), YEAR); // còn giữ
    assertThat(why(payout(UUID.randomUUID(), 960_001))).isEqualTo("409 PAYOUT_CHANGED");
    assertThat(why(payout(UUID.randomUUID(), 1_920_000))).isEqualTo("409 PAYOUT_CHANGED");
    assertThat(number(mine(partner), "$.paid")).as("lần sai không để lại gì").isZero();
    var id = UUID.randomUUID();
    assertThat(payout(id, 960_000).getStatus()).isEqualTo(204);
    assertThat(payout(id, 960_000).getStatus()).isEqualTo(204);
    assertThat(why(payout(id, 1))).isEqualTo("409 PAYOUT_TAKEN");
    assertThat(why(payout(UUID.randomUUID(), 960_000))).isEqualTo("409 PAYOUT_CHANGED");
    var mine = mine(partner);
    assertThat(states(mine)).containsExactlyInAnyOrder("PAID", "HELD");
    assertThat(number(mine, "$.paid")).isEqualTo(960_000);
    assertThat(number(mine, "$.payable")).isZero();
    assertThat(JsonPath.<List<?>>read(mine, "$.payouts")).hasSize(1);
    assertThat(audit("PARTNER_PAID")).isEqualTo(1);
  }

  @Test
  void twoOperatorsPayingAtOncePayOnce() throws Exception {
    ready(YEAR);
    // overlap khóa dòng trong phạm vi của `shop`; dòng cần khóa ở đây là của đại lý.
    shop = new Shop(partner.id(), partner.person(), shop.store1(), shop.store2());
    var both =
        overlap(
            "tenant",
            partner.id(),
            () -> payout(UUID.randomUUID(), 960_000).getStatus(),
            () -> payout(UUID.randomUUID(), 960_000).getStatus());
    assertThat(both).containsExactlyInAnyOrder(204, 409);
    assertThat(number(mine(partner), "$.paid")).isEqualTo(960_000);
  }

  @Test
  void aRefundedPaymentIsTakenBackOnce() throws Exception {
    var unpaid = UUID.randomUUID();
    pay(unpaid, YEAR);
    voided(unpaid);
    assertThat(states(mine(partner))).containsExactly("VOIDED");
    assertThat(number(mine(partner), "$.waiting")).isZero();

    var paid = ready(YEAR);
    assertThat(payout(UUID.randomUUID(), 960_000).getStatus()).isEqualTo(204);
    voided(paid);
    ready(1_000_000);
    var short1 = mine(partner);
    assertThat(number(short1, "$.clawBack")).isEqualTo(960_000);
    assertThat(number(short1, "$.payable")).as("trừ lại nhiều hơn phần trả được").isZero();
    assertThat(why(payout(UUID.randomUUID(), 200_000))).isEqualTo("409 PAYOUT_CHANGED");

    ready(YEAR);
    assertThat(number(mine(partner), "$.payable")).isEqualTo(200_000);
    assertThat(payout(UUID.randomUUID(), 200_000).getStatus()).isEqualTo(204);
    var after = mine(partner);
    assertThat(states(after)).containsExactlyInAnyOrder("VOIDED", "CLAWED_BACK", "PAID", "PAID");
    assertThat(number(after, "$.clawBack")).isZero();
    assertThat(number(after, "$.paid")).isEqualTo(1_160_000);
    assertThat(
            admin()
                .sql("select sum(amount) from partner_payout_line where tenant_id = ?")
                .param(partner.id())
                .query(Long.class)
                .single())
        .isEqualTo(1_160_000);
  }

  @Test
  void nobodySeesTheCommissionsOfOthers() throws Exception {
    ready(YEAR);
    payout(UUID.randomUUID(), 960_000);
    var rival = partner();
    assertThat(states(mine(rival))).isEmpty();
    for (var table : List.of("commission", "partner_payout", "partner_payout_line")) {
      assertThat(inTenant(rival.id(), () -> count(table))).as(table).isZero();
    }
    assertThat(inTenant(rival.id(), () -> count("partner_commission"))).isZero();
    // Cửa hàng có dòng trong bảng nhưng không có đường nào đọc ra.
    assertThat(status(get(MINE), shop.owner(), null)).isEqualTo(403);
    assertThat(read("/api/v1/plan", shop.owner())).doesNotContain("960000");
    // Đại lý đọc được chứ không ghi được dòng của cửa hàng.
    assertThat(
            inTenant(
                partner.id(), () -> jdbc.sql("update commission set voided_at = now()").update()))
        .isZero();
    for (var sql :
        List.of(
            "update partner_payout set amount = 1",
            "delete from partner_payout",
            "delete from partner_payout_line",
            "update partner_payout_line set amount = 1",
            "update commission set amount = 1")) {
      assertThatThrownBy(() -> inTenant(partner.id(), () -> jdbc.sql(sql).update()))
          .as(sql)
          .hasMessageContaining("permission denied");
    }
  }

  @Test
  void onlyTheOperatorSetsRatesAndPays() throws Exception {
    var base = "/api/v1/platform/partners/" + partner.id();
    for (var path : List.of(base + "/commission-rate", base + "/payouts/" + UUID.randomUUID())) {
      assertThat(as(partner, put(path), "{\"percent\": 50}").getStatus()).isEqualTo(403);
    }
    assertThat(as(partner, get(base + "/commissions"), null).getStatus()).isEqualTo(403);
    assertThat(platform(get(base + "/commissions"), null).getStatus()).isEqualTo(200);
    assertThat(platform(put(base + "/commission-rate"), "{\"percent\": 51}").getStatus())
        .isEqualTo(400);
    var toShop = "/api/v1/platform/partners/" + shop.id() + "/commission-rate";
    assertThat(platform(put(toShop), "{\"percent\": 5}").getStatus()).isEqualTo(404);

    ready(YEAR);
    suspend(partner.id(), true);
    assertThat(why(payout(UUID.randomUUID(), 960_000))).isEqualTo("409 PARTNER_SUSPENDED");
  }

  // --- thao tác dùng chung ---

  /** Một khoản đã qua thời gian giữ, ở cửa hàng đang bán. */
  private UUID ready(long paid) throws Exception {
    var term = UUID.randomUUID();
    pay(term, paid);
    release();
    sold(Plan.today());
    return term;
  }

  /** Lùi ngày bằng quyền quản trị database: ứng dụng không sửa được các cột này. */
  private void release() {
    admin()
        .sql(
            """
            update commission set earned_on = earned_on - 46, releases_on = releases_on - 46
            where tenant_id = ? and releases_on > current_date\
            """)
        .param(shop.id())
        .update();
  }

  private void sold(java.time.LocalDate day) {
    admin()
        .sql(
            """
            insert into tenant_milestone (tenant_id, step, last_on) values (?, 'SOLD', ?)
            on conflict (tenant_id, step) do update set last_on = excluded.last_on\
            """)
        .params(shop.id(), day)
        .update();
  }

  private static JdbcClient admin() {
    return JdbcClient.create(
        new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
  }

  private void pay(UUID term, long amount) throws Exception {
    var json =
        "{\"planName\": \"Gói năm\", \"endsOn\": \"%s\", \"paidAmount\": %d}"
            .formatted(Plan.today().plusYears(1), amount);
    var path = "/api/v1/platform/tenants/" + shop.id() + "/plan-terms/" + term;
    assertThat(platform(put(path), json).getStatus()).isEqualTo(204);
  }

  private void voided(UUID term) throws Exception {
    var path = "/api/v1/platform/tenants/" + shop.id() + "/plan-terms/" + term + "/voided";
    assertThat(platform(put(path), "{\"reason\": \"Hoàn tiền\"}").getStatus()).isEqualTo(204);
  }

  private void rate(Partner who, int percent) throws Exception {
    var path = "/api/v1/platform/partners/" + who.id() + "/commission-rate";
    assertThat(platform(put(path), "{\"percent\": " + percent + "}").getStatus()).isEqualTo(204);
  }

  private MockHttpServletResponse payout(UUID id, long amount) throws Exception {
    return platform(
        put("/api/v1/platform/partners/" + partner.id() + "/payouts/" + id),
        "{\"amount\": %d, \"reference\": \"FT01\"}".formatted(amount));
  }

  private void suspend(UUID tenant, boolean on) throws Exception {
    platform(
        put("/api/v1/platform/tenants/" + tenant + "/suspension"),
        "{\"suspended\": %s, \"reason\": \"Thử\"}".formatted(on));
  }

  private String mine(Partner who) throws Exception {
    var response = as(who, get(MINE), null);
    var body = response.getContentAsString(StandardCharsets.UTF_8);
    assertThat(response.getStatus()).as(body).isEqualTo(200);
    return body;
  }

  private static List<String> states(String json) {
    return JsonPath.read(json, "$.lines[*].state");
  }

  private Partner partner() {
    var id = UUID.randomUUID();
    var person = UUID.randomUUID();
    inTenant(
        id,
        () -> {
          jdbc.sql("insert into tenant (id, name, tax_code, kind) values (?, 'ĐL', ?, 'PARTNER')")
              .params(id, randomTaxCode())
              .update();
          return jdbc.sql(
                  "insert into membership (tenant_id, user_id, email, role) values (?, ?, ?, 'OWNER')")
              .params(id, person, person + "@x.vn")
              .update();
        });
    return new Partner(id, person);
  }

  private Shop shopOf(Partner who) {
    var opened = openShop();
    admin()
        .sql("update tenant set partner_id = ?, partner_name = 'ĐL' where id = ?")
        .params(who.id(), opened.id())
        .update();
    return opened;
  }

  private MockHttpServletResponse as(
      Partner who, MockHttpServletRequestBuilder request, @Nullable String json) throws Exception {
    request.header("X-Tenant-ID", who.id()).with(login(who.person(), who.person() + "@x.vn"));
    return send(request, json);
  }

  private MockHttpServletResponse platform(
      MockHttpServletRequestBuilder request, @Nullable String json) throws Exception {
    return send(request.with(operator()), json);
  }

  private MockHttpServletResponse send(MockHttpServletRequestBuilder request, @Nullable String json)
      throws Exception {
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request).andReturn().getResponse();
  }

  private static String why(MockHttpServletResponse response) throws Exception {
    return response.getStatus()
        + " "
        + JsonPath.<String>read(response.getContentAsString(), "$.code");
  }

  private long audit(String action) {
    return inTenant(partner.id(), () -> count("audit_log where action = '" + action + "'"));
  }
}

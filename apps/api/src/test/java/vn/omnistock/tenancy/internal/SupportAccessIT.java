package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/PAR-2. */
class SupportAccessIT extends ShopIT {
  private static final String ACCESS = "/api/v1/support-access";

  /** Chép tay từ đặc tả, để đổi danh sách trong code thì test đỏ. */
  private static final List<String> READABLE =
      List.of(
          "/api/v1/menu",
          "/api/v1/menu/channel-prices",
          "/api/v1/menu/items/{id}/prices",
          "/api/v1/stores",
          "/api/v1/stores/{id}",
          "/api/v1/stores/{storeId}/cash-rounding",
          "/api/v1/stores/{storeId}/discount-policy",
          "/api/v1/stores/{storeId}/menu",
          "/api/v1/stores/{storeId}/service-charge",
          "/api/v1/stores/{storeId}/tables");

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping mappings;

  private UUID partner;
  private UUID helper;

  @BeforeEach
  void theShopHasAPartner() {
    partner = UUID.randomUUID();
    helper = openPartner(partner);
    belongTo(partner);
  }

  @Test
  void withoutAGrantThePartnerIsAStranger() throws Exception {
    assertThat(status(get("/api/v1/menu"), helper, null)).isEqualTo(403);
    assertThat(mine(helper)).doesNotContain(shop.id().toString());
  }

  @Test
  void aGrantOpensTheSetupAndShowsTheShopToThePartner() throws Exception {
    addItem("Phở", 50_000);
    open(UUID.randomUUID(), 4);
    assertThat(read("/api/v1/menu", helper)).contains("Phở");
    assertThat(read(inStore("/service-charge"), helper)).contains("percent");
    var tenants = mine(helper);
    assertThat(
            JsonPath.<List<String>>read(tenants, "$[?(@.id == '" + shop.id() + "')].supportUntil"))
        .hasSize(1)
        .doesNotContainNull();
    var listed = asPartner(get("/api/v1/partner/shops")).getContentAsString();
    assertThat(JsonPath.<String>read(listed, "$[0].supportUntil")).isNotNull();
  }

  @Test
  void everyOtherPathStaysClosedEvenOnesAddedLater() throws Exception {
    open(UUID.randomUUID(), 4);
    var readable = new TreeSet<String>();
    var writable = new ArrayList<String>();
    int seen = 0;
    for (var info : mappings.getHandlerMethods().keySet()) {
      for (var pattern : info.getPatternValues()) {
        if (!pattern.startsWith("/api/v1/")
            || pattern.startsWith("/api/v1/public/")
            || pattern.startsWith("/api/v1/platform/")
            || pattern.startsWith("/api/v1/me/")
            || pattern.equals("/api/v1/invitations/accept")) {
          continue;
        }
        var path =
            pattern
                .replaceFirst("(/stores/)\\{\\w+}", "$1" + shop.store1())
                .replaceAll("\\{\\w+}", UUID.randomUUID().toString());
        for (var method : info.getMethodsCondition().getMethods()) {
          seen++;
          var answer = status(request(HttpMethod.valueOf(method.name()), path), helper, "{}");
          if (method.name().equals("GET")) {
            if (answer != 403) {
              readable.add(pattern);
            }
          } else if (answer != 403) {
            writable.add(method + " " + pattern);
          }
        }
      }
    }
    assertThat(seen).isGreaterThan(150);
    assertThat(readable).containsExactlyInAnyOrderElementsOf(READABLE);
    assertThat(writable).isEmpty();
    assertThat(refusal(put("/api/v1/menu/items/" + UUID.randomUUID()), helper, "{}"))
        .isEqualTo("403 SUPPORT_VIEW_ONLY");
  }

  @Test
  void endingTakesEffectOnTheNextRequest() throws Exception {
    var grant = UUID.randomUUID();
    open(grant, 4);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(200);
    ok(put(ACCESS + "/" + grant + "/ended"), shop.owner(), null);
    ok(put(ACCESS + "/" + grant + "/ended"), shop.owner(), null);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
    assertThat(mine(helper)).doesNotContain(shop.id().toString());
    assertThat(audit("SUPPORT_ENDED")).isEqualTo(1);
  }

  @Test
  void timeRunsOutByItself() throws Exception {
    expiredGrant();
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
    assertThat(mine(helper)).doesNotContain(shop.id().toString());
    // Hết giờ rồi thì mở lần mới được.
    open(UUID.randomUUID(), 1);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(200);
  }

  @Test
  void suspensionOrLeavingThePartnerClosesTheDoor() throws Exception {
    open(UUID.randomUUID(), 4);
    suspend(partner, true);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
    suspend(partner, false);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(200);
    suspend(shop.id(), true);
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
    suspend(shop.id(), false);
    inTenant(partner, () -> jdbc.sql("update membership set status = 'DISABLED'").update());
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
  }

  @Test
  void otherPartnersAndOtherShopsGainNothing() throws Exception {
    open(UUID.randomUUID(), 4);
    var rival = openPartner(UUID.randomUUID());
    assertThat(status(get("/api/v1/stores"), rival, null)).isEqualTo(403);
    var granted = shop;
    shop = openShop();
    assertThat(status(get("/api/v1/stores"), helper, null)).isEqualTo(403);
    belongTo(partner);
    assertThat(status(get("/api/v1/stores"), helper, null)).as("chưa cho phép").isEqualTo(403);
    assertThat(granted.id()).isNotEqualTo(shop.id());
  }

  @Test
  void onlyAnOwnerOfAShopWithAPartnerMayOpenIt() throws Exception {
    var manager = member("MANAGER", shop.store1());
    var body = "{\"hours\": 4}";
    assertThat(status(put(ACCESS + "/" + UUID.randomUUID()), manager, body)).isEqualTo(403);
    assertThat(status(get(ACCESS), manager, null)).isEqualTo(403);
    for (var hours : List.of("0", "25", "null")) {
      assertThat(
              status(
                  put(ACCESS + "/" + UUID.randomUUID()),
                  shop.owner(),
                  "{\"hours\": " + hours + "}"))
          .isEqualTo(400);
    }
    shop = openShop();
    assertThat(refusal(put(ACCESS + "/" + UUID.randomUUID()), shop.owner(), body))
        .isEqualTo("409 NO_PARTNER");
  }

  @Test
  void sendingTwiceOpensOnceAndNeverExtends() throws Exception {
    var grant = UUID.randomUUID();
    open(grant, 1);
    var until = JsonPath.<String>read(read(ACCESS, shop.owner()), "$.grants[0].expiresAt");
    open(grant, 24);
    assertThat(JsonPath.<String>read(read(ACCESS, shop.owner()), "$.grants[0].expiresAt"))
        .isEqualTo(until);
    assertThat(refusal(put(ACCESS + "/" + UUID.randomUUID()), shop.owner(), "{\"hours\": 1}"))
        .isEqualTo("409 SUPPORT_OPEN");
    assertThat(audit("SUPPORT_OPENED")).isEqualTo(1);
  }

  @Test
  void twoOwnersAtOnceOpenOne() throws Exception {
    var body = "{\"hours\": 1}";
    var both =
        overlap(
            "tenant",
            shop.id(),
            () -> status(put(ACCESS + "/" + UUID.randomUUID()), shop.owner(), body),
            () -> status(put(ACCESS + "/" + UUID.randomUUID()), shop.owner(), body));
    assertThat(both).containsExactlyInAnyOrder(204, 409);
  }

  @Test
  void theOwnerSeesWhoLookedAtWhat() throws Exception {
    open(UUID.randomUUID(), 4);
    for (int i = 0; i < 3; i++) {
      read("/api/v1/stores", helper);
      read(inStore("/menu"), helper);
    }
    var seen = read(ACCESS, shop.owner());
    assertThat(JsonPath.<Boolean>read(seen, "$.grants[0].open")).isTrue();
    assertThat(JsonPath.<List<String>>read(seen, "$.grants[0].visits[*].section"))
        .containsExactly("STORES", "MENU");
    assertThat(JsonPath.<String>read(seen, "$.grants[0].visits[0].email"))
        .isEqualTo(helper + "@x.vn");
    assertThat(audit("SUPPORT_VIEWED")).as("mỗi phần một dòng").isEqualTo(2);
  }

  @Test
  void aPasswordAloneIsNotEnough() throws Exception {
    open(UUID.randomUUID(), 4);
    var weak =
        mvc.perform(
                get("/api/v1/stores")
                    .header("X-Tenant-ID", shop.id())
                    .with(passwordOnly(helper, helper + "@x.vn")))
            .andReturn()
            .getResponse();
    assertThat(weak.getContentAsString()).contains("SECOND_FACTOR_REQUIRED");
  }

  @Test
  void someoneWhoAlsoWorksHereKeepsTheirOwnRole() throws Exception {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("insert into membership (tenant_id, user_id, email, role) values (?, ?, ?, ?)")
                .params(shop.id(), helper, helper + "@x.vn", "OWNER")
                .update());
    open(UUID.randomUUID(), 4);
    assertThat(status(get("/api/v1/members"), helper, null)).isEqualTo(200);
    assertThat(JsonPath.<List<Object>>read(mine(helper), "$[?(@.id == '" + shop.id() + "')]"))
        .hasSize(1);
  }

  @Test
  void theDatabaseShowsThePartnerOnlyItsOwnGrants() throws Exception {
    open(UUID.randomUUID(), 4);
    read("/api/v1/stores", helper);
    var rival = UUID.randomUUID();
    openPartner(rival);
    assertThat(inTenant(partner, () -> count("support_grant"))).isEqualTo(1);
    assertThat(inTenant(partner, () -> count("support_view"))).isZero();
    assertThat(inTenant(rival, () -> count("support_grant"))).isZero();
    assertThat(
            inTenant(
                partner,
                () ->
                    jdbc.sql("update support_grant set ended_at = null, ended_by = null").update()))
        .isZero();
  }

  // --- thao tác dùng chung ---

  private void open(UUID id, int hours) throws Exception {
    ok(put(ACCESS + "/" + id), shop.owner(), "{\"hours\": " + hours + "}");
  }

  private void expiredGrant() {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    insert into support_grant
                      (tenant_id, id, partner_id, granted_by, granted_at, expires_at)
                    values (?, ?, ?, ?, now() - interval '2 hours', now() - interval '1 second')\
                    """)
                .params(shop.id(), UUID.randomUUID(), partner, shop.owner())
                .update());
  }

  private UUID openPartner(UUID id) {
    var person = UUID.randomUUID();
    inTenant(
        id,
        () -> {
          jdbc.sql("insert into tenant (id, name, tax_code, kind) values (?, 'ĐL', ?, 'PARTNER')")
              .params(id, randomTaxCode())
              .update();
          return jdbc.sql(
                  "insert into membership (tenant_id, user_id, email, role) values (?, ?, ?, ?)")
              .params(id, person, person + "@x.vn", "OWNER")
              .update();
        });
    return person;
  }

  private void belongTo(UUID partnerId) {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql("update tenant set partner_id = ?, partner_name = 'ĐL' where id = ?")
                .params(partnerId, shop.id())
                .update());
  }

  private void suspend(UUID tenant, boolean suspended) {
    inTenant(
        tenant,
        () ->
            jdbc.sql("update tenant set status = ? where id = ?")
                .params(suspended ? "SUSPENDED" : "ACTIVE", tenant)
                .update());
  }

  private long audit(String action) {
    return inTenant(shop.id(), () -> count("audit_log where action = '" + action + "'"));
  }

  private String mine(UUID person) throws Exception {
    return mvc.perform(get("/api/v1/me/tenants").with(login(person, person + "@x.vn")))
        .andReturn()
        .getResponse()
        .getContentAsString();
  }

  private org.springframework.mock.web.MockHttpServletResponse asPartner(
      org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request)
      throws Exception {
    return mvc.perform(
            request
                .header("X-Tenant-ID", partner)
                .contentType(MediaType.APPLICATION_JSON)
                .with(login(helper, helper + "@x.vn")))
        .andReturn()
        .getResponse();
  }
}

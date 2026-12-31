package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.omnistock.PostgresIT;

/** AC8 của docs/specs/TEN-1: chủ cửa hàng và người vận hành phải qua hai lớp. */
class SecondFactorIT extends PostgresIT {
  private static final String REQUIRED = "SECOND_FACTOR_REQUIRED";

  private final UUID shop = UUID.randomUUID();
  private final UUID owner = UUID.randomUUID();
  private final UUID staff = UUID.randomUUID();

  @Test
  void ownerNeedsTheSecondFactorAndTheInvitationSurvivesTheRefusal() throws Exception {
    var code = openShop();
    assertRefused(accept(code, passwordOnly(owner, email(owner))));
    assertThat(accept(code, login(owner, email(owner))).getStatus()).isEqualTo(200);

    assertRefused(inShop(get("/api/v1/stores"), passwordOnly(owner, email(owner))));
    assertRefused(inShop(get("/api/v1/members"), passwordOnly(owner, email(owner))));
    assertRefused(
        inShop(
            get("/api/v1/audit-entries?from=2026-01-01&to=2026-01-02"),
            passwordOnly(owner, email(owner))));
    assertThat(inShop(get("/api/v1/stores"), login(owner, email(owner))).getStatus())
        .isEqualTo(200);
    // Chưa vào cửa hàng nào thì vẫn xem được tên các cửa hàng của mình, để web biết phải dẫn đi
    // đâu.
    var mine = send(get("/api/v1/me/tenants"), passwordOnly(owner, email(owner)));
    assertThat(mine.getStatus()).isEqualTo(200);
  }

  @Test
  void staffWorkWithAPasswordUntilTheyBecomeOwner() throws Exception {
    openShopWithCashier();
    var byPassword = passwordOnly(staff, email(staff));
    assertThat(inShop(get("/api/v1/stores"), byPassword).getStatus()).isEqualTo(200);

    var promoted =
        inShop(
            json(
                put("/api/v1/members/" + staff + "/access"),
                "{\"role\":\"OWNER\",\"storeIds\":[]}"),
            login(owner, email(owner)));
    assertThat(promoted.getStatus()).isEqualTo(204);
    assertRefused(inShop(get("/api/v1/stores"), byPassword));
  }

  @Test
  void operatorNeedsTheSecondFactorHoweverThePathIsWritten() throws Exception {
    // Người vận hành đồng thời là thu ngân: chọn cửa hàng của mình cũng không né được.
    openShopWithCashier();
    var newShop = UUID.randomUUID();
    var byPassword = operator("acr", "1");
    assertRefused(register("/api/v1/platform/tenants/", newShop, byPassword));
    assertRefused(register("/api/v1/%70latform/tenants/", newShop, byPassword));
    // 201 chứ không phải 200: hai lần bị từ chối ở trên không để lại gì.
    var strong = operator("amr", List.of("otp"));
    assertThat(register("/api/v1/platform/tenants/", newShop, strong).getStatus()).isEqualTo(201);
  }

  @Test
  void otherAuthenticationMethodsDoNotCount() throws Exception {
    for (var claim : List.of("0", "1", "3", "otp", "")) {
      assertRefused(
          register("/api/v1/platform/tenants/", UUID.randomUUID(), operator("acr", claim)));
    }
    assertRefused(
        register("/api/v1/platform/tenants/", UUID.randomUUID(), operator("amr", List.of("pwd"))));
  }

  private String openShop() throws Exception {
    return code(register("/api/v1/platform/tenants/", shop, operator()));
  }

  private void openShopWithCashier() throws Exception {
    accept(openShop(), login(owner, email(owner)));
    var stores = inShop(get("/api/v1/stores"), login(owner, email(owner))).getContentAsString();
    var store = JsonPath.<String>read(stores, "$[0].id");
    var invitation =
        inShop(
            json(
                post("/api/v1/invitations"),
                "{\"email\":\"%s\",\"role\":\"CASHIER\",\"storeIds\":[\"%s\"]}"
                    .formatted(email(staff), store)),
            login(owner, email(owner)));
    var joined = accept(code(invitation), passwordOnly(staff, email(staff)));
    assertThat(joined.getStatus()).isEqualTo(200);
  }

  private MockHttpServletResponse register(String path, UUID id, RequestPostProcessor who)
      throws Exception {
    var body =
        "{\"name\":\"Quán\",\"taxCode\":\"%s\",\"ownerEmail\":\"%s\",\"storeName\":\"CN1\"}"
            .formatted(randomTaxCode(), email(owner));
    return send(json(put(URI.create(path + id)), body).header("X-Tenant-ID", shop), who);
  }

  private MockHttpServletResponse accept(String code, RequestPostProcessor who) throws Exception {
    return send(json(post("/api/v1/invitations/accept"), "{\"code\":\"" + code + "\"}"), who);
  }

  private MockHttpServletResponse inShop(MockHttpServletRequestBuilder r, RequestPostProcessor who)
      throws Exception {
    return send(r.header("X-Tenant-ID", shop), who);
  }

  private MockHttpServletResponse send(MockHttpServletRequestBuilder r, RequestPostProcessor who)
      throws Exception {
    return mvc.perform(r.with(who)).andReturn().getResponse();
  }

  private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder r, String body) {
    return r.contentType(MediaType.APPLICATION_JSON).content(body);
  }

  private RequestPostProcessor operator(String claim, Object value) {
    return SecurityMockMvcRequestPostProcessors.jwt()
        .jwt(t -> t.subject(staff.toString()).claim(claim, value))
        .authorities(new SimpleGrantedAuthority("ROLE_PLATFORM_OPERATOR"));
  }

  private static void assertRefused(MockHttpServletResponse response) throws Exception {
    assertThat(response.getStatus()).isEqualTo(403);
    assertThat(JsonPath.<String>read(response.getContentAsString(), "$.code")).isEqualTo(REQUIRED);
  }

  private static String email(UUID person) {
    return person + "@x.vn";
  }

  private static String code(MockHttpServletResponse response) throws Exception {
    return JsonPath.read(response.getContentAsString(), "$.code");
  }
}

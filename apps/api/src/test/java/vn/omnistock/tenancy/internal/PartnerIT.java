package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/PAR-1. */
class PartnerIT extends ShopIT {
  private static final String LIST = "/api/v1/partner/shops";
  private static final String SHOPS = LIST + "/";

  private record Partner(UUID id, UUID person) {}

  @Test
  void theOperatorOpensAPartnerWhosePeopleNeedTwoFactors() throws Exception {
    var id = UUID.randomUUID();
    var person = UUID.randomUUID();
    var body = partnerJson(randomTaxCode(), person);
    var first = platform(put("/api/v1/platform/partners/" + id), body);
    var second = platform(put("/api/v1/platform/partners/" + id), body);
    assertThat(List.of(first.getStatus(), second.getStatus())).containsExactly(201, 200);
    assertThat(accept(person, code(first))).isEqualTo(404);
    assertThat(accept(person, code(second))).isEqualTo(200);

    assertThat(as(new Partner(id, person), get(LIST), null).getStatus()).isEqualTo(200);
    var weak = send(get(LIST).header("X-Tenant-ID", id), passwordOnly(person, email(person)), null);
    assertThat(weak.getContentAsString()).contains("SECOND_FACTOR_REQUIRED");
    var mine = text(send(get("/api/v1/me/tenants"), login(person, email(person)), null));
    assertThat(JsonPath.<String>read(mine, "$[0].kind")).isEqualTo("PARTNER");
    // Người thường không tự tạo được đại lý.
    var self = put("/api/v1/platform/partners/" + UUID.randomUUID());
    assertThat(send(self, login(person, email(person)), body).getStatus()).isEqualTo(403);
  }

  @Test
  void aShopOpenedByAPartnerBelongsToItsOwnerAndNamesThePartner() throws Exception {
    var partner = partner();
    var id = UUID.randomUUID();
    var owner = UUID.randomUUID();
    var body = shopJson(randomTaxCode(), owner);
    var lost = as(partner, put(SHOPS + id), body);
    var again = as(partner, put(SHOPS + id), body);
    assertThat(List.of(lost.getStatus(), again.getStatus())).containsExactly(201, 200);
    assertThat(accept(owner, code(lost))).isEqualTo(404);
    assertThat(accept(owner, code(again))).isEqualTo(200);

    var mine = text(send(get("/api/v1/me/tenants"), login(owner, email(owner)), null));
    assertThat(JsonPath.<String>read(mine, "$[0].partnerName")).isEqualTo("Đại lý");
    assertThat(JsonPath.<String>read(mine, "$[0].kind")).isEqualTo("SHOP");
    // Đã có chủ thì cả đại lý lẫn người vận hành đều không mời thêm chủ được.
    var invite = "{\"ownerEmail\": \"%s\"}".formatted(email(partner.person()));
    assertThat(why(as(partner, put(SHOPS + id + "/owner-invitation"), invite)))
        .isEqualTo("409 TENANT_HAS_OWNER");
    assertThat(why(as(partner, put(SHOPS + id), body))).isEqualTo("409 TENANT_HAS_OWNER");
    assertThat(why(platform(put(ownerInvitation(id)), invite))).isEqualTo("409 TENANT_HAS_OWNER");

    var log =
        inTenant(
            id,
            () ->
                jdbc.sql(
                        """
                        select payload ->> 'partner' from audit_log
                        where action = 'TENANT_REGISTERED' and actor_id = ?\
                        """)
                    .param(partner.person())
                    .query(String.class)
                    .list());
    assertThat(log).containsExactly(partner.id().toString());
  }

  @Test
  void anExpiredOwnerInvitationIsReplaced() throws Exception {
    var partner = partner();
    var id = UUID.randomUUID();
    var typo = UUID.randomUUID();
    var owner = UUID.randomUUID();
    var first = as(partner, put(SHOPS + id), shopJson(randomTaxCode(), typo));
    // Sửa email sai: lời mời cũ phải chết dù gửi tới người khác.
    var body = "{\"ownerEmail\": \"%s\"}".formatted(email(owner));
    var second = as(partner, put(SHOPS + id + "/owner-invitation"), body);
    assertThat(second.getStatus()).isEqualTo(200);
    assertThat(accept(typo, code(first))).isEqualTo(404);
    var third = platform(put(ownerInvitation(id)), body);
    assertThat(accept(owner, code(second))).isEqualTo(404);
    assertThat(accept(owner, code(third))).isEqualTo(200);
  }

  @Test
  void partnersCannotTouchEachOthersShops() throws Exception {
    var mine = partner();
    var rival = partner();
    var id = UUID.randomUUID();
    var tax = randomTaxCode();
    var owner = UUID.randomUUID();
    var code = code(as(mine, put(SHOPS + id), shopJson(tax, owner)));
    var steal = "{\"ownerEmail\": \"%s\"}".formatted(email(rival.person()));

    assertThat(text(as(rival, get(LIST), null))).isEqualTo("[]");
    assertThat(why(as(rival, put(SHOPS + id + "/owner-invitation"), steal)))
        .isEqualTo("404 NOT_FOUND");
    assertThat(why(as(rival, put(SHOPS + id), shopJson(tax, rival.person()))))
        .isEqualTo("409 TENANT_ID_TAKEN");
    assertThat(why(as(rival, put(SHOPS + UUID.randomUUID()), shopJson(tax, rival.person()))))
        .isEqualTo("409 TAX_CODE_TAKEN");
    // Quán mở trực tiếp cũng vậy, và chính đại lý cũng không bị biến thành quán.
    for (var target : List.of(shop.id(), rival.id(), mine.id())) {
      assertThat(as(rival, put(SHOPS + target + "/owner-invitation"), steal).getStatus())
          .isEqualTo(404);
      assertThat(why(as(rival, put(SHOPS + target), shopJson(randomTaxCode(), rival.person()))))
          .isEqualTo("409 TENANT_ID_TAKEN");
    }
    assertThat(accept(owner, code)).as("lời mời đúng vẫn còn dùng được").isEqualTo(200);
  }

  @Test
  void partnersAndShopsNeverReachEachOthersApi() throws Exception {
    var partner = partner();
    openByPartner(partner);
    for (var path :
        List.of(
            "stores",
            "menu",
            "stores/" + shop.store1() + "/orders",
            "stores/" + shop.store1() + "/floor",
            "members",
            "suppliers")) {
      var asShop =
          send(
              get("/api/v1/" + path).header("X-Tenant-ID", shop.id()),
              login(partner.person(), email(partner.person())),
              null);
      assertThat(asShop.getStatus()).as(path).isEqualTo(403);
      if (!path.equals("members")) {
        assertThat(as(partner, get("/api/v1/" + path), null).getStatus()).as(path).isEqualTo(403);
      }
    }
    var store = put("/api/v1/stores/" + UUID.randomUUID());
    assertThat(as(partner, store, "{\"name\": \"Lén\"}").getStatus()).isEqualTo(403);
    assertThat(as(partner, get("/api/v1/members"), null).getStatus()).isEqualTo(200);

    for (var path : List.of("/api/v1/partner/shops", "/api/v1/%70artner/shops")) {
      var asOwner =
          send(
              get(URI.create(path)).header("X-Tenant-ID", shop.id()),
              login(shop.owner(), email(shop.owner())),
              null);
      assertThat(asOwner.getStatus()).as(path).isEqualTo(403);
    }
    // Viết đường dẫn kiểu khác cũng không đưa đại lý vào API của quán.
    assertThat(as(partner, get(URI.create("/api/v1/%73tores")), null).getStatus()).isEqualTo(403);
  }

  @Test
  void milestonesFollowTheShopAndKeepTheFirstDate() throws Exception {
    var partner = partner();
    openByPartner(partner);
    assertThat(steps(partner)).containsExactly(true, false, false, false);
    var item = addItem("Phở", 50_000);
    assertThat(steps(partner)).containsExactly(true, true, false, false);
    var shift = openShift();
    assertThat(steps(partner)).containsExactly(true, true, true, false);
    sell(item);
    assertThat(steps(partner)).containsExactly(true, true, true, true);

    // Giả như những mốc đó đã có từ hôm qua.
    inTenant(
        shop.id(),
        () -> jdbc.sql("update tenant_milestone set last_on = current_date - 9").update());
    var before = first(partner);
    sell(item);
    sell(item);
    assertThat(first(partner)).isEqualTo(before);
    var shown = text(as(partner, get(LIST), null));
    assertThat(
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql(
                            """
                            select last_on = (now() at time zone 'Asia/Ho_Chi_Minh')::date
                            from tenant_milestone where step = 'SOLD'\
                            """)
                        .query(Boolean.class)
                        .single()))
        .isTrue();
    assertThat(shift).isNotNull();
    // Không có gì nói lên quán bán được bao nhiêu.
    assertThat(JsonPath.<Map<String, Object>>read(shown, "$[0]").keySet())
        .containsExactlyInAnyOrder(
            "id",
            "name",
            "suspended",
            "openedAt",
            "ownerJoinedAt",
            "menuAddedAt",
            "shiftOpenedAt",
            "firstSoldAt",
            "lastSoldOn",
            "supportUntil",
            "contact", // chủ quán tự ghi để đại lý gọi (TEN-13)
            "trade",
            "tablesAddedAt",
            "staffJoinedAt",
            "followUpOn"); // của chính đại lý (PAR-4)
  }

  @Test
  void twoFirstOrdersAtOnceLeaveOneMilestone() throws Exception {
    var partner = partner();
    openByPartner(partner);
    var item = addItem("Phở", 50_000);
    openShift();
    var one = paidTakeaway(item);
    var two = paidTakeaway(item);
    var both =
        overlap(
            "tenant", // khóa ngoại của mốc phải chờ dòng này, nên hai đơn chắc chắn chồng nhau
            shop.id(),
            () -> status(handOver(one), shop.owner(), null),
            () -> status(handOver(two), shop.owner(), null));
    assertThat(both).allMatch(s -> s >= 200 && s < 300);
    assertThat(inTenant(shop.id(), () -> count("tenant_milestone where step = 'SOLD'")))
        .isEqualTo(1);
  }

  @Test
  void theDatabaseLetsAPartnerReadTheListAndNothingElse() throws Exception {
    var partner = partner();
    openByPartner(partner);
    addItem("Phở", 50_000);
    inTenant(
        partner.id(),
        () -> {
          assertThat(count("tenant")).as("chính đại lý và một quán").isEqualTo(2);
          assertThat(count("tenant_milestone where tenant_id = '" + shop.id() + "'")).isEqualTo(2);
          for (var table : List.of("store", "menu_item", "sales_order", "cash_shift")) {
            assertThat(count(table)).as(table).isZero();
          }
          for (var table : List.of("membership", "invitation", "audit_log")) {
            assertThat(count(table + " where tenant_id = '" + shop.id() + "'")).as(table).isZero();
          }
          assertThat(
                  jdbc.sql("update tenant set name = 'X' where id = ?").param(shop.id()).update())
              .isZero();
          assertThat(
                  jdbc.sql("update tenant_milestone set last_on = current_date where tenant_id = ?")
                      .param(shop.id())
                      .update())
              .isZero();
          return null;
        });
    // Quán không bao giờ làm "đại lý" của quán khác được, kể cả khi code sai.
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql("update tenant set partner_id = ?, partner_name = 'X' where id = ?")
                        .params(shop.id(), shop.id())
                        .update()))
        .rootCause()
        .hasMessageContaining("tenant_partner");
  }

  @Test
  void tooManyShopsWithoutAnOwnerStopsNewOnes() throws Exception {
    var partner = partner();
    var last = UUID.randomUUID();
    var tax = randomTaxCode();
    var owner = UUID.randomUUID();
    for (int i = 1; i < PartnerShops.MAX_WAITING; i++) {
      as(partner, put(SHOPS + UUID.randomUUID()), shopJson(randomTaxCode(), UUID.randomUUID()));
    }
    assertThat(as(partner, put(SHOPS + last), shopJson(tax, owner)).getStatus()).isEqualTo(201);
    var more = shopJson(randomTaxCode(), UUID.randomUUID());
    assertThat(why(as(partner, put(SHOPS + UUID.randomUUID()), more)))
        .isEqualTo("409 TOO_MANY_WAITING");
    // Gửi lại quán đã mở thì không bị chặn; có người nhận quán là mở tiếp được.
    var resent = as(partner, put(SHOPS + last), shopJson(tax, owner));
    assertThat(resent.getStatus()).isEqualTo(200);
    assertThat(accept(owner, code(resent))).isEqualTo(200);
    assertThat(as(partner, put(SHOPS + UUID.randomUUID()), more).getStatus()).isEqualTo(201);
  }

  @Test
  void aSuspendedPartnerIsLockedOutButItsShopsKeepSelling() throws Exception {
    var partner = partner();
    openByPartner(partner);
    var body = "{\"suspended\": true, \"reason\": \"Hết hợp đồng\"}";
    platform(put("/api/v1/platform/tenants/" + partner.id() + "/suspension"), body);
    assertThat(as(partner, get(LIST), null).getContentAsString()).contains("TENANT_SUSPENDED");
    assertThat(status(get("/api/v1/stores"), shop.owner(), null)).isEqualTo(200);
  }

  @Test
  void someoneWhoLeavesThePartnerLosesAccessAtOnce() throws Exception {
    var partner = partner();
    var colleague = UUID.randomUUID();
    var invited =
        as(
            partner,
            post("/api/v1/invitations"),
            "{\"email\": \"%s\", \"role\": \"OWNER\", \"storeIds\": []}"
                .formatted(email(colleague)));
    assertThat(accept(colleague, code(invited))).isEqualTo(200);
    var second = new Partner(partner.id(), colleague);
    assertThat(as(second, get(LIST), null).getStatus()).isEqualTo(200);
    as(partner, post("/api/v1/members/" + colleague + "/disable"), null);
    assertThat(as(second, get(LIST), null).getStatus()).isEqualTo(403);
  }

  /** TEN-13 AC9. */
  @Test
  void thePartnerSeesWhomToCallButOnlyTheOwnerChangesIt() throws Exception {
    var mine = partner();
    var rival = partner();
    var id = UUID.randomUUID();
    var owner = UUID.randomUUID();
    var contact = "{\"person\": \"Bà Lan\", \"phone\": \"0905555666\"}";
    var body =
        shopJson(randomTaxCode(), owner)
            .strip()
            .replaceFirst("}$", ", \"contact\": " + contact + "}");
    var opened = as(mine, put(SHOPS + id), body);
    assertThat(accept(owner, code(opened))).isEqualTo(200);
    assertThat(JsonPath.<String>read(text(as(mine, get(LIST), null)), "$[0].contact.phone"))
        .isEqualTo("0905555666");
    assertThat(text(as(rival, get(LIST), null))).isEqualTo("[]");

    // Gửi lại yêu cầu mở quán không ghi đè, và đại lý không vào được đường của quán.
    as(mine, put(SHOPS + id), body.replace("Bà Lan", "Người khác"));
    var asShop =
        send(
            put("/api/v1/contact").header("X-Tenant-ID", id),
            login(mine.person(), email(mine.person())),
            contact);
    assertThat(asShop.getStatus()).isEqualTo(403);
    assertThat(JsonPath.<String>read(text(as(mine, get(LIST), null)), "$[0].contact.person"))
        .isEqualTo("Bà Lan");

    // Đại lý có người liên hệ của chính mình.
    assertThat(as(mine, put("/api/v1/contact"), contact).getStatus()).isEqualTo(200);
    assertThat(text(as(mine, get("/api/v1/contact"), null))).contains("Bà Lan");
  }

  @Test
  void oneBusinessMayBeBothPartnerAndShop() throws Exception {
    var tax = randomTaxCode();
    var partner =
        platform(
            put("/api/v1/platform/partners/" + UUID.randomUUID()),
            partnerJson(tax, UUID.randomUUID()));
    var own =
        platform(
            put("/api/v1/platform/tenants/" + UUID.randomUUID()), shopJson(tax, UUID.randomUUID()));
    var twin =
        platform(
            put("/api/v1/platform/partners/" + UUID.randomUUID()),
            partnerJson(tax, UUID.randomUUID()));
    assertThat(List.of(partner.getStatus(), own.getStatus())).containsOnly(201);
    assertThat(why(twin)).isEqualTo("409 TAX_CODE_TAKEN");
  }

  @Test
  void theListCostsTheSameForManyShops() throws Exception {
    var partner = partner();
    openByPartner(partner);
    long one = statementsFor(() -> as(partner, get(LIST), null));
    for (int i = 0; i < 5; i++) {
      as(partner, put(SHOPS + UUID.randomUUID()), shopJson(randomTaxCode(), UUID.randomUUID()));
    }
    assertThat(statementsFor(() -> as(partner, get(LIST), null))).isEqualTo(one);
    assertThat(JsonPath.<List<?>>read(text(as(partner, get(LIST), null)), "$")).hasSize(6);
    assertThat(JsonPath.<List<?>>read(text(as(partner, get(LIST).param("q", "%"), null)), "$"))
        .isEmpty();
  }

  // --- thao tác dùng chung ---

  private Partner partner() throws Exception {
    var id = UUID.randomUUID();
    var person = UUID.randomUUID();
    var opened =
        platform(put("/api/v1/platform/partners/" + id), partnerJson(randomTaxCode(), person));
    assertThat(accept(person, code(opened))).isEqualTo(200);
    return new Partner(id, person);
  }

  /** Từ đây {@code shop} là quán do đại lý mở, chủ quán đã nhận. */
  private void openByPartner(Partner partner) throws Exception {
    var id = UUID.randomUUID();
    var owner = UUID.randomUUID();
    var opened = as(partner, put(SHOPS + id), shopJson(randomTaxCode(), owner));
    assertThat(accept(owner, code(opened))).isEqualTo(200);
    var store = UUID.randomUUID();
    shop = new Shop(id, owner, store, store);
    ok(put("/api/v1/stores/" + store), owner, "{\"name\": \"CN1\"}");
  }

  private List<Boolean> steps(Partner partner) throws Exception {
    return first(partner).stream().map(Objects::nonNull).toList();
  }

  private List<@Nullable String> first(Partner partner) throws Exception {
    var json = text(as(partner, get(LIST), null));
    var dates = new ArrayList<@Nullable String>();
    for (var step : List.of("ownerJoinedAt", "menuAddedAt", "shiftOpenedAt", "firstSoldAt")) {
      dates.add(JsonPath.<@Nullable String>read(json, "$[0]." + step));
    }
    return dates;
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

  private void sell(UUID item) throws Exception {
    ok(handOver(paidTakeaway(item)), shop.owner(), null);
  }

  private UUID paidTakeaway(UUID item) throws Exception {
    var order = UUID.randomUUID();
    ok(
        put(inStore("/takeaways/" + order)),
        shop.owner(),
        "{\"lines\": [{\"itemId\": \"%s\", \"quantity\": 1, \"optionIds\": []}]}".formatted(item));
    ok(
        put(inStore("/orders/" + order + "/payments/" + UUID.randomUUID())),
        shop.owner(),
        "{\"amount\": 50000, \"tendered\": 50000}");
    return order;
  }

  private MockHttpServletRequestBuilder handOver(UUID order) {
    return put(inStore("/takeaways/" + order + "/handed-over"));
  }

  private int accept(UUID person, String code) throws Exception {
    return send(
            post("/api/v1/invitations/accept"),
            login(person, email(person)),
            "{\"code\": \"" + code + "\"}")
        .getStatus();
  }

  private MockHttpServletResponse as(
      Partner partner, MockHttpServletRequestBuilder request, @Nullable String json)
      throws Exception {
    return send(
        request.header("X-Tenant-ID", partner.id()),
        login(partner.person(), email(partner.person())),
        json);
  }

  private MockHttpServletResponse platform(MockHttpServletRequestBuilder request, String json)
      throws Exception {
    return send(request, operator(), json);
  }

  private MockHttpServletResponse send(
      MockHttpServletRequestBuilder request, RequestPostProcessor who, @Nullable String json)
      throws Exception {
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request.with(who)).andReturn().getResponse();
  }

  private static String why(MockHttpServletResponse response) throws Exception {
    return response.getStatus() + " " + JsonPath.<String>read(text(response), "$.code");
  }

  private static String text(MockHttpServletResponse response) throws Exception {
    return response.getContentAsString(StandardCharsets.UTF_8);
  }

  private static String code(MockHttpServletResponse response) throws Exception {
    return JsonPath.read(text(response), "$.code");
  }

  private static String ownerInvitation(UUID shop) {
    return "/api/v1/platform/tenants/" + shop + "/owner-invitation";
  }

  private static String email(UUID person) {
    return person + "@x.vn";
  }

  private static String partnerJson(String tax, UUID person) {
    return "{\"name\": \"Đại lý\", \"taxCode\": \"%s\", \"ownerEmail\": \"%s\"}"
        .formatted(tax, email(person));
  }

  private static String shopJson(String tax, UUID owner) {
    return """
    {"name": "Quán của đại lý", "taxCode": "%s", "ownerEmail": "%s", "storeName": "CN"}\
    """
        .formatted(tax, email(owner));
  }
}

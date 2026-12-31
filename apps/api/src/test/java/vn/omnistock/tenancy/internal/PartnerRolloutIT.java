package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/PAR-4. */
class PartnerRolloutIT extends ShopIT {
  private static final String API = "/api/v1/partner";
  private static final String CONTENT =
      """
      {"groups": [
         {"name": "Cà phê", "dishes": [{"name": "Cà phê sữa đá", "price": 25000},
                                        {"name": "Bạc xỉu", "price": 29000}]},
         {"name": "Đồ uống", "dishes": [{"name": "Nước suối", "price": 10000, "unit": "chai"}]}],
       "areas": [{"name": "Trong nhà", "called": "Bàn", "count": 3},
                 {"name": "Sân", "called": "bàn", "count": 2},
                 {"name": "Lầu", "called": "Phòng", "count": 1}],
       "levels": [{"name": "SERVE_FIRST", "value": 1}]}\
      """;

  private record Partner(UUID id, UUID person) {}

  private Partner partner = new Partner(new UUID(0, 0), new UUID(0, 0));

  @BeforeEach
  void openPartner() throws Exception {
    partner = newPartner();
  }

  @Test
  void aShopOpenedFromATemplateIsReadyForItsOwner() throws Exception {
    var template = saved("Quán cà phê", "CAFE", CONTENT);
    var owner = UUID.randomUUID();
    var id = UUID.randomUUID();
    var tax = randomTaxCode();
    var first = open(partner, id, tax, owner, template);
    assertThat(first.getStatus()).isEqualTo(201);
    // Gửi lại, kể cả sau khi mẫu đổi rồi ngừng dùng, không ghi thêm gì.
    ok(putTemplate(template, "Quán cà phê", "CAFE", CONTENT.replace("Bạc xỉu", "Khác"), true, 0));
    ok(putTemplate(template, "Quán cà phê", "CAFE", CONTENT.replace("Bạc xỉu", "Khác"), false, 1));
    var again = open(partner, id, tax, owner, template);
    assertThat(again.getStatus()).isEqualTo(200);
    assertThat(accept(owner, code(again))).isEqualTo(200);

    var menu = asOwner(id, owner, "/menu");
    assertThat(JsonPath.<List<String>>read(menu, "$.categories[*].name"))
        .containsExactly("Cà phê", "Đồ uống");
    assertThat(JsonPath.<List<String>>read(menu, "$.items[*].name"))
        .containsExactlyInAnyOrder("Cà phê sữa đá", "Bạc xỉu", "Nước suối");
    assertThat(JsonPath.<List<Integer>>read(menu, "$.items[?(@.name=='Bạc xỉu')].price"))
        .containsExactly(29_000);
    assertThat(JsonPath.<List<String>>read(menu, "$.items[?(@.goods)].goods.unit"))
        .containsExactly("chai");
    var store = JsonPath.<String>read(asOwner(id, owner, "/stores"), "$[0].id");
    var tables = asOwner(id, owner, "/stores/" + store + "/tables");
    assertThat(JsonPath.<List<String>>read(tables, "$[*].name"))
        .containsExactlyInAnyOrder("Bàn 1", "Bàn 2", "Bàn 3", "bàn 4", "bàn 5", "Phòng 1");
    assertThat(asOwner(id, owner, "/stores/" + store + "/drawers")).contains("Quầy");
    var levels = asOwner(id, owner, "/settings");
    assertThat(JsonPath.<List<Integer>>read(levels, "$[?(@.name=='SERVE_FIRST')].shop"))
        .containsExactly(1);
    assertThat(asOwner(id, owner, "/stores/" + store + "/stock")).contains("Nước suối");

    inTenant(
        id,
        () -> {
          assertThat(count("menu_price_change where changed_by = '" + partner.person() + "'"))
              .as("lịch sử giá ghi người của đại lý")
              .isEqualTo(3);
          assertThat(
                  count(
                      "audit_log where action = 'TENANT_REGISTERED' and payload ->> 'template' = '"
                          + template
                          + "'"))
              .isEqualTo(1);
          return null;
        });
  }

  @Test
  void linesWithAUnitAreServicesInAServiceShop() throws Exception {
    var content =
        """
        {"groups": [{"name": "Tóc", "dishes": [{"name": "Cắt tóc", "price": 80000, "unit": "lần"}]}],
         "areas": [], "levels": []}\
        """;
    var template = saved("Tiệm tóc", "SERVICES", content);
    var owner = UUID.randomUUID();
    var id = UUID.randomUUID();
    assertThat(accept(owner, code(open(partner, id, randomTaxCode(), owner, template))))
        .isEqualTo(200);
    assertThat(
            JsonPath.<List<Boolean>>read(asOwner(id, owner, "/menu"), "$.items[*].goods.service"))
        .containsExactly(true);
  }

  @Test
  void aTemplateThatCannotBeWrittenOpensNoShop() throws Exception {
    var broken = saved("Hỏng", "CAFE", CONTENT);
    // Mức này còn hợp lệ lúc lưu mẫu; giả như về sau giới hạn hẹp lại.
    inTenant(
        partner.id(),
        () ->
            jdbc.sql(
                    """
                    update shop_template set content =
                      jsonb_set(content, '{levels}', '[{"name": "SERVE_FIRST", "value": 9}]')
                    where id = ?\
                    """)
                .param(broken)
                .update());
    var id = UUID.randomUUID();
    var refused = open(partner, id, randomTaxCode(), UUID.randomUUID(), broken);
    assertThat(why(refused)).isEqualTo("409 SETTING_OUT_OF_RANGE");
    assertThat(inTenant(id, () -> count("tenant") + count("store") + count("menu_item"))).isZero();
    assertThat(text(as(partner, get(API + "/shops"), null))).isEqualTo("[]");
  }

  @Test
  void templatesStayInsideOnePartner() throws Exception {
    var template = saved("Quán cà phê", "CAFE", CONTENT);
    var rival = newPartner();
    assertThat(text(as(rival, get(API + "/templates"), null))).isEqualTo("[]");
    assertThat(why(open(rival, UUID.randomUUID(), randomTaxCode(), UUID.randomUUID(), template)))
        .isEqualTo("404 TEMPLATE_NOT_FOUND");
    // Khóa gồm cả đại lý, nên cùng mã ở đại lý khác là một mẫu khác, không đè lên nhau.
    as(rival, put(API + "/templates/" + template), json("Lén", "CAFE", CONTENT, true, null));
    assertThat(text(as(partner, get(API + "/templates"), null)))
        .contains("Quán cà phê")
        .doesNotContain("Lén");
    for (var path : List.of("/templates", "/shops/" + shop.id() + "/notes")) {
      assertThat(status(get(API + path), shop.owner(), null)).as(path).isEqualTo(403);
    }
  }

  @Test
  void aStoppedTemplateOpensNothingAndTheLaterEditIsRefused() throws Exception {
    var template = saved("Quán cà phê", "CAFE", CONTENT);
    ok(putTemplate(template, "Quán cà phê 2", "CAFE", CONTENT, false, 0));
    assertThat(why(putTemplate(template, "Bản cũ", "CAFE", CONTENT, true, 0)))
        .isEqualTo("409 EDIT_CONFLICT");
    // Gửi lại đúng nội dung đã lưu thì không đổi gì.
    var same = putTemplate(template, "Quán cà phê 2", "CAFE", CONTENT, false, 0);
    assertThat(JsonPath.<Integer>read(text(same), "$.version")).isEqualTo(1);
    assertThat(why(open(partner, UUID.randomUUID(), randomTaxCode(), UUID.randomUUID(), template)))
        .isEqualTo("404 TEMPLATE_NOT_FOUND");
    saved("Quán ăn", "EATERY", CONTENT);
    assertThat(why(putTemplate(UUID.randomUUID(), "quán ăn", "EATERY", CONTENT, true, null)))
        .isEqualTo("409 TEMPLATE_NAME_TAKEN");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "\"price\": 25000|\"price\": -1",
        "\"price\": 25000|\"price\": null",
        "\"count\": 3|\"count\": 0",
        "\"count\": 3|\"count\": 199", // cộng các khu là 202
        "\"SERVE_FIRST\"|\"KHONG_CO\"",
        "\"name\": \"Cà phê\"|\"name\": \" \"",
      })
  void aTemplateOutsideTheLimitsIsNotSaved(String change) throws Exception {
    var parts = change.split("\\|");
    var content = CONTENT.replace(parts[0], parts[1]);
    assertThat(putTemplate(UUID.randomUUID(), "Sai", "CAFE", content, true, null).getStatus())
        .isEqualTo(400);
    assertThat(text(as(partner, get(API + "/templates"), null))).isEqualTo("[]");
  }

  @Test
  void aLevelOutOfRangeIsRefusedWhenSaving() throws Exception {
    var content = CONTENT.replace("\"value\": 1", "\"value\": 7");
    assertThat(why(putTemplate(UUID.randomUUID(), "Sai", "CAFE", content, true, null)))
        .isEqualTo("409 SETTING_OUT_OF_RANGE");
  }

  @Test
  void tablesAndStaffAreMilestonesButTheOwnerIsNotStaff() throws Exception {
    var owner = UUID.randomUUID();
    var id = openedAndJoined(owner);
    assertThat(milestones()).containsExactly(null, null);
    var store = JsonPath.<String>read(asOwner(id, owner, "/stores"), "$[0].id");
    send(
        put("/api/v1/stores/" + store + "/tables/" + UUID.randomUUID()).header("X-Tenant-ID", id),
        login(owner, email(owner)),
        "{\"area\": \"Trệt\", \"name\": \"Bàn 1\", \"position\": 0, \"active\": true}");
    assertThat(milestones().getFirst()).isNotNull();
    assertThat(milestones().getLast()).isNull();
    var waiter = UUID.randomUUID();
    var invited =
        send(
            post("/api/v1/invitations").header("X-Tenant-ID", id),
            login(owner, email(owner)),
            "{\"email\": \"%s\", \"role\": \"WAITER\", \"storeIds\": [\"%s\"]}"
                .formatted(email(waiter), store));
    assertThat(accept(waiter, code(invited))).isEqualTo(200);
    assertThat(milestones()).doesNotContainNull();
  }

  @Test
  void notesBelongToThePartnerAndTheNewestOneSetsTheDate() throws Exception {
    var id = openedAndJoined(UUID.randomUUID());
    var today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    var first = UUID.randomUUID();
    note(id, first, "Chị Lan hẹn chỉ in tem", today.plusDays(2));
    assertThat(note(id, first, "Gửi lại", today.plusDays(9)).getStatus()).isEqualTo(204);
    assertThat(followUp()).isEqualTo(today.plusDays(2).toString());
    var past = note(id, UUID.randomUUID(), "Nhầm ngày", today.minusDays(1));
    assertThat(why(past)).isEqualTo("409 FOLLOW_UP_PAST");
    note(id, UUID.randomUUID(), "Đã chỉ xong", null);
    assertThat(followUp()).isNull();

    var notes = text(as(partner, get(API + "/shops/" + id + "/notes"), null));
    assertThat(JsonPath.<List<String>>read(notes, "$[*].text"))
        .containsExactly("Đã chỉ xong", "Chị Lan hẹn chỉ in tem");
    assertThat(JsonPath.<String>read(notes, "$[0].writtenBy"))
        .isEqualTo(partner.person().toString());

    var rival = newPartner();
    var path = API + "/shops/" + id + "/notes";
    assertThat(as(rival, get(path), null).getStatus()).isEqualTo(404);
    assertThat(as(rival, put(path + "/" + UUID.randomUUID()), "{\"text\": \"Lén\"}").getStatus())
        .isEqualTo(404);
    var logged =
        inTenant(
            partner.id(),
            () ->
                jdbc.sql("select payload::text from audit_log where action = 'PARTNER_NOTE_ADDED'")
                    .query(String.class)
                    .list());
    assertThat(logged).hasSize(2).noneMatch(t -> t.contains("Lan") || t.contains("xong"));

    // Tầng database: chỉ thêm, chỉ quán của mình, quán không đọc được.
    inTenant(
        id,
        () -> {
          assertThat(count("partner_note") + count("shop_template")).isZero();
          return null;
        });
    for (var sql : List.of("update partner_note set body = 'X'", "delete from partner_note")) {
      assertThatThrownBy(() -> inTenant(partner.id(), () -> jdbc.sql(sql).update()))
          .rootCause()
          .hasMessageContaining("permission denied");
    }
    assertThatThrownBy(() ->
            inTenant(
                rival.id(),
                () ->
                    jdbc.sql(
                            """
                            insert into partner_note (id, shop_id, body, written_by, written_at)
                            values (gen_random_uuid(), ?, 'X', gen_random_uuid(), now())\
                            """)
                        .param(id)
                        .update()))
        .rootCause()
        .hasMessageContaining("partner_note_shop_id_tenant_id_fkey");
  }

  // --- thao tác dùng chung ---

  private Partner newPartner() throws Exception {
    var id = UUID.randomUUID();
    var person = UUID.randomUUID();
    var body =
        "{\"name\": \"Đại lý\", \"taxCode\": \"%s\", \"ownerEmail\": \"%s\"}"
            .formatted(randomTaxCode(), email(person));
    var opened = send(put("/api/v1/platform/partners/" + id), operator(), body);
    assertThat(accept(person, code(opened))).isEqualTo(200);
    return new Partner(id, person);
  }

  private UUID openedAndJoined(UUID owner) throws Exception {
    var id = UUID.randomUUID();
    assertThat(accept(owner, code(open(partner, id, randomTaxCode(), owner, null)))).isEqualTo(200);
    return id;
  }

  private MockHttpServletResponse open(
      Partner by, UUID id, String tax, UUID owner, @Nullable UUID template) throws Exception {
    var request = put(API + "/shops/" + id);
    if (template != null) {
      request.param("templateId", template.toString());
    }
    return as(
        by,
        request,
        """
        {"name": "Quán mới", "taxCode": "%s", "ownerEmail": "%s", "storeName": "CN 1"}\
        """
            .formatted(tax, email(owner)));
  }

  private UUID saved(String name, String line, String content) throws Exception {
    var id = UUID.randomUUID();
    ok(putTemplate(id, name, line, content, true, null));
    return id;
  }

  private MockHttpServletResponse putTemplate(
      UUID id, String name, String line, String content, boolean active, @Nullable Integer version)
      throws Exception {
    return as(partner, put(API + "/templates/" + id), json(name, line, content, active, version));
  }

  private static String json(
      String name, String line, String content, boolean active, @Nullable Integer version) {
    return "{\"name\": \"%s\", \"line\": \"%s\", \"active\": %s, \"content\": %s, \"version\": %s}"
        .formatted(name, line, active, content, version);
  }

  private MockHttpServletResponse note(
      UUID shopId, UUID id, String text, @Nullable LocalDate followUpOn) throws Exception {
    var day = followUpOn == null ? "null" : "\"" + followUpOn + "\"";
    return as(
        partner,
        put(API + "/shops/" + shopId + "/notes/" + id),
        "{\"text\": \"%s\", \"followUpOn\": %s}".formatted(text, day));
  }

  private @Nullable String followUp() throws Exception {
    return JsonPath.read(text(as(partner, get(API + "/shops"), null)), "$[0].followUpOn");
  }

  private List<@Nullable String> milestones() throws Exception {
    var shops = text(as(partner, get(API + "/shops"), null));
    return java.util.Arrays.asList(
        JsonPath.<@Nullable String>read(shops, "$[0].tablesAddedAt"),
        JsonPath.<@Nullable String>read(shops, "$[0].staffJoinedAt"));
  }

  private String asOwner(UUID id, UUID owner, String path) throws Exception {
    var response =
        send(get("/api/v1" + path).header("X-Tenant-ID", id), login(owner, email(owner)), null);
    assertThat(response.getStatus()).as(path).isEqualTo(200);
    return text(response);
  }

  private int accept(UUID person, String code) throws Exception {
    return send(
            post("/api/v1/invitations/accept"),
            login(person, email(person)),
            "{\"code\": \"" + code + "\"}")
        .getStatus();
  }

  private MockHttpServletResponse as(
      Partner by, MockHttpServletRequestBuilder request, @Nullable String json) throws Exception {
    return send(
        request.header("X-Tenant-ID", by.id()), login(by.person(), email(by.person())), json);
  }

  private MockHttpServletResponse send(
      MockHttpServletRequestBuilder request, RequestPostProcessor who, @Nullable String json)
      throws Exception {
    if (json != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(json);
    }
    return mvc.perform(request.with(who)).andReturn().getResponse();
  }

  private static void ok(MockHttpServletResponse response) throws Exception {
    assertThat(response.getStatus()).as(text(response)).isBetween(200, 299);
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

  private static String email(UUID person) {
    return person + "@x.vn";
  }
}

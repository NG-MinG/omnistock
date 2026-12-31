package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.omnistock.ShopIT;

/** docs/specs/LND-1, AC1 đến AC6. */
class PilotRequestIT extends ShopIT {
  private static final String GOOD =
      """
      {"name": " Nguyễn Thị Lan ", "phone": "0912345678", "trade": "Nhà thuốc",
       "shopSize": "1 cửa hàng", "note": "Két lệch <b>hoài</b>", "consent": true,
       "consentVersion": "2026-12-28"}
      """;

  @Autowired private PilotRequests requests;

  private final JdbcClient admin =
      JdbcClient.create(
          new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));

  @Test
  void keepsOneRowWithTheConsentGivenAndTellsTheSenderNothing() throws Exception {
    var id = UUID.randomUUID();
    var first = send(id, GOOD);
    var again = send(id, GOOD.replace("0912345678", "0987654321"));

    assertThat(first.getStatus()).isEqualTo(204);
    assertThat(again.getStatus()).isEqualTo(204);
    assertThat(again.getContentAsString()).isEmpty();
    var row = admin.sql("select * from pilot_request where id = ?").param(id).query().singleRow();
    assertThat(row)
        .containsEntry("name", "Nguyễn Thị Lan")
        .containsEntry("phone", "0912345678")
        .containsEntry("consent_version", "2026-12-28")
        .containsKey("created_at")
        .containsEntry("outcome", null);
  }

  @Test
  void nothingIsKeptWithoutConsentOrWithBadInput() throws Exception {
    var bad =
        List.of(
            GOOD.replace("true", "false"),
            GOOD.replace("\"consent\": true,", ""),
            GOOD.replace("0912345678", "0912"),
            GOOD.replace("0912345678", "+84912345678"),
            GOOD.replace(" Nguyễn Thị Lan ", " "),
            GOOD.replace("Nguyễn", "x".repeat(81)),
            GOOD.replace("Lan", "Lan\\n0900000000"),
            GOOD.replace("hoài", "x".repeat(500)),
            GOOD.replace("Nhà thuốc", ""));
    for (var body : bad) {
      var id = UUID.randomUUID();
      assertThat(send(id, body).getStatus()).as(body).isEqualTo(400);
      assertThat(stored(id)).as(body).isZero();
    }
  }

  @Test
  void senderCannotSetTheOutcome() throws Exception {
    var id = UUID.randomUUID();
    send(id, GOOD.replace("{\"name\"", "{\"outcome\": \"DECLINED\", \"version\": 7, \"name\""));
    var row = admin.sql("select * from pilot_request where id = ?").param(id).query().singleRow();
    assertThat(row).containsEntry("outcome", null).containsEntry("version", 0);
  }

  @Test
  void onlyAnOperatorWithTwoFactorsGetsIn() throws Exception {
    var id = UUID.randomUUID();
    send(id, GOOD);
    for (var request :
        List.of(
            get("/api/v1/platform/pilot-requests"),
            put("/api/v1/platform/pilot-requests/" + id + "/outcome"),
            delete("/api/v1/platform/pilot-requests/" + id))) {
      assertThat(mvc.perform(request).andReturn().getResponse().getStatus()).isEqualTo(401);
      assertThat(status(request, shop.owner(), "{}")).isEqualTo(403);
    }
    assertThat(stored(id)).isOne();
    // Bảng này không mở cho ai khác, kể cả khi code gọi nhầm.
    assertThat(count("pilot_request")).isZero();
    assertThat(inTenant(shop.id(), () -> count("pilot_request"))).isZero();
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () -> {
                  requests.add(
                      new PilotRequests.NewPilotRequest(
                          UUID.randomUUID(), "A", "0912345678", "B", null, null, "2026-12-28"));
                  return null;
                }))
        .hasMessageContaining("row-level security");
  }

  @Test
  void operatorRecordsTheOutcomeAndTheSecondOneMustReload() throws Exception {
    var id = UUID.randomUUID();
    send(id, GOOD);
    assertThat(find(id)).containsEntry("phone", "0912345678").containsEntry("version", 0);

    var path = "/api/v1/platform/pilot-requests/" + id + "/outcome";
    var body = "{\"outcome\": \"INTERESTED\", \"note\": \"Hẹn thứ Hai\", \"version\": 0}";
    assertThat(asOperator(put(path), body).getStatus()).isEqualTo(204);
    var late = asOperator(put(path), body.replace("INTERESTED", "DECLINED"));
    assertThat(late.getStatus()).isEqualTo(409);
    assertThat(late.getContentAsString()).contains("EDIT_CONFLICT");
    assertThat(find(id))
        .containsEntry("outcome", "INTERESTED")
        .containsEntry("outcomeNote", "Hẹn thứ Hai")
        .containsEntry("version", 1);

    var missing = "/api/v1/platform/pilot-requests/" + UUID.randomUUID() + "/outcome";
    assertThat(asOperator(put(missing), body).getStatus()).isEqualTo(404);
  }

  @Test
  void operatorDeletesForGoodAndAskingTwiceIsFine() throws Exception {
    var id = UUID.randomUUID();
    send(id, GOOD);
    var path = "/api/v1/platform/pilot-requests/" + id;
    assertThat(asOperator(delete(path), "").getStatus()).isEqualTo(204);
    assertThat(stored(id)).isZero();
    assertThat(asOperator(delete(path), "").getStatus()).isEqualTo(204);
  }

  @Test
  void oneAddressCannotFloodTheListAndOthersStillGetThrough() throws Exception {
    int refused = 0;
    for (int i = 0; i < 12; i++) {
      var response = send(UUID.randomUUID(), GOOD, from("10.9.9.9"));
      if (response.getStatus() == 429) {
        refused++;
        assertThat(response.getHeader("Retry-After")).isNotNull();
      }
    }
    assertThat(refused).isPositive();
    assertThat(send(UUID.randomUUID(), GOOD).getStatus()).isEqualTo(204);
  }

  @Test
  void rowsOlderThanTwelveMonthsAreRemoved() throws Exception {
    var old = UUID.randomUUID();
    var fresh = UUID.randomUUID();
    send(old, GOOD);
    send(fresh, GOOD);
    age(old, "12 months 1 hour");
    age(fresh, "11 months");

    requests.purgeExpired();

    assertThat(stored(old)).isZero();
    assertThat(stored(fresh)).isOne();
  }

  private void age(UUID id, String by) {
    admin
        .sql("update pilot_request set created_at = now() - cast(? as interval) where id = ?")
        .params(by, id)
        .update();
  }

  private long stored(UUID id) {
    return admin
        .sql("select count(*) from pilot_request where id = ?")
        .param(id)
        .query(Long.class)
        .single();
  }

  private Map<String, Object> find(UUID id) throws Exception {
    var json =
        asOperator(get("/api/v1/platform/pilot-requests"), "")
            .getContentAsString(StandardCharsets.UTF_8);
    return JsonPath.<List<Map<String, Object>>>read(json, "$[?(@.id == '" + id + "')]").getFirst();
  }

  private MockHttpServletResponse asOperator(MockHttpServletRequestBuilder request, String body)
      throws Exception {
    return mvc.perform(
            request.with(operator()).contentType(MediaType.APPLICATION_JSON).content(body))
        .andReturn()
        .getResponse();
  }

  /** Mỗi lần một địa chỉ khác, để các test không dùng chung phần của nhau. */
  private MockHttpServletResponse send(UUID id, String body) throws Exception {
    var random = ThreadLocalRandom.current();
    return send(id, body, from("10.1." + random.nextInt(256) + "." + random.nextInt(256)));
  }

  private MockHttpServletResponse send(UUID id, String body, RequestPostProcessor address)
      throws Exception {
    return mvc.perform(
            put("/api/v1/public/pilot-requests/" + id)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body)
                .with(address))
        .andReturn()
        .getResponse();
  }

  private static RequestPostProcessor from(String address) {
    return r -> {
      r.setRemoteAddr(address);
      return r;
    };
  }
}

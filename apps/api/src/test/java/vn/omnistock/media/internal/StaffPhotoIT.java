package vn.omnistock.media.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletResponse;
import vn.omnistock.ShopIT;

/** Tiêu chí của docs/specs/TEN-7. */
class StaffPhotoIT extends ShopIT {
  UUID manager;
  UUID waiter;

  @BeforeEach
  void staff() {
    manager = member("MANAGER", shop.store1());
    waiter = member("WAITER", shop.store1());
  }

  /** AC1, AC2. */
  @Test
  void onlyThoseWhoManageThePersonSeeThePhoto() throws Exception {
    var photo = uploaded(manager, waiter, 0x3355AA);
    assertThat(photoInList(shop.owner(), waiter)).isEqualTo(photo.toString());
    for (var person : List.of(manager, shop.owner())) {
      var seen = view(person, waiter);
      assertThat(seen.getStatus()).isEqualTo(200);
      assertThat(seen.getContentType()).isEqualTo("image/jpeg");
      assertThat(seen.getHeader("Cache-Control")).contains("no-store");
      var small = ImageIO.read(new ByteArrayInputStream(seen.getContentAsByteArray()));
      assertThat(small.getWidth()).isEqualTo(320);
    }

    for (var role : List.of("CASHIER", "WAITER", "KITCHEN", "WAREHOUSE")) {
      assertThat(view(member(role, shop.store1()), waiter).getStatus()).as(role).isEqualTo(404);
    }
    assertThat(view(waiter, waiter).getStatus()).isEqualTo(404);
    assertThat(view(member("MANAGER", shop.store2()), waiter).getStatus()).isEqualTo(404);
    var open = "/api/v1/public/photos/" + shop.id() + "/" + photo + "/small";
    assertThat(mvc.perform(get(open)).andReturn().getResponse().getStatus()).isEqualTo(404);
    assertThat(mvc.perform(get(path(waiter) + "/small")).andReturn().getResponse().getStatus())
        .isEqualTo(401);

    shop = openShop();
    assertThat(view(shop.owner(), waiter).getStatus()).isEqualTo(404);
  }

  /** AC3. */
  @Test
  void onlyThoseWhoManageThePersonChangeThePhoto() throws Exception {
    var cashier = member("CASHIER", shop.store1());
    assertThat(upload(cashier, waiter, 0x111111).getStatus()).isEqualTo(404);
    assertThat(upload(member("MANAGER", shop.store2()), waiter, 0x111111).getStatus())
        .isEqualTo(404);
    assertThat(upload(manager, shop.owner(), 0x111111).getStatus()).isEqualTo(404);
    assertThat(upload(manager, UUID.randomUUID(), 0x111111).getStatus()).isEqualTo(404);
    assertThat(inTenant(shop.id(), () -> count("photo"))).as("chưa ghi tệp nào").isZero();

    uploaded(manager, waiter, 0x222222);
    assertThat(status(delete(path(waiter)), cashier, null)).isEqualTo(404);
    assertThat(photoInList(shop.owner(), waiter)).isNotNull();
  }

  /** AC4. */
  @Test
  void repeatedUploadAndRemovalAreRecordedOnce() throws Exception {
    var first = uploaded(manager, waiter, 0x445566);
    assertThat(uploaded(manager, waiter, 0x445566)).isEqualTo(first);
    assertThat(audited()).isEqualTo(1);
    assertThat(status(delete(path(waiter)), manager, null)).isEqualTo(204);
    assertThat(status(delete(path(waiter)), manager, null)).isEqualTo(204);
    assertThat(audited()).isEqualTo(2);
    assertThat(photoInList(shop.owner(), waiter)).isNull();
    assertThat(view(manager, waiter).getStatus()).isEqualTo(404);
  }

  /** AC5. */
  @Test
  void leavingTheShopDropsThePhoto() throws Exception {
    uploaded(manager, waiter, 0x778899);
    ok(post("/api/v1/members/" + waiter + "/disable"), manager, null);
    assertThat(photoInList(shop.owner(), waiter)).isNull();
    assertThat(view(shop.owner(), waiter).getStatus()).isEqualTo(404);
    assertThat(upload(shop.owner(), waiter, 0x778899).getContentAsString())
        .contains("MEMBER_DISABLED");
  }

  /** AC6. */
  @Test
  void aPhotoOfAnotherShopCannotBeAttached() throws Exception {
    var foreign = uploaded(manager, waiter, 0x00AA00);
    shop = openShop();
    assertThatThrownBy(() ->
            inTenant(
                shop.id(),
                () ->
                    jdbc.sql("update membership set photo_id = ? where user_id = ?")
                        .params(foreign, shop.owner())
                        .update()))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  /** AC7. */
  @Test
  void somethingThatIsNotAPhotoLeavesTheOldOne() throws Exception {
    var before = uploaded(manager, waiter, 0xAA0000);
    var junk = put(path(waiter)).contentType("image/jpeg").content("<html>".getBytes());
    assertThat(status(junk, manager, null)).isEqualTo(400);
    assertThat(photoInList(manager, waiter)).isEqualTo(before.toString());
  }

  private static String path(UUID person) {
    return "/api/v1/members/" + person + "/photo";
  }

  private MockHttpServletResponse view(UUID viewer, UUID person) throws Exception {
    return call(get(path(person) + "/small"), viewer, null);
  }

  private MockHttpServletResponse upload(UUID by, UUID person, int color) throws Exception {
    return call(put(path(person)).contentType("image/jpeg").content(jpeg(color)), by, null);
  }

  private UUID uploaded(UUID by, UUID person, int color) throws Exception {
    var response = upload(by, person, color);
    assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
    return UUID.fromString(JsonPath.read(response.getContentAsString(), "$.id"));
  }

  private String photoInList(UUID viewer, UUID person) throws Exception {
    var found =
        JsonPath.<List<String>>read(
            read("/api/v1/members", viewer), "$[?(@.userId == '" + person + "')].photoId");
    return found.isEmpty() ? null : found.getFirst();
  }

  private long audited() {
    return inTenant(
        shop.id(),
        () ->
            jdbc.sql("select count(*) from audit_log where action = 'MEMBER_PHOTO_CHANGED'")
                .query(Long.class)
                .single());
  }

  private static byte[] jpeg(int color) throws Exception {
    var image = new BufferedImage(640, 640, BufferedImage.TYPE_INT_RGB);
    var graphics = image.createGraphics();
    graphics.setColor(new java.awt.Color(color));
    graphics.fillRect(0, 0, 640, 640);
    graphics.dispose();
    var out = new ByteArrayOutputStream();
    ImageIO.write(image, "jpg", out);
    return out.toByteArray();
  }
}

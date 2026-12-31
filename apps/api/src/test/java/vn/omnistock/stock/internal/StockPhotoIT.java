package vn.omnistock.stock.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.mock.web.MockHttpServletResponse;
import vn.omnistock.ShopIT;

/** Tiêu chí AC15–AC17 của docs/specs/INV-1. */
class StockPhotoIT extends ShopIT {
  UUID kitchen;
  UUID manager;
  UUID beef;

  @BeforeEach
  void beefInTheKitchen() throws Exception {
    kitchen = member("WAREHOUSE", shop.store1());
    manager = member("MANAGER", shop.store1());
    beef = addBeef();
  }

  @Test
  void whoeverMaySeeTheDocumentMaySeeItsPhoto() throws Exception {
    var photo = uploaded(kitchen, jpeg(1600, 900, 0xCC3344));
    var document = UUID.randomUUID();
    ok(put(document(document)), kitchen, spoiled(photo));
    ok(put(document(document)), kitchen, spoiled(photo));

    var waiting = read(inStore("/stock-approvals"), manager);
    assertThat(JsonPath.<String>read(waiting, "$[0].photoId")).isEqualTo(photo.toString());
    for (var person : List.of(kitchen, manager, shop.owner())) {
      var seen = photo(person, document, "large");
      assertThat(seen.getStatus()).isEqualTo(200);
      assertThat(seen.getContentType()).isEqualTo("image/jpeg");
      assertThat(seen.getHeader("Cache-Control")).contains("no-store");
    }
    var small = photo(manager, document, "small").getContentAsByteArray();
    assertThat(ImageIO.read(new ByteArrayInputStream(small)).getWidth()).isEqualTo(320);
    assertThat(photo(manager, document, "original").getStatus()).isEqualTo(404);

    assertThat(photo(member("SELLER", shop.store1()), document, "large").getStatus())
        .isEqualTo(403);
    assertThat(photo(member("WAREHOUSE", shop.store1()), document, "large").getStatus())
        .isEqualTo(404);
    assertThat(photo(member("MANAGER", shop.store2()), document, "large").getStatus())
        .isEqualTo(404);
    var elsewhere =
        "/api/v1/stores/" + shop.store2() + "/stock-documents/" + document + "/photo/large";
    assertThat(status(get(elsewhere), shop.owner(), null)).isEqualTo(404);
    var open = "/api/v1/public/photos/" + shop.id() + "/" + photo + "/large";
    assertThat(mvc.perform(get(open)).andReturn().getResponse().getStatus()).isEqualTo(404);
    var first = shop;
    shop = openShop();
    assertThat(status(get(inStore("/stock-approvals")), first.owner(), null)).isEqualTo(403);
    assertThat(photo(shop.owner(), document, "large").getStatus()).isEqualTo(404);
  }

  @Test
  void onePhotoProvesOnlyOneDocument() throws Exception {
    var photo = uploaded(kitchen, jpeg(400, 400, 0x115599));
    var first = UUID.randomUUID();
    ok(put(document(first)), kitchen, spoiled(photo));
    assertThat(refusal(put(document(UUID.randomUUID())), kitchen, spoiled(photo)))
        .isEqualTo("409 PHOTO_REUSED");
    ok(put(document(first) + "/decision"), manager, "{\"approve\": false}");
    ok(put(document(UUID.randomUUID())), kitchen, spoiled(photo));
  }

  @Test
  void twoDocumentsWithTheSamePhotoAtOnceLeaveOne() throws Exception {
    var photo = uploaded(kitchen, jpeg(400, 400, 0x228833));
    Callable<Integer> send =
        () -> status(put(document(UUID.randomUUID())), kitchen, spoiled(photo));
    try (var pool = Executors.newFixedThreadPool(4)) {
      var results = pool.invokeAll(List.of(send, send, send, send));
      int accepted = 0;
      for (var result : results) {
        assertThat(result.get()).isIn(200, 409);
        accepted += result.get() == 200 ? 1 : 0;
      }
      assertThat(accepted).isEqualTo(1);
    }
    assertThat(inTenant(shop.id(), () -> count("stock_document"))).isEqualTo(1);
  }

  @Test
  void onlyAStockPhotoOfThisShopCanBeAttachedAndItStays() throws Exception {
    var file = jpeg(300, 300, 0x884422);
    var dish =
        call(post("/api/v1/photos").contentType("image/jpeg").content(file), shop.owner(), null);
    var dishPhoto = UUID.fromString(JsonPath.read(dish.getContentAsString(), "$.id"));
    assertThat(refusal(put(document(UUID.randomUUID())), kitchen, spoiled(dishPhoto)))
        .isEqualTo("404 NOT_FOUND");

    var photo = uploaded(kitchen, file);
    assertThat(photo).as("cùng tệp nhưng là ảnh kín").isNotEqualTo(dishPhoto);
    var counted =
        "{\"kind\": \"COUNT\", \"photoId\": \"%s\", \"lines\": [{\"stockItemId\": \"%s\", \"quantity\": 1}]}"
            .formatted(photo, beef);
    assertThat(status(put(document(UUID.randomUUID())), manager, counted)).isEqualTo(400);

    var document = UUID.randomUUID();
    ok(put(document(document)), kitchen, spoiled(photo));
    assertThat(refusal(put(document(document)), kitchen, spoiled(null)))
        .isEqualTo("409 DOCUMENT_REUSED");
    assertThatThrownBy(() ->
            inTenant(
                shop.id(), () -> jdbc.sql("update stock_document set photo_id = null").update()))
        .isInstanceOf(DataAccessException.class);

    shop = openShop();
    beef = addBeef();
    assertThat(refusal(put(document(UUID.randomUUID())), shop.owner(), spoiled(photo)))
        .isEqualTo("404 NOT_FOUND");
  }

  @Test
  void onlyThoseWhoWriteOffStockCanUpload() throws Exception {
    var file = jpeg(50, 50, 0x999999);
    for (var role : List.of("CASHIER", "SELLER")) {
      assertThat(upload(member(role, shop.store1()), file).getStatus()).as(role).isEqualTo(403);
    }
    assertThat(upload(member("WAREHOUSE", shop.store2()), file).getStatus()).isEqualTo(404);
    assertThat(upload(kitchen, "<html>".getBytes()).getStatus()).isEqualTo(400);
    assertThat(inTenant(shop.id(), () -> count("photo"))).isZero();
    assertThat(upload(member("WAREHOUSE", shop.store1()), file).getStatus()).isEqualTo(200);
  }

  @Test
  void tooManyPhotosInADayAreRefusedWithoutBlockingDishPhotos() throws Exception {
    inTenant(
        shop.id(),
        () ->
            jdbc.sql(
                    """
                    insert into photo (tenant_id, id, created_by, created_at, restricted)
                    select current_tenant_id(), gen_random_uuid(), ?, now(), true
                    from generate_series(1, 200)\
                    """)
                .param(kitchen)
                .update());
    var file = jpeg(60, 60, 0x123456);
    assertThat(upload(kitchen, file).getContentAsString()).contains("PHOTO_LIMIT");
    var dish = post("/api/v1/photos").contentType("image/jpeg").content(file);
    assertThat(call(dish, shop.owner(), null).getStatus()).isEqualTo(200);
  }

  private UUID addBeef() throws Exception {
    var id = UUID.randomUUID();
    ok(
        put("/api/v1/stock-items/" + id),
        shop.owner(),
        "{\"name\": \"Thịt bò\", \"unit\": \"g\", \"lowAt\": 0, \"active\": true}");
    return id;
  }

  private String document(UUID id) {
    return inStore("/stock-documents/" + id);
  }

  private String spoiled(UUID photo) {
    return """
    {"kind": "ISSUE", "reason": "SPOILED", "photoId": %s,
     "lines": [{"stockItemId": "%s", "quantity": 500}]}\
    """
        .formatted(photo == null ? null : "\"" + photo + "\"", beef);
  }

  private MockHttpServletResponse upload(UUID person, byte[] file) throws Exception {
    return call(
        post(inStore("/stock-photos")).contentType("image/jpeg").content(file), person, null);
  }

  private UUID uploaded(UUID person, byte[] file) throws Exception {
    var response = upload(person, file);
    assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
    return UUID.fromString(JsonPath.read(response.getContentAsString(), "$.id"));
  }

  private MockHttpServletResponse photo(UUID person, UUID document, String size) throws Exception {
    return call(get(document(document) + "/photo/" + size), person, null);
  }

  private static byte[] jpeg(int width, int height, int color) throws Exception {
    var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
    for (int x = 0; x < width; x++) {
      for (int y = 0; y < height; y++) {
        image.setRGB(x, y, color);
      }
    }
    var out = new ByteArrayOutputStream();
    ImageIO.write(image, "jpg", out);
    return out.toByteArray();
  }
}

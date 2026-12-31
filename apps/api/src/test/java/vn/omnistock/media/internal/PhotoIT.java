package vn.omnistock.media.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.jayway.jsonpath.JsonPath;
import java.awt.Color;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.mockito.Mockito;
import org.springframework.dao.DataAccessException;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import software.amazon.awssdk.core.exception.SdkClientException;
import vn.omnistock.ShopIT;

/** docs/specs/CAT-4. */
class PhotoIT extends ShopIT {
  @MockitoSpyBean private PhotoStorage storage;

  private MockHttpServletResponse upload(UUID person, byte[] file) throws Exception {
    return call(post("/api/v1/photos").contentType("image/jpeg").content(file), person, null);
  }

  private UUID uploaded(byte[] file) throws Exception {
    var response = upload(shop.owner(), file);
    assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
    return UUID.fromString(JsonPath.read(response.getContentAsString(), "$.id"));
  }

  /** Không gửi token, không gửi mã bàn. */
  private MockHttpServletResponse view(String path) throws Exception {
    return mvc.perform(get("/api/v1/public/photos/" + path)).andReturn().getResponse();
  }

  private String saveItem(UUID item, UUID photo, int version) throws Exception {
    var category =
        JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.items[0].categoryId");
    return """
    {"categoryId": "%s", "name": "Phở", "price": 50000, "position": 0, "active": true,
     "optionGroupIds": [], "goods": {"unit": "phần", "barcodes": []}, "photoId": %s, "version": %d}\
    """
        .formatted(category, photo == null ? null : "\"" + photo + "\"", version);
  }

  private long photos() {
    return inTenant(shop.id(), () -> count("photo"));
  }

  @Test
  void dishPhotoReachesEveryMenuAndNeedsNoLoginToView() throws Exception {
    var item = addItem("Phở", 50_000);
    var photo = uploaded(PhotoCodecTest.jpeg(1600, 1200, Color.RED));
    ok(put("/api/v1/menu/items/" + item), shop.owner(), saveItem(item, photo, 0));

    assertThat(JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.items[0].photoId"))
        .isEqualTo(photo.toString());
    var storeMenu = read(inStore("/menu"), member("CASHIER", shop.store1()));
    assertThat(JsonPath.<String>read(storeMenu, "$.categories[0].items[0].photoId"))
        .isEqualTo(photo.toString());

    var small = view(shop.id() + "/" + photo + "/small");
    assertThat(small.getStatus()).isEqualTo(200);
    assertThat(small.getContentType()).isEqualTo("image/jpeg");
    assertThat(small.getHeader("Cache-Control")).contains("immutable", "max-age=31536000");
    assertThat(small.getHeader("X-Content-Type-Options")).isEqualTo("nosniff");
    var image = ImageIO.read(new ByteArrayInputStream(small.getContentAsByteArray()));
    assertThat(image.getWidth()).isEqualTo(320);
    assertThat(view(shop.id() + "/" + photo + "/large").getStatus()).isEqualTo(200);

    ok(put("/api/v1/menu/items/" + item), shop.owner(), saveItem(item, null, 1));
    assertThat(JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.items[0].photoId"))
        .isNull();
  }

  /** docs/specs/TEN-5-tap-huan: cửa hàng tập huấn chép dòng ảnh, tệp vẫn nằm ở cửa hàng thật. */
  @Test
  void aTrainingShopShowsTheRealShopsDishPhotos() throws Exception {
    var item = addItem("Phở", 50_000);
    var photo = uploaded(PhotoCodecTest.jpeg(300, 300, Color.RED));
    ok(put("/api/v1/menu/items/" + item), shop.owner(), saveItem(item, photo, 0));
    var training = UUID.randomUUID();
    ok(put("/api/v1/training/" + training), shop.owner(), null);
    assertThat(view(training + "/" + photo + "/small").getStatus()).isEqualTo(200);
    var real = shop;
    shop = new Shop(training, real.owner(), real.store1(), real.store2());
    assertThat(JsonPath.<String>read(read("/api/v1/menu", shop.owner()), "$.items[0].photoId"))
        .isEqualTo(photo.toString());
  }

  @Test
  void stockPhotoReachesStockDocumentsAndReport() throws Exception {
    var photo = uploaded(PhotoCodecTest.jpeg(300, 300, Color.PINK));
    var beef = UUID.randomUUID();
    var body =
        """
        {"name": "Thịt bò", "unit": "g", "lowAt": 0, "active": true, "photoId": %s, "version": %s}\
        """;
    ok(put("/api/v1/stock-items/" + beef), shop.owner(), body.formatted("\"" + photo + "\"", null));
    ok(
        put(inStore("/stock-documents/" + UUID.randomUUID())),
        shop.owner(),
        """
        {"kind": "RECEIPT", "lines": [{"stockItemId": "%s", "quantity": 500}]}\
        """
            .formatted(beef));

    var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
    var report = "/stock-report?from=" + today.minusDays(1) + "&to=" + today;
    assertThat(JsonPath.<String>read(read(inStore("/stock"), shop.owner()), "$[0].photoId"))
        .isEqualTo(photo.toString());
    assertThat(
            JsonPath.<String>read(
                read(inStore("/stock-documents"), shop.owner()), "$[0].lines[0].photoId"))
        .isEqualTo(photo.toString());
    assertThat(JsonPath.<String>read(read(inStore(report), shop.owner()), "$[0].photoId"))
        .isEqualTo(photo.toString());

    ok(put("/api/v1/stock-items/" + beef), shop.owner(), body.formatted(null, 0));
    assertThat(JsonPath.<String>read(read(inStore("/stock"), shop.owner()), "$[0].photoId"))
        .isNull();
  }

  @Test
  void sendingTheSamePhotoAgainKeepsOne() throws Exception {
    var file = PhotoCodecTest.jpeg(500, 500, Color.ORANGE);
    Callable<UUID> send = () -> uploaded(file);
    try (var pool = Executors.newFixedThreadPool(4)) {
      var ids = pool.invokeAll(List.of(send, send, send, send));
      for (var id : ids) {
        assertThat(id.get()).isEqualTo(ids.getFirst().get());
      }
    }
    assertThat(photos()).isEqualTo(1);
  }

  @Test
  void anotherShopCannotReplaceOrUseThisPhoto() throws Exception {
    var file = PhotoCodecTest.jpeg(500, 500, Color.CYAN);
    var ours = uploaded(file);
    shop = openShop();
    assertThat(uploaded(file)).isNotEqualTo(ours);
    var item = addItem("Phở", 50_000);
    assertThat(refusal(put("/api/v1/menu/items/" + item), shop.owner(), saveItem(item, ours, 0)))
        .isEqualTo("409 DATA_CONFLICT");
    assertThat(view(shop.id() + "/" + ours + "/small").getStatus()).isEqualTo(404);
  }

  @Test
  void onlyThoseWhoEditTheMenuCanUpload() throws Exception {
    var file = PhotoCodecTest.jpeg(50, 50, Color.GRAY);
    for (var role : List.of("CASHIER", "SELLER", "WAREHOUSE", "MANAGER")) {
      assertThat(upload(member(role, shop.store1()), file).getStatus()).as(role).isEqualTo(403);
    }
    assertThat(upload(member("MANAGER", shop.store1(), shop.store2()), file).getStatus())
        .isEqualTo(200);
    var anonymous =
        mvc.perform(post("/api/v1/photos").contentType("image/jpeg").content(file)).andReturn();
    assertThat(anonymous.getResponse().getStatus()).isEqualTo(401);
  }

  @Test
  void refusesBadFilesAndKeepsNothing() throws Exception {
    var fake = "<html><script>alert(1)</script>".getBytes(StandardCharsets.UTF_8);
    assertThat(upload(shop.owner(), fake).getContentAsString()).contains("PHOTO_UNREADABLE");
    var heavy = new byte[PhotoCodec.MAX_BYTES + 1];
    assertThat(upload(shop.owner(), heavy).getContentAsString()).contains("PHOTO_TOO_LARGE");
    var png = post("/api/v1/photos").contentType("image/png").content(fake);
    assertThat(call(png, shop.owner(), null).getStatus()).isEqualTo(415);
    assertThat(photos()).isZero();
  }

  @Test
  void brokenStorageLeavesNoRowAndSellingGoesOn() throws Exception {
    addItem("Phở", 50_000);
    Mockito.doThrow(SdkClientException.create("mất kết nối"))
        .when(storage)
        .put(
            ArgumentMatchers.any(),
            ArgumentMatchers.any(),
            ArgumentMatchers.any(),
            ArgumentMatchers.eq(PhotoSize.LARGE),
            ArgumentMatchers.any());
    var file = PhotoCodecTest.jpeg(500, 500, Color.MAGENTA);
    assertThatThrownBy(() -> upload(shop.owner(), file))
        .hasRootCauseInstanceOf(SdkClientException.class);
    assertThat(photos()).isZero();
    read(inStore("/menu"), shop.owner());

    Mockito.reset(storage);
    uploaded(file);
    assertThat(photos()).isEqualTo(1);
  }

  @Test
  void viewingOpensNothingElse() throws Exception {
    var photo = uploaded(PhotoCodecTest.jpeg(50, 50, Color.WHITE));
    assertThat(view(shop.id() + "/" + photo + "/original").getStatus()).isEqualTo(404);
    assertThat(view(shop.id() + "/" + UUID.randomUUID() + "/small").getStatus()).isEqualTo(404);
    assertThat(view(shop.id() + "/khong-phai-ma/small").getStatus()).isEqualTo(400);
    for (var path :
        List.of("photos/../menu", "photos/x/../../menu", "photos/%2e%2e/menu", "menu")) {
      var status =
          mvc.perform(get(java.net.URI.create("/api/v1/public/" + path)))
              .andReturn()
              .getResponse()
              .getStatus();
      assertThat(status).as(path).isBetween(400, 499);
    }
  }

  @Test
  void rowsCannotBeChangedAndStayInsideTheShop() throws Exception {
    uploaded(PhotoCodecTest.jpeg(50, 50, Color.YELLOW));
    assertThat(count("photo")).isZero(); // không có ngữ cảnh cửa hàng
    for (var sql : List.of("delete from photo", "update photo set created_at = now()")) {
      assertThatThrownBy(() -> inTenant(shop.id(), () -> jdbc.sql(sql).update()))
          .isInstanceOf(DataAccessException.class);
    }
  }
}

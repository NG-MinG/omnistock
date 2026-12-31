package vn.omnistock.webshop.internal;

import io.swagger.v3.oas.annotations.Hidden;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.Guest;

/** Trả HTML cho máy đọc thẻ của Facebook, Zalo; trang đặt hàng mở nó ở {@code /s/<mã>}. */
@Hidden
@RestController
@RequiredArgsConstructor
class ShareController {
  private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);

  private final ShareService service;

  /** Tham số lạ thì bỏ qua: Facebook tự gắn thêm tham số vào đường dẫn. */
  @GetMapping("/api/v1/public/share/{code}")
  ResponseEntity<String> getShareCard(
      Guest guest,
      @PathVariable String code,
      @RequestParam(required = false) @Nullable String from,
      @RequestParam(required = false) @Nullable String item) {
    return service
        .card(guest, channel(from), id(item))
        .map(card ->
            ResponseEntity.ok()
                .contentType(HTML)
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)))
                .body(card.html()))
        .orElseGet(() ->
            ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create("/#shop=" + code)) // bộ lọc đã kiểm dạng của mã
                .build());
  }

  private static ShopChannel channel(@Nullable String from) {
    return Arrays.stream(ShopChannel.values())
        .filter(c -> c.name().equalsIgnoreCase(from))
        .findFirst()
        .orElse(ShopChannel.WEB);
  }

  private static @Nullable UUID id(@Nullable String text) {
    try {
      return text == null ? null : UUID.fromString(text);
    } catch (IllegalArgumentException e) {
      return null;
    }
  }
}

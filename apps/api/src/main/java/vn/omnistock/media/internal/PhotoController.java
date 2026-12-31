package vn.omnistock.media.internal;

import io.swagger.v3.oas.annotations.Hidden;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PhotoController {
  private static final CacheControl FOREVER =
      CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();

  private final PhotoService service;

  record PhotoView(UUID id) {}

  @PostMapping(path = "/photos", consumes = MediaType.IMAGE_JPEG_VALUE)
  PhotoView postPhoto(CurrentUser user, @RequestBody InputStreamResource body) throws IOException {
    try (var input = body.getInputStream()) {
      return new PhotoView(service.upload(user, input));
    }
  }

  /** Thẻ {@code <img>} gọi thẳng nên không cần hàm trong client sinh ra. */
  @Hidden
  @GetMapping("/public/photos/{tenantId}/{photoId}/{size}")
  ResponseEntity<byte[]> getPhoto(
      @PathVariable UUID tenantId, @PathVariable UUID photoId, @PathVariable String size) {
    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_JPEG)
        .cacheControl(FOREVER)
        .body(service.readPublic(tenantId, photoId, size));
  }
}

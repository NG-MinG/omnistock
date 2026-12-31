package vn.omnistock.media.internal;

import io.swagger.v3.oas.annotations.Hidden;
import java.io.IOException;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/members/{userId}/photo")
@RequiredArgsConstructor
class StaffPhotoController {
  private final StaffPhotoService service;

  record StaffPhoto(UUID id) {}

  @PutMapping(consumes = MediaType.IMAGE_JPEG_VALUE)
  StaffPhoto putMemberPhoto(
      CurrentUser user, @PathVariable UUID userId, @RequestBody InputStreamResource body)
      throws IOException {
    try (var input = body.getInputStream()) {
      return new StaffPhoto(service.change(user, userId, input));
    }
  }

  @DeleteMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void deleteMemberPhoto(CurrentUser user, @PathVariable UUID userId) {
    service.remove(user, userId);
  }

  /** Trả tệp chứ không trả JSON nên web gọi riêng, không qua client sinh ra. */
  @Hidden
  @GetMapping("/{size}")
  ResponseEntity<byte[]> getMemberPhoto(
      CurrentUser user, @PathVariable UUID userId, @PathVariable String size) {
    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_JPEG)
        .cacheControl(CacheControl.noStore())
        .body(service.read(user, userId, size));
  }
}

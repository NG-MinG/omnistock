package vn.omnistock.tenancy.internal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/logo")
@RequiredArgsConstructor
class LogoController {
  private final LogoService service;

  /** {@code null} là bỏ logo. */
  record LogoRequest(@Nullable UUID photoId) {}

  @PutMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putLogo(CurrentUser user, @RequestBody LogoRequest request) {
    service.change(user, request.photoId());
  }
}

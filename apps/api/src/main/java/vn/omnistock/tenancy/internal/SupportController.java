package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/support-access")
@RequiredArgsConstructor
class SupportController {
  record SupportRequest(@NotNull @Min(1) @Max(24) Integer hours) {}

  private final SupportService service;

  @GetMapping
  SupportService.SupportAccessView getSupportAccess(CurrentUser user) {
    return service.view(user);
  }

  @PutMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void openSupportAccess(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody SupportRequest request) {
    service.open(user, id, request.hours());
  }

  @PutMapping("/{id}/ended")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void endSupportAccess(CurrentUser user, @PathVariable UUID id) {
    service.end(user, id);
  }
}
